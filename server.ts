import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import {
  type OAuthProvider,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getRedirectUri,
  getSessionProviders,
  isAllowedRequestOrigin,
  removeProviderFromSession,
  renderOAuthCallbackHtml,
  saveProviderSession,
} from './server/oauthHelpers.ts';
import {
  handleGetViewers,
  handleStreamViewers,
  handleUpdateViewers,
} from './server/viewersApi.ts';

const VALID_PROVIDERS: OAuthProvider[] = ['spotify', 'youtube', 'tiktok', 'kick'];

function isProvider(val: string): val is OAuthProvider {
  return VALID_PROVIDERS.includes(val as OAuthProvider);
}

function getProviderConfig(provider: OAuthProvider) {
  if (provider === 'spotify') {
    return {
      clientId: process.env['SPOTIFY_CLIENT_ID'] || '',
      clientSecret: process.env['SPOTIFY_CLIENT_SECRET'] || '',
      authorizeUrl: 'https://accounts.spotify.com/authorize',
      tokenUrl: 'https://accounts.spotify.com/api/token',
      scope: 'user-read-email user-read-currently-playing user-read-playback-state',
      envHint: 'SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET',
    };
  }
  if (provider === 'youtube') {
    return {
      clientId: process.env['YOUTUBE_CLIENT_ID'] || '',
      clientSecret: process.env['YOUTUBE_CLIENT_SECRET'] || '',
      authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube',
      envHint: 'YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET',
    };
  }
  if (provider === 'kick') {
    return {
      clientId: process.env['KICK_CLIENT_ID'] || '',
      clientSecret: process.env['KICK_CLIENT_SECRET'] || '',
      authorizeUrl: 'https://id.kick.com/oauth/authorize',
      tokenUrl: 'https://id.kick.com/oauth/token',
      scope: 'user:read channel:read',
      envHint: 'KICK_CLIENT_ID / KICK_CLIENT_SECRET',
    };
  }
  return {
    clientId: process.env['TIKTOK_CLIENT_KEY'] || '',
    clientSecret: process.env['TIKTOK_CLIENT_SECRET'] || '',
    authorizeUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    scope: 'user.info.basic',
    envHint: 'TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET',
  };
}

const app = express();
// Trust Nginx reverse proxy so Secure SameSite=None cookies emit correctly
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

// 1. Report which providers have OAuth credentials configured (no secrets exposed)
app.get('/api/auth/providers', (_req, res) => {
  const redirectUri = getRedirectUri('/auth/callback');
  const providers = VALID_PROVIDERS.map((id) => {
    const cfg = getProviderConfig(id);
    return {
      id,
      configured: Boolean(cfg.clientId && cfg.clientSecret),
      envHint: cfg.envHint,
    };
  });
  res.json({ redirectUri, providers });
});

// 2. Return provider authorize URL and set browser-bound CSRF state nonce cookie
app.get('/api/auth/:provider/url', (req, res) => {
  const providerParam = String(req.params['provider'] || '').toLowerCase();
  if (!isProvider(providerParam)) {
    res.status(400).json({ error: 'Unsupported streaming provider.' });
    return;
  }

  const cfg = getProviderConfig(providerParam);
  if (!cfg.clientId || !cfg.clientSecret) {
    res.status(400).json({
      error: `${cfg.envHint} not configured in Settings > Secrets. You can still link using your RTMP Stream Key below.`,
      notConfigured: true,
      redirectUri: getRedirectUri('/auth/callback'),
      envHint: cfg.envHint,
    });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState(providerParam);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const redirectUri = getRedirectUri('/auth/callback');
  const params = new URLSearchParams();

  if (providerParam === 'tiktok') {
    params.set('client_key', cfg.clientId);
    params.set('response_type', 'code');
    params.set('scope', cfg.scope);
    params.set('redirect_uri', redirectUri);
    params.set('state', state);
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  } else {
    params.set('client_id', cfg.clientId);
    params.set('response_type', 'code');
    params.set('scope', cfg.scope);
    params.set('redirect_uri', redirectUri);
    params.set('state', state);
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
    if (providerParam === 'youtube') {
      params.set('access_type', 'offline');
      params.set('prompt', 'consent');
    }
  }

  res.json({ url: `${cfg.authorizeUrl}?${params.toString()}` });
});

// 3. Shared OAuth callback handler (with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  const consumed = consumeOAuthState(state, stateNonce);
  if (error || !code || !consumed) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, consumed?.provider, error || 'Invalid or expired OAuth state'));
    return;
  }

  const { provider, codeVerifier } = consumed;
  const cfg = getProviderConfig(provider);
  const redirectUri = getRedirectUri('/auth/callback');

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    };

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });

    if (provider === 'spotify') {
      const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
      headers['Authorization'] = `Basic ${basic}`;
    } else if (provider === 'tiktok') {
      body.set('client_key', cfg.clientId);
      body.set('client_secret', cfg.clientSecret);
    } else {
      body.set('client_id', cfg.clientId);
      body.set('client_secret', cfg.clientSecret);
    }

    const tokenResp = await fetch(cfg.tokenUrl, { method: 'POST', headers, body });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    let accountLabel = `Linked ${provider.charAt(0).toUpperCase()}${provider.slice(1)}`;
    try {
      if (provider === 'spotify') {
        const me = await fetch('https://api.spotify.com/v1/me', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (me.ok) {
          const data = (await me.json()) as { display_name?: string; email?: string };
          accountLabel = data.display_name || data.email || accountLabel;
        }
      } else if (provider === 'youtube') {
        const me = await fetch(
          'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
          { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
        );
        if (me.ok) {
          const data = (await me.json()) as {
            items?: Array<{ snippet?: { title?: string } }>;
          };
          accountLabel = data.items?.[0]?.snippet?.title || accountLabel;
        }
      } else if (provider === 'tiktok') {
        const me = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=display_name', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (me.ok) {
          const data = (await me.json()) as {
            data?: { user?: { display_name?: string } };
          };
          accountLabel = data.data?.user?.display_name || accountLabel;
        }
      } else if (provider === 'kick') {
        const me = await fetch('https://api.kick.com/public/v1/users', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (me.ok) {
          const data = (await me.json()) as {
            data?: Array<{ name?: string; username?: string }>;
          };
          accountLabel = data.data?.[0]?.name || data.data?.[0]?.username || accountLabel;
        }
      }
    } catch {
      // Keep default label if optional profile fetch fails
    }

    const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const sid = saveProviderSession(existingSid, provider, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      accountLabel,
      connectedAt: new Date().toISOString(),
    });

    res.cookie(SESSION_COOKIE_NAME, sid, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true, provider));
  } catch (err) {
    console.error('OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, provider, 'Token exchange failed'));
  }
});

// 4. Current linked account status
app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const providers = getSessionProviders(sid);
  const summary: Record<OAuthProvider, { connected: boolean; accountLabel?: string; connectedAt?: string }> = {
    spotify: {
      connected: Boolean(providers.spotify),
      accountLabel: providers.spotify?.accountLabel,
      connectedAt: providers.spotify?.connectedAt,
    },
    youtube: {
      connected: Boolean(providers.youtube),
      accountLabel: providers.youtube?.accountLabel,
      connectedAt: providers.youtube?.connectedAt,
    },
    tiktok: {
      connected: Boolean(providers.tiktok),
      accountLabel: providers.tiktok?.accountLabel,
      connectedAt: providers.tiktok?.connectedAt,
    },
    kick: {
      connected: Boolean(providers.kick),
      accountLabel: providers.kick?.accountLabel,
      connectedAt: providers.kick?.connectedAt,
    },
  };
  res.json(summary);
});

// 5. Disconnect a single provider (CSRF origin check required)
app.post('/api/auth/:provider/disconnect', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const providerParam = String(req.params['provider'] || '').toLowerCase();
  if (!isProvider(providerParam)) {
    res.status(400).json({ error: 'Unsupported provider' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  removeProviderFromSession(sid, providerParam);
  res.json({ ok: true, provider: providerParam });
});

// 6. Validate RTMP / Stream Link configuration & cross-platform bridge settings
app.post('/api/streams/test-link', (req, res) => {
  const body = (req.body ?? {}) as {
    platform?: string;
    rtmpUrl?: string;
    streamKey?: string;
    aspectRatio?: string;
    bitrateKbps?: number;
  };

  const platform = String(body.platform || '').toLowerCase();
  const rtmpUrl = String(body.rtmpUrl || '').trim();
  const streamKey = String(body.streamKey || '').trim();
  const aspectRatio = String(body.aspectRatio || '16:9');
  const bitrateKbps = Number(body.bitrateKbps || 0);

  const warnings: string[] = [];
  let protocolOk = false;

  try {
    const parsed = new URL(rtmpUrl);
    protocolOk = parsed.protocol === 'rtmp:' || parsed.protocol === 'rtmps:' || parsed.protocol === 'https:';
    if (!protocolOk) {
      warnings.push('Use rtmp://, rtmps://, or an HTTPS relay ingest endpoint.');
    }
    if (parsed.hostname.includes('.example')) {
      warnings.push('Replace placeholder ingest host with your real relay or platform RTMP URL.');
    }
  } catch {
    warnings.push('Ingest URL is not a valid URL.');
  }

  if (streamKey.length < 6) {
    warnings.push('Stream key is missing or too short.');
  }

  if (platform === 'tiktok' && aspectRatio !== '9:16') {
    warnings.push('TikTok Live recommends a 9:16 vertical crop for best reach.');
  }
  if (platform === 'spotify' && bitrateKbps > 512) {
    warnings.push('Audio-only Spotify feeds typically target 128–320 kbps.');
  }
  if (platform === 'youtube' && bitrateKbps < 2500) {
    warnings.push('YouTube 1080p HD works best at 4,500–6,000 kbps.');
  }
  if (platform === 'kick' && bitrateKbps < 2500) {
    warnings.push('Kick 1080p HD recommends 4,500–8,000 kbps.');
  }

  const ready = protocolOk && streamKey.length >= 6 && warnings.length === 0;
  res.json({
    ok: ready,
    protocolOk,
    keyPresent: streamKey.length >= 6,
    status: ready ? 'verified' : protocolOk && streamKey.length >= 6 ? 'warnings' : 'invalid',
    message: ready
      ? 'Ingest URL, stream key format, and bitrate profile match platform guidelines.'
      : warnings[0] || 'Check your stream link configuration.',
    warnings,
    checkedAt: new Date().toISOString(),
  });
});

// 7. Live Viewers API (GET snapshot, POST update, GET SSE stream)
app.get('/api/viewers', (req, res) => {
  void handleGetViewers(req, res, SESSION_COOKIE_NAME);
});
app.post('/api/viewers', handleUpdateViewers);
app.get('/api/viewers/stream', handleStreamViewers);

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.get('/.well-known/assetlinks.json', (_req, res) => {
      res.type('application/json').sendFile(path.join(distPath, '.well-known', 'assetlinks.json'));
    });
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Jamiestra server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
