import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
  Unlock,
  AlertTriangle,
} from 'lucide-react';
import {
  AspectRatio,
  ParentalControls,
  PlatformId,
  ScheduleSlot,
  StreamBridgeLink,
  StreamDestination,
  StreamSourceId,
  StudioScene,
} from '../types';
import { hashPin } from './ParentalControlsPanel';

interface StreamsViewProps {
  isLive: boolean;
  primarySource: StreamSourceId;
  bridgeLinks: StreamBridgeLink[];
  destinations: StreamDestination[];
  schedule: ScheduleSlot[];
  scenes: StudioScene[];
  parentalControls?: ParentalControls;
  onSetPrimarySource: (source: StreamSourceId) => void;
  onAddBridgeLink: (link: Omit<StreamBridgeLink, 'id'>) => void;
  onUpdateBridgeLink: (id: string, patch: Partial<StreamBridgeLink>) => void;
  onDeleteBridgeLink: (id: string) => void;
  onUpdateDestination: (id: PlatformId, patch: Partial<StreamDestination>) => void;
  onSyncTitlesAll: (title: string) => void;
  onAddScheduleSlot: (slot: Omit<ScheduleSlot, 'id'>) => void;
  onToggleScheduleSlot: (id: string) => void;
  onDeleteScheduleSlot: (id: string) => void;
  onNotify: (msg: string) => void;
}

interface ProviderConfigInfo {
  id: PlatformId;
  configured: boolean;
  envHint: string;
}

interface ProviderAuthState {
  connected: boolean;
  accountLabel?: string;
  connectedAt?: string;
}

interface TestResult {
  status: 'verified' | 'warnings' | 'invalid';
  message: string;
  warnings: string[];
}

const SOURCE_LABELS: Record<StreamSourceId, string> = {
  studio: 'Jamiestra Studio',
  youtube: 'YouTube Live',
  tiktok: 'TikTok Live',
  spotify: 'Spotify Audio',
  kick: 'Kick Live',
};

export function StreamsView({
  isLive,
  primarySource,
  bridgeLinks,
  destinations,
  schedule,
  scenes,
  parentalControls,
  onSetPrimarySource,
  onAddBridgeLink,
  onUpdateBridgeLink,
  onDeleteBridgeLink,
  onUpdateDestination,
  onSyncTitlesAll,
  onAddScheduleSlot,
  onToggleScheduleSlot,
  onDeleteScheduleSlot,
  onNotify,
}: StreamsViewProps) {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [keysUnlocked, setKeysUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [globalTitle, setGlobalTitle] = useState(destinations[0]?.streamTitle ?? '');

  useEffect(() => {
    setKeysUnlocked(false);
    setPinInput('');
    setPinErr(null);
  }, [parentalControls?.pinHash]);

  const streamKeysLocked = Boolean(
    parentalControls?.enabled &&
      parentalControls?.requirePinForStreamKeys &&
      parentalControls?.pinHash &&
      !keysUnlocked
  );

  const handleUnlockStreamKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinErr(null);
    if (!/^\d{4}$/.test(pinInput)) {
      setPinErr('Enter your 4-digit PIN.');
      return;
    }
    const candidate = await hashPin(pinInput);
    if (candidate === parentalControls?.pinHash) {
      setKeysUnlocked(true);
      setPinInput('');
      onNotify('Stream keys unlocked for this session.');
    } else {
      setPinErr('Incorrect PIN.');
    }
  };

  // Bridge builder form
  const [linkFrom, setLinkFrom] = useState<StreamSourceId>('youtube');
  const [linkTo, setLinkTo] = useState<PlatformId>('tiktok');
  const [linkCropMode, setLinkCropMode] = useState<StreamBridgeLink['autoCropMode']>('auto_fill');

  // Schedule form
  const [newShowTitle, setNewShowTitle] = useState('');
  const [newDayRange, setNewDayRange] = useState('Daily');
  const [newStart, setNewStart] = useState('06:00');
  const [newEnd, setNewEnd] = useState('09:00');
  const [newSceneId, setNewSceneId] = useState(scenes[0]?.id ?? '');

  // Real OAuth state from server
  const [providerConfigs, setProviderConfigs] = useState<Record<PlatformId, ProviderConfigInfo>>({
    youtube: { id: 'youtube', configured: false, envHint: 'YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET' },
    tiktok: { id: 'tiktok', configured: false, envHint: 'TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET' },
    spotify: { id: 'spotify', configured: false, envHint: 'SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET' },
    kick: { id: 'kick', configured: false, envHint: 'KICK_CLIENT_ID / KICK_CLIENT_SECRET' },
  });
  const [redirectUri, setRedirectUri] = useState(`${window.location.origin}/auth/callback`);
  const [authStatus, setAuthStatus] = useState<Record<PlatformId, ProviderAuthState>>({
    youtube: { connected: false },
    tiktok: { connected: false },
    spotify: { connected: false },
    kick: { connected: false },
  });
  const [connectingProvider, setConnectingProvider] = useState<PlatformId | null>(null);
  const [setupHintProvider, setSetupHintProvider] = useState<PlatformId | null>(null);
  const [testResults, setTestResults] = useState<Record<string, TestResult>>({});
  const [testingId, setTestingId] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as Record<PlatformId, ProviderAuthState>;
        setAuthStatus(data);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetch('/api/auth/providers', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { redirectUri?: string; providers?: ProviderConfigInfo[] } | null) => {
        if (!data) return;
        if (data.redirectUri) setRedirectUri(data.redirectUri);
        if (data.providers) {
          const map = { ...providerConfigs };
          for (const p of data.providers) {
            map[p.id] = p;
          }
          setProviderConfigs(map);
        }
      })
      .catch(() => {});
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  // Listen for same-origin OAuth popup completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        refreshAuthStatus();
        onNotify(`Connected ${SOURCE_LABELS[event.data.provider as PlatformId] ?? 'account'}.`);
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        onNotify(event.data.error || 'Could not finish account connection.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onNotify, refreshAuthStatus, stopPolling]);

  const handleConnectOAuth = async (provider: PlatformId) => {
    setSetupHintProvider(null);
    setConnectingProvider(provider);
    try {
      const res = await fetch(`/api/auth/${provider}/url`, { credentials: 'include' });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        notConfigured?: boolean;
        redirectUri?: string;
      };
      if (!res.ok || !data.url) {
        setConnectingProvider(null);
        if (data.notConfigured) {
          if (data.redirectUri) setRedirectUri(data.redirectUri);
          setSetupHintProvider(provider);
        }
        onNotify(data.error || 'Account OAuth credentials are not configured yet.');
        return;
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnectingProvider(null);
        onNotify('Allow popups in your browser to connect your account.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        refreshAuthStatus();
      }, 500);
    } catch {
      setConnectingProvider(null);
      onNotify('Unable to start connection right now.');
    }
  };

  const handleDisconnectOAuth = async (provider: PlatformId) => {
    try {
      const res = await fetch(`/api/auth/${provider}/disconnect`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        await refreshAuthStatus();
        onNotify(`Disconnected ${SOURCE_LABELS[provider]}.`);
      }
    } catch {
      onNotify('Failed to disconnect account.');
    }
  };

  const handleTestLink = async (dest: StreamDestination) => {
    setTestingId(dest.id);
    try {
      const res = await fetch('/api/streams/test-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: dest.id,
          rtmpUrl: dest.rtmpUrl,
          streamKey: dest.streamKey,
          aspectRatio: dest.aspectRatio,
          bitrateKbps: dest.bitrateKbps,
        }),
      });
      const data = (await res.json()) as TestResult;
      setTestResults((prev) => ({ ...prev, [dest.id]: data }));
      onNotify(`${dest.name}: ${data.message}`);
    } catch {
      onNotify(`Could not verify ${dest.name} link.`);
    } finally {
      setTestingId(null);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied to clipboard.`);
    } catch {
      onNotify(`Copy blocked — select and copy ${label} manually.`);
    }
  };

  const handleCreateBridge = (e: React.FormEvent) => {
    e.preventDefault();
    if (linkFrom === linkTo) {
      onNotify('Pick two different stream apps to link together.');
      return;
    }
    const duplicate = bridgeLinks.some((b) => b.source === linkFrom && b.target === linkTo);
    if (duplicate) {
      onNotify(`${SOURCE_LABELS[linkFrom]} is already linked to ${SOURCE_LABELS[linkTo]}.`);
      return;
    }
    onAddBridgeLink({
      source: linkFrom,
      target: linkTo,
      enabled: true,
      syncVideo: linkCropMode !== 'audio_only',
      syncAudio: true,
      syncMetadata: true,
      syncChat: linkTo !== 'spotify',
      autoCropMode: linkCropMode,
    });
    onNotify(`Linked ${SOURCE_LABELS[linkFrom]} → ${SOURCE_LABELS[linkTo]}.`);
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim()) return;
    onAddScheduleSlot({
      dayRange: newDayRange,
      startTime: newStart,
      endTime: newEnd,
      showTitle: newShowTitle.trim(),
      sceneId: newSceneId || scenes[0]?.id,
      platforms: ['youtube', 'tiktok', 'spotify'],
      active: true,
    });
    setNewShowTitle('');
    onNotify('Added 24/7 rotation block to schedule.');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-8">
      {/* Header & Global Metadata Sync */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-[#232934] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F4F8]">
            24/7 Stream Bridge &amp; Links
          </h1>
          <p className="text-sm text-[#98A2B3]">
            Route video, audio, titles, and chat directly between YouTube, TikTok, and Spotify.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!globalTitle.trim()) return;
            onSyncTitlesAll(globalTitle.trim());
            onNotify('Synced stream title across YouTube, TikTok, and Spotify.');
          }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto"
        >
          <input
            type="text"
            value={globalTitle}
            onChange={(e) => setGlobalTitle(e.target.value)}
            placeholder="Push title to all 3 platforms..."
            className="w-full sm:w-80 rounded-md border border-[#2C3442] bg-[#111419] px-3 py-2 text-xs text-[#F1F4F8]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#F1F4F8] text-[#0B0D10] hover:bg-white whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync All Titles
          </button>
        </form>
      </div>

      {/* Interactive Cross-Platform Stream Bridge */}
      <section className="rounded-lg border border-[#232934] bg-[#111419] p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[#232934] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F1F4F8]">Link Stream Apps Together</h2>
            <p className="text-xs text-[#98A2B3]">
              Choose your main broadcast source and create live relay links between YouTube, TikTok, and Spotify.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="primary-source-select" className="text-xs text-[#98A2B3] whitespace-nowrap">
              Primary Source
            </label>
            <select
              id="primary-source-select"
              value={primarySource}
              onChange={(e) => {
                const next = e.target.value as StreamSourceId;
                onSetPrimarySource(next);
                onNotify(`Primary ingest source set to ${SOURCE_LABELS[next]}.`);
              }}
              className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-1.5 text-xs font-medium text-[#F1F4F8]"
            >
              <option value="studio">Jamiestra Studio</option>
              <option value="youtube">YouTube Live</option>
              <option value="tiktok">TikTok Live</option>
              <option value="spotify">Spotify Audio</option>
              <option value="kick">Kick Live</option>
            </select>
          </div>
        </div>

        {/* Create New Bridge Form */}
        <form
          onSubmit={handleCreateBridge}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-md border border-[#232934] bg-[#0E1116] p-3.5"
        >
          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs text-[#98A2B3]">From App</label>
            <select
              value={linkFrom}
              onChange={(e) => setLinkFrom(e.target.value as StreamSourceId)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
            >
              <option value="studio">Jamiestra Studio</option>
              <option value="youtube">YouTube Live</option>
              <option value="tiktok">TikTok Live</option>
              <option value="spotify">Spotify Audio</option>
              <option value="kick">Kick Live</option>
            </select>
          </div>

          <div className="hidden sm:flex sm:col-span-1 items-center justify-center pb-2 text-[#667085]">
            <ArrowRight className="h-4 w-4" />
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs text-[#98A2B3]">To App</label>
            <select
              value={linkTo}
              onChange={(e) => setLinkTo(e.target.value as PlatformId)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
            >
              <option value="youtube">YouTube Live</option>
              <option value="tiktok">TikTok Live</option>
              <option value="spotify">Spotify Audio</option>
              <option value="kick">Kick Live</option>
            </select>
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs text-[#98A2B3]">Relay Mode</label>
            <select
              value={linkCropMode}
              onChange={(e) => setLinkCropMode(e.target.value as StreamBridgeLink['autoCropMode'])}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
            >
              <option value="auto_fill">Auto-Crop Video + Audio</option>
              <option value="letterbox">Letterbox Video + Audio</option>
              <option value="audio_only">Audio Only (Spotify / Radio)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#E53935] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C62828] whitespace-nowrap"
            >
              <Link2 className="h-3.5 w-3.5" />
              Link Apps
            </button>
          </div>
        </form>

        {/* Active Cross-Platform Links */}
        <div className="divide-y divide-[#232934]">
          {bridgeLinks.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#98A2B3]">
              No active app links yet. Use the form above to link YouTube, TikTok, or Spotify.
            </div>
          ) : (
            bridgeLinks.map((bridge) => (
              <div
                key={bridge.id}
                className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-[#F1F4F8]">
                    {SOURCE_LABELS[bridge.source]}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#98A2B3]" />
                  <span className="text-sm font-semibold text-[#F1F4F8]">
                    {SOURCE_LABELS[bridge.target]}
                  </span>
                  <span aria-hidden="true" className="text-[#475467]">·</span>
                  <span className="text-xs font-mono text-[#98A2B3]">
                    {bridge.autoCropMode === 'audio_only'
                      ? 'Audio Only'
                      : bridge.autoCropMode === 'letterbox'
                        ? 'Letterbox'
                        : 'Auto-Crop'}
                  </span>
                  <span aria-hidden="true" className="text-[#475467]">·</span>
                  <span className={`text-xs font-medium ${bridge.enabled ? 'text-[#86EFAC]' : 'text-[#98A2B3]'}`}>
                    {bridge.enabled ? 'Linked' : 'Paused'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'syncVideo', label: 'Video' },
                      { key: 'syncAudio', label: 'Audio' },
                      { key: 'syncMetadata', label: 'Title' },
                      { key: 'syncChat', label: 'Chat' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        onUpdateBridgeLink(bridge.id, { [opt.key]: !bridge[opt.key] })
                      }
                      className={`px-2.5 py-1 text-[11px] font-medium rounded border whitespace-nowrap transition-colors ${
                        bridge[opt.key]
                          ? 'border-[#323A48] bg-[#1D232D] text-[#F1F4F8]'
                          : 'border-[#232934] bg-[#0B0D10] text-[#667085]'
                      }`}
                    >
                      {opt.label}: {bridge[opt.key] ? 'On' : 'Off'}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => onUpdateBridgeLink(bridge.id, { enabled: !bridge.enabled })}
                    className={`ml-1 px-2.5 py-1 text-[11px] font-medium rounded border whitespace-nowrap ${
                      bridge.enabled
                        ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                        : 'border-[#2C3442] text-[#98A2B3]'
                    }`}
                  >
                    {bridge.enabled ? 'Active' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBridgeLink(bridge.id)}
                    aria-label={`Remove link from ${SOURCE_LABELS[bridge.source]} to ${SOURCE_LABELS[bridge.target]}`}
                    className="p-1.5 text-[#98A2B3] hover:text-[#EF5350]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Platform Connection Cards (OAuth + RTMP Keys + Test Link) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {destinations.map((dest) => {
          const isKeyShown = Boolean(revealedKeys[dest.id]);
          const liveNow = isLive && dest.enabled;
          const acct = authStatus[dest.id];
          const cfg = providerConfigs[dest.id];
          const testRes = testResults[dest.id];
          const showSetup = setupHintProvider === dest.id;

          return (
            <div
              key={dest.id}
              className="rounded-lg border border-[#232934] bg-[#111419] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#F1F4F8]">{dest.name}</h2>
                    <p className="text-xs text-[#98A2B3] font-mono tabular-nums mt-0.5">
                      {liveNow ? 'Streaming' : dest.enabled ? 'Standby' : 'Disabled'} ·{' '}
                      {dest.uptimePercent}% uptime · {dest.followers.toLocaleString()} followers
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateDestination(dest.id, { enabled: !dest.enabled })}
                    className={`px-3 py-1.5 text-xs font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                      dest.enabled
                        ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                        : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                    }`}
                  >
                    {dest.enabled ? 'Enabled' : 'Paused'}
                  </button>
                </div>

                {/* Account OAuth Connect / Disconnect */}
                <div className="rounded-md border border-[#232934] bg-[#0E1116] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#F1F4F8] truncate">
                        {acct.connected ? acct.accountLabel || 'Account Connected' : 'Direct Account Link'}
                      </div>
                      <div className="text-[11px] text-[#98A2B3]">
                        {acct.connected
                          ? 'OAuth connected'
                          : cfg.configured
                            ? 'Ready to authorize'
                            : 'RTMP key mode (OAuth optional)'}
                      </div>
                    </div>
                    {acct.connected ? (
                      <button
                        type="button"
                        onClick={() => handleDisconnectOAuth(dest.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap shrink-0"
                      >
                        <Unlink className="h-3 w-3" />
                        Disconnect
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleConnectOAuth(dest.id)}
                        disabled={connectingProvider === dest.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded bg-[#F1F4F8] text-[#0B0D10] hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        <Link2 className="h-3 w-3" />
                        {connectingProvider === dest.id ? 'Opening...' : 'Connect'}
                      </button>
                    )}
                  </div>

                  {showSetup && (
                    <div className="border-t border-[#232934] pt-2.5 space-y-1.5 text-[11px] text-[#98A2B3]">
                      <p className="text-[#FCD34D]">
                        To enable OAuth sign-in, add <span className="font-mono text-[#F1F4F8]">{cfg.envHint}</span> in Settings &gt; Secrets.
                      </p>
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 truncate rounded bg-[#0B0D10] px-2 py-1 font-mono text-[10px] text-[#E4E7EC]">
                          {redirectUri}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(redirectUri, 'Callback URL')}
                          className="p-1 text-[#98A2B3] hover:text-[#F1F4F8]"
                          aria-label="Copy callback URL"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* RTMP Key & Format Controls */}
                <div className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-xs text-[#98A2B3]">Stream Title</label>
                    <input
                      type="text"
                      value={dest.streamTitle}
                      onChange={(e) => onUpdateDestination(dest.id, { streamTitle: e.target.value })}
                      className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
                    />
                  </div>

                  {streamKeysLocked ? (
                    <form
                      onSubmit={handleUnlockStreamKeys}
                      className="rounded-md border border-[#232934] bg-[#0B0D10] p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#FCD34D]">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        RTMP URL &amp; stream key locked by parental controls
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={pinInput}
                          onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="4-digit PIN"
                          className="flex-1 min-w-0 rounded-md border border-[#2C3442] bg-[#111419] px-2.5 py-1.5 text-xs font-mono tracking-widest text-[#F1F4F8]"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-md bg-[#F1F4F8] px-3 py-1.5 text-xs font-semibold text-[#0B0D10] hover:bg-white whitespace-nowrap shrink-0"
                        >
                          <Unlock className="h-3 w-3" />
                          Unlock
                        </button>
                      </div>
                      {pinErr && <p className="text-[11px] text-[#FCA5A5]">{pinErr}</p>}
                    </form>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <label className="text-xs text-[#98A2B3]">Ingest RTMP URL</label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={dest.rtmpUrl}
                            onChange={(e) => onUpdateDestination(dest.id, { rtmpUrl: e.target.value })}
                            className="flex-1 min-w-0 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs font-mono text-[#F1F4F8]"
                          />
                          <button
                            type="button"
                            onClick={() => handleCopy(dest.rtmpUrl, `${dest.name} RTMP URL`)}
                            aria-label={`Copy ${dest.name} RTMP URL`}
                            className="p-1.5 rounded-md border border-[#2C3442] bg-[#171B22] text-[#98A2B3] hover:text-[#F1F4F8]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs text-[#98A2B3]">Stream Key</label>
                        <div className="flex gap-1.5">
                          <input
                            type={isKeyShown ? 'text' : 'password'}
                            value={dest.streamKey}
                            onChange={(e) => onUpdateDestination(dest.id, { streamKey: e.target.value })}
                            className="flex-1 min-w-0 rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs font-mono text-[#F1F4F8]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedKeys((prev) => ({ ...prev, [dest.id]: !prev[dest.id] }))
                            }
                            aria-label={`Toggle visibility for ${dest.name} stream key`}
                            className="p-1.5 rounded-md border border-[#2C3442] bg-[#171B22] text-[#98A2B3] hover:text-[#F1F4F8]"
                          >
                            {isKeyShown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(dest.streamKey, `${dest.name} stream key`)}
                            aria-label={`Copy ${dest.name} stream key`}
                            className="p-1.5 rounded-md border border-[#2C3442] bg-[#171B22] text-[#98A2B3] hover:text-[#F1F4F8]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-xs text-[#98A2B3]">Aspect Crop</label>
                      <select
                        value={dest.aspectRatio}
                        onChange={(e) =>
                          onUpdateDestination(dest.id, {
                            aspectRatio: e.target.value as AspectRatio,
                          })
                        }
                        className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-1.5 text-xs font-mono text-[#F1F4F8]"
                      >
                        <option value="16:9">16:9 Landscape</option>
                        <option value="9:16">9:16 Vertical</option>
                        <option value="1:1">1:1 Square</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#98A2B3]">Bitrate (kbps)</label>
                      <input
                        type="number"
                        min={128}
                        max={12000}
                        step={100}
                        value={dest.bitrateKbps}
                        onChange={(e) =>
                          onUpdateDestination(dest.id, {
                            bitrateKbps: Number(e.target.value) || 320,
                          })
                        }
                        className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F1F4F8]"
                      />
                    </div>
                  </div>

                  {testRes && (
                    <div className="flex items-start gap-2 rounded-md border border-[#232934] bg-[#0B0D10] p-2.5 text-[11px]">
                      {testRes.status === 'verified' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#86EFAC] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#FCD34D] shrink-0 mt-0.5" />
                      )}
                      <span className="text-[#E4E7EC]">{testRes.message}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#232934] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleTestLink(dest)}
                  disabled={testingId === dest.id}
                  className="px-3 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] disabled:opacity-50 whitespace-nowrap"
                >
                  {testingId === dest.id ? 'Checking...' : 'Test Link'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDestination(dest.id, { autoReconnect: !dest.autoReconnect })
                  }
                  className="text-xs text-[#98A2B3] hover:text-[#F1F4F8] whitespace-nowrap"
                >
                  Auto-reconnect: {dest.autoReconnect ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* 24/7 Rotation Schedule */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#F1F4F8]">24/7 Automated Show Schedule</h2>
          <p className="text-xs text-[#98A2B3]">
            Define recurring time blocks that automatically swap your active scene and playlist loop.
          </p>
        </div>

        <form
          onSubmit={handleAddSlot}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end rounded-lg border border-[#232934] bg-[#111419] p-4"
        >
          <div className="sm:col-span-3 space-y-1">
            <label className="text-xs text-[#98A2B3]">Show Title</label>
            <input
              type="text"
              value={newShowTitle}
              onChange={(e) => setNewShowTitle(e.target.value)}
              placeholder="Morning Focus Loop"
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#98A2B3]">Days</label>
            <select
              value={newDayRange}
              onChange={(e) => setNewDayRange(e.target.value)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-2 text-xs text-[#F1F4F8]"
            >
              <option>Daily</option>
              <option>Mon – Fri</option>
              <option>Sat – Sun</option>
              <option>Fri – Sun</option>
            </select>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#98A2B3]">Start</label>
            <input
              type="time"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-2 text-xs font-mono text-[#F1F4F8]"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#98A2B3]">End</label>
            <input
              type="time"
              value={newEnd}
              onChange={(e) => setNewEnd(e.target.value)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-2 text-xs font-mono text-[#F1F4F8]"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="text-xs text-[#98A2B3]">Scene</label>
            <select
              value={newSceneId}
              onChange={(e) => setNewSceneId(e.target.value)}
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-2 text-xs text-[#F1F4F8]"
            >
              {scenes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-[#E53935] py-2 text-xs font-semibold text-white hover:bg-[#C62828]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </form>

        <div className="overflow-x-auto rounded-lg border border-[#232934] bg-[#111419]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232934] bg-[#0E1116] text-[#98A2B3]">
              <tr>
                <th className="py-3 px-4 font-medium">Window</th>
                <th className="py-3 px-4 font-medium">Show Title</th>
                <th className="py-3 px-4 font-medium">Scene</th>
                <th className="py-3 px-4 font-medium">Platforms</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232934]">
              {schedule.map((slot) => {
                const sceneName = scenes.find((s) => s.id === slot.sceneId)?.title ?? 'Custom';
                return (
                  <tr key={slot.id} className="hover:bg-[#161A22]">
                    <td className="py-3 px-4 font-mono tabular-nums text-[#F1F4F8] whitespace-nowrap">
                      {slot.dayRange} · {slot.startTime}–{slot.endTime}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#F1F4F8]">{slot.showTitle}</td>
                    <td className="py-3 px-4 text-[#98A2B3]">{sceneName}</td>
                    <td className="py-3 px-4 text-[#98A2B3] capitalize">
                      {slot.platforms.join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleScheduleSlot(slot.id)}
                          className={`px-2 py-1 text-[11px] font-medium rounded border ${
                            slot.active
                              ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                              : 'border-[#2C3442] text-[#98A2B3]'
                          }`}
                        >
                          {slot.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteScheduleSlot(slot.id)}
                          aria-label={`Delete ${slot.showTitle}`}
                          className="p-1 text-[#98A2B3] hover:text-[#EF5350]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
