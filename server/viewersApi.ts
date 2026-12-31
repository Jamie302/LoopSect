import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { getSessionProviders, type OAuthProvider } from './oauthHelpers.ts';

export type ViewerPlatform = OAuthProvider;

export type ViewerSource = 'idle' | 'api_reported' | 'oauth_live';

export interface PlatformViewerRecord {
  viewers: number;
  isLive: boolean;
  source: ViewerSource;
  updatedAt: string;
}

export interface ViewersSnapshot {
  total: number;
  platforms: Record<ViewerPlatform, PlatformViewerRecord>;
  updatedAt: string;
}

const VALID_PLATFORMS: ViewerPlatform[] = ['youtube', 'tiktok', 'spotify', 'kick'];
const MAX_VIEWERS = 10_000_000;
const MAX_SSE_CLIENTS = 100;

const nowIso = () => new Date().toISOString();

const globalViewersStore = globalThis as typeof globalThis & {
  __loopcastViewersState?: Record<ViewerPlatform, PlatformViewerRecord>;
  __loopcastViewerSubscribers?: Set<Response>;
};

const viewersState: Record<ViewerPlatform, PlatformViewerRecord> =
  (globalViewersStore.__loopcastViewersState ??= {
    youtube: { viewers: 0, isLive: false, source: 'idle', updatedAt: nowIso() },
    tiktok: { viewers: 0, isLive: false, source: 'idle', updatedAt: nowIso() },
    spotify: { viewers: 0, isLive: false, source: 'idle', updatedAt: nowIso() },
    kick: { viewers: 0, isLive: false, source: 'idle', updatedAt: nowIso() },
  });

const subscribers: Set<Response> = (globalViewersStore.__loopcastViewerSubscribers ??= new Set());

export function isViewerPlatform(value: string): value is ViewerPlatform {
  return VALID_PLATFORMS.includes(value as ViewerPlatform);
}

export function buildViewersSnapshot(
  override?: Partial<Record<ViewerPlatform, PlatformViewerRecord>>
): ViewersSnapshot {
  const platforms: Record<ViewerPlatform, PlatformViewerRecord> = {
    youtube: override?.youtube ?? viewersState.youtube,
    tiktok: override?.tiktok ?? viewersState.tiktok,
    spotify: override?.spotify ?? viewersState.spotify,
    kick: override?.kick ?? viewersState.kick,
  };
  const total =
    platforms.youtube.viewers +
    platforms.tiktok.viewers +
    platforms.spotify.viewers +
    platforms.kick.viewers;
  return {
    total,
    platforms,
    updatedAt: nowIso(),
  };
}

function broadcastSnapshot() {
  if (subscribers.size === 0) return;
  const payload = `event: viewers\ndata: ${JSON.stringify(buildViewersSnapshot())}\n\n`;
  for (const res of subscribers) {
    try {
      res.write(payload);
    } catch {
      subscribers.delete(res);
    }
  }
}

function hasValidExternalApiKey(req: Request): boolean {
  const configured = process.env['VIEWERS_API_KEY'];
  if (!configured) return false;
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
  const apiKeyHeader = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const candidate = bearerToken || apiKeyHeader;
  if (!candidate) return false;

  const expectedBuf = Buffer.from(configured, 'utf8');
  const candidateBuf = Buffer.from(candidate, 'utf8');
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

function isSameHostOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return false;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '';
    const reqHost = forwardedHost || req.headers.host || '';
    return Boolean(reqHost && originHost === reqHost);
  } catch {
    return false;
  }
}

async function fetchYouTubeLiveViewers(accessToken: string): Promise<PlatformViewerRecord | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const resp = await fetch(
      'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,statistics&broadcastStatus=active&mine=true',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: controller.signal,
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      items?: Array<{ statistics?: { concurrentViewers?: string } }>;
    };
    const items = data.items ?? [];
    if (items.length === 0) return null;
    const viewers = items.reduce((sum, item) => {
      const n = Number(item.statistics?.concurrentViewers ?? 0);
      return sum + (Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
    }, 0);
    return {
      viewers: Math.min(MAX_VIEWERS, viewers),
      isLive: true,
      source: 'oauth_live',
      updatedAt: nowIso(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function handleGetViewers(req: Request, res: Response, sessionCookieName: string) {
  const sid = req.cookies?.[sessionCookieName] as string | undefined;
  const providers = getSessionProviders(sid);
  let youtubeOverride: PlatformViewerRecord | undefined;

  if (providers.youtube?.accessToken) {
    const live = await fetchYouTubeLiveViewers(providers.youtube.accessToken);
    if (live) {
      youtubeOverride = live;
      viewersState.youtube = live;
    }
  }

  const snapshot = buildViewersSnapshot(youtubeOverride ? { youtube: youtubeOverride } : undefined);
  res.json({
    ...snapshot,
    apiKeyConfigured: Boolean(process.env['VIEWERS_API_KEY']),
  });
}

export function handleUpdateViewers(req: Request, res: Response) {
  const apiKeyConfigured = Boolean(process.env['VIEWERS_API_KEY']);
  const validKey = hasValidExternalApiKey(req);
  const sameOrigin = isSameHostOrigin(req);

  if (apiKeyConfigured && !validKey && !sameOrigin) {
    res.status(401).json({ error: 'Unauthorized. Provide a valid VIEWERS_API_KEY bearer token or X-API-Key header.' });
    return;
  }
  if (!apiKeyConfigured && req.headers.origin && !sameOrigin) {
    res.status(403).json({ error: 'Cross-origin update blocked. Configure VIEWERS_API_KEY for external clients.' });
    return;
  }

  const body = (req.body ?? {}) as {
    platform?: unknown;
    viewers?: unknown;
    isLive?: unknown;
  };

  const platformRaw = typeof body.platform === 'string' ? body.platform.toLowerCase().trim() : '';
  if (!isViewerPlatform(platformRaw)) {
    res.status(400).json({ error: 'platform must be one of: youtube, tiktok, spotify, kick.' });
    return;
  }

  const viewersNum = Number(body.viewers);
  if (!Number.isFinite(viewersNum) || viewersNum < 0 || viewersNum > MAX_VIEWERS) {
    res.status(400).json({ error: `viewers must be a number between 0 and ${MAX_VIEWERS}.` });
    return;
  }

  const viewers = Math.floor(viewersNum);
  const isLive = typeof body.isLive === 'boolean' ? body.isLive : viewers > 0;

  viewersState[platformRaw] = {
    viewers,
    isLive,
    source: 'api_reported',
    updatedAt: nowIso(),
  };

  broadcastSnapshot();
  res.json(buildViewersSnapshot());
}

export function handleStreamViewers(req: Request, res: Response) {
  if (subscribers.size >= MAX_SSE_CLIENTS) {
    res.status(503).json({ error: 'Live viewer stream capacity reached. Retry shortly.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  subscribers.add(res);
  res.write(`event: viewers\ndata: ${JSON.stringify(buildViewersSnapshot())}\n\n`);

  const keepalive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepalive);
      subscribers.delete(res);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(keepalive);
    subscribers.delete(res);
  });
}
