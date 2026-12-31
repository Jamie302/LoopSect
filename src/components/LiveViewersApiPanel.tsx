import React, { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { PlatformId } from '../types';

export interface PlatformViewerStatus {
  viewers: number;
  isLive: boolean;
  source: 'idle' | 'api_reported' | 'oauth_live';
  updatedAt: string;
}

export interface ViewersApiSnapshot {
  total: number;
  platforms: Record<PlatformId, PlatformViewerStatus>;
  updatedAt: string;
  apiKeyConfigured?: boolean;
}

interface LiveViewersApiPanelProps {
  snapshot: ViewersApiSnapshot | null;
  onRefresh: () => Promise<void>;
  onPushUpdate: (platform: PlatformId, viewers: number) => Promise<void>;
  onNotify: (msg: string) => void;
}

const SOURCE_LABELS: Record<PlatformViewerStatus['source'], string> = {
  idle: 'No live report yet',
  api_reported: 'Synced via Viewers API',
  oauth_live: 'Live from YouTube API',
};

export function LiveViewersApiPanel({
  snapshot,
  onRefresh,
  onPushUpdate,
  onNotify,
}: LiveViewersApiPanelProps) {
  const [platform, setPlatform] = useState<PlatformId>('youtube');
  const [countInput, setCountInput] = useState('0');
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const endpoints = [
    { method: 'GET', path: '/api/viewers', note: 'Fetch current viewer counts' },
    { method: 'POST', path: '/api/viewers', note: 'Report live count for youtube, tiktok, spotify, or kick' },
    { method: 'GET', path: '/api/viewers/stream', note: 'Real-time Server-Sent Events stream' },
  ];

  const handleCopy = async (path: string) => {
    const full = `${origin}${path}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopiedUrl(path);
      onNotify(`Copied ${path} URL.`);
      window.setTimeout(() => setCopiedUrl(null), 1600);
    } catch {
      onNotify(`Select and copy ${full} manually.`);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.floor(Number(countInput));
    if (!Number.isFinite(num) || num < 0 || num > 10_000_000) {
      onNotify('Enter a viewer count between 0 and 10,000,000.');
      return;
    }
    setSaving(true);
    try {
      await onPushUpdate(platform, num);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232934] pb-4">
        <div>
          <h2 className="text-base font-semibold text-[#F1F4F8]">Live Viewers API</h2>
          <p className="text-xs text-[#98A2B3]">
            Read or push real-time viewer counts across YouTube, TikTok, Spotify, and Kick. Counts stay in memory only and reset when the server restarts.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Syncing...' : 'Refresh Now'}
        </button>
      </div>

      {/* Live Endpoint Directory */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {endpoints.map((ep) => (
          <div
            key={`${ep.method}-${ep.path}`}
            className="rounded-md border border-[#232934] bg-[#0E1116] p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#F1F4F8]">
                <span className={ep.method === 'POST' ? 'text-[#FCD34D]' : 'text-[#86EFAC]'}>
                  {ep.method}
                </span>{' '}
                {ep.path}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(ep.path)}
                aria-label={`Copy ${ep.method} ${ep.path}`}
                className="p-1 text-[#98A2B3] hover:text-[#F1F4F8] shrink-0"
              >
                {copiedUrl === ep.path ? (
                  <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-[#98A2B3]">{ep.note}</p>
          </div>
        ))}
      </div>

      {/* Per-Platform Live Feed Status + Quick Update Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['youtube', 'tiktok', 'spotify', 'kick'] as PlatformId[]).map((id) => {
            const rec = snapshot?.platforms[id];
            return (
              <div key={id} className="rounded-md border border-[#232934] bg-[#0B0D10] p-3 space-y-1">
                <div className="text-xs font-medium capitalize text-[#98A2B3]">{id}</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-[#F1F4F8]">
                  {(rec?.viewers ?? 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-[#667085] truncate">
                  {rec ? SOURCE_LABELS[rec.source] : 'Connecting...'}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-5 space-y-1">
            <label htmlFor="viewer-api-platform" className="text-[11px] text-[#98A2B3]">
              Platform
            </label>
            <select
              id="viewer-api-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformId)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
            >
              <option value="youtube">YouTube</option>
              <option value="tiktok">TikTok</option>
              <option value="spotify">Spotify</option>
              <option value="kick">Kick</option>
            </select>
          </div>
          <div className="sm:col-span-4 space-y-1">
            <label htmlFor="viewer-api-count" className="text-[11px] text-[#98A2B3]">
              Live Count
            </label>
            <input
              id="viewer-api-count"
              type="number"
              min={0}
              max={10000000}
              value={countInput}
              onChange={(e) => setCountInput(e.target.value)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs font-mono tabular-nums text-[#F1F4F8]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-md bg-[#F1F4F8] py-2 text-xs font-semibold text-[#0B0D10] hover:bg-white disabled:opacity-50 whitespace-nowrap"
            >
              {saving ? 'Sending' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
