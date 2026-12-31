import { useCallback, useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  AppState,
  AudioMixerState,
  BroadcastConfig,
  FilterSettings,
  ModerationAction,
  ModerationRules,
  MonetizationConfig,
  ParentalControls,
  PlatformId,
  SavedPaymentCard,
  ScheduleSlot,
  SponsorOverlay,
  StreamBridgeLink,
  StreamDestination,
  StreamSourceId,
  StudioScene,
  TimelineClip,
  ViewId,
} from './types';
import { INITIAL_STATE, SCENE_IMAGES } from './data/seedData';
import { evaluateMessage } from './utils/moderation';
import { TopBar } from './components/TopBar';
import { StudioView } from './components/StudioView';
import { EditorView, ToolTab } from './components/EditorView';
import { StreamsView } from './components/StreamsView';
import { ModerationView } from './components/ModerationView';
import { AnalyticsView } from './components/AnalyticsView';
import { AccountView } from './components/AccountView';
import { WikiView } from './components/WikiView';
import { hashPin } from './components/ParentalControlsPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PlayStoreListingModal } from './components/PlayStoreListingModal';
import type { ViewersApiSnapshot } from './components/LiveViewersApiPanel';
import { useAuth } from './contexts/AuthContext';

const STORAGE_KEY = 'loopcast_studio_state_v1';
const MATURE_CHAT_WORDS = ['nsfw', 'explicit', '18+', 'gambling', 'betting', 'casino'];

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    // Never restore ephemeral blob URLs from previous session
    const scenes = (parsed.scenes ?? INITIAL_STATE.scenes).filter(
      (s) => !s.isVideo && !s.imageUrl.startsWith('blob:')
    );
    const safeCards: SavedPaymentCard[] = Array.isArray(parsed.paymentCards)
      ? parsed.paymentCards
          .filter((c): c is SavedPaymentCard => Boolean(c && typeof c.id === 'string' && typeof c.last4 === 'string'))
          .map((c) => ({
            id: c.id,
            brand: c.brand,
            last4: c.last4.replace(/\D/g, '').slice(-4),
            expMonth: String(c.expMonth || '').slice(0, 2),
            expYear: String(c.expYear || '').slice(0, 2),
            cardholderName: String(c.cardholderName || '').slice(0, 80),
            billingPostal: String(c.billingPostal || '').slice(0, 16),
            isDefault: Boolean(c.isDefault),
            addedAt: String(c.addedAt || ''),
          }))
      : INITIAL_STATE.paymentCards;
    const savedDestinations = Array.isArray(parsed.destinations)
      ? parsed.destinations
      : INITIAL_STATE.destinations;
    const missingDestinations = INITIAL_STATE.destinations.filter(
      (def) => !savedDestinations.some((d) => d.id === def.id)
    );
    const destinations = [...savedDestinations, ...missingDestinations];
    return {
      ...INITIAL_STATE,
      ...parsed,
      destinations,
      primarySource: parsed.primarySource ?? INITIAL_STATE.primarySource,
      bridgeLinks: parsed.bridgeLinks ?? INITIAL_STATE.bridgeLinks,
      parentalControls: {
        ...INITIAL_STATE.parentalControls,
        ...parsed.parentalControls,
      },
      paymentCards: safeCards,
      scenes: scenes.length > 0 ? scenes : INITIAL_STATE.scenes,
      adBreakActiveSec: 0,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export default function App() {
  const { profile } = useAuth();
  const [state, setState] = useState<AppState>(loadInitialState);
  const [editorToolTab, setEditorToolTab] = useState<ToolTab>('media');
  const [accountInitialTab, setAccountInitialTab] = useState<'account' | 'settings'>('account');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [playListingOpen, setPlayListingOpen] = useState(false);
  const [broadcastPinEntry, setBroadcastPinEntry] = useState('');
  const [broadcastPinError, setBroadcastPinError] = useState<string | null>(null);
  const [viewersSnapshot, setViewersSnapshot] = useState<ViewersApiSnapshot | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  const applyViewersSnapshot = useCallback((snap: ViewersApiSnapshot) => {
    setViewersSnapshot(snap);
    setState((prev) => ({
      ...prev,
      destinations: prev.destinations.map((d) => {
        const live = snap.platforms[d.id];
        if (!live || live.source === 'idle') return d;
        return { ...d, viewers: live.viewers };
      }),
    }));
  }, []);

  const refreshViewers = useCallback(async () => {
    try {
      const resp = await fetch('/api/viewers', { credentials: 'include' });
      if (!resp.ok) return;
      const snap = (await resp.json()) as ViewersApiSnapshot;
      applyViewersSnapshot(snap);
    } catch {
      // Ignore transient network errors
    }
  }, [applyViewersSnapshot]);

  const pushViewerUpdate = useCallback(
    async (platform: PlatformId, viewers: number) => {
      try {
        const resp = await fetch('/api/viewers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ platform, viewers }),
        });
        const data = (await resp.json()) as ViewersApiSnapshot & { error?: string };
        if (!resp.ok) {
          notify(data.error || 'Could not update viewer count.');
          return;
        }
        applyViewersSnapshot(data);
        notify(`Updated ${platform} live count to ${viewers.toLocaleString()}.`);
      } catch {
        notify('Unable to reach Viewers API right now.');
      }
    },
    [applyViewersSnapshot, notify]
  );

  // Subscribe to real-time Viewers API updates via Server-Sent Events
  useEffect(() => {
    void refreshViewers();
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/viewers/stream');
    const onViewers = (e: Event) => {
      try {
        const data = JSON.parse((e as MessageEvent<string>).data) as ViewersApiSnapshot;
        applyViewersSnapshot(data);
      } catch {
        // Ignore malformed event payloads
      }
    };
    es.addEventListener('viewers', onViewers);
    return () => {
      es.removeEventListener('viewers', onViewers);
      es.close();
    };
  }, [applyViewersSnapshot, refreshViewers]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist user studio settings locally
  useEffect(() => {
    try {
      const serializable: Partial<AppState> = {
        ...state,
        scenes: state.scenes.filter((s) => !s.isVideo && !s.imageUrl.startsWith('blob:')),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  // Live broadcast clock, ad break countdown & daily time limit enforcement
  useEffect(() => {
    if (!state.isLive && state.adBreakActiveSec <= 0) return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        const nextElapsed = prev.isLive ? prev.liveElapsedSec + 1 : prev.liveElapsedSec;
        const limitSec = prev.parentalControls.enabled
          ? prev.parentalControls.dailyLimitMinutes * 60
          : 0;
        const hitLimit = prev.isLive && limitSec > 0 && nextElapsed >= limitSec;
        if (hitLimit) {
          notify('Daily parental control stream limit reached. Broadcast moved to standby.');
        }
        return {
          ...prev,
          isLive: hitLimit ? false : prev.isLive,
          liveElapsedSec: nextElapsed,
          adBreakActiveSec: Math.max(0, prev.adBreakActiveSec - 1),
          destinations: hitLimit
            ? prev.destinations.map((d) => ({
                ...d,
                status: d.enabled ? 'connected' : 'paused',
              }))
            : prev.destinations,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [state.isLive, state.adBreakActiveSec, notify]);

  // 24/7 auto-loop playlist rotation
  useEffect(() => {
    if (!state.isLive || !state.broadcast.autoLoop24x7) return;
    const activeScene = state.scenes.find((s) => s.id === state.activeSceneId);
    const delayMs = Math.max(8, activeScene?.durationSec ?? 16) * 1000;
    const timer = window.setTimeout(() => {
      setState((prev) => {
        const queued = prev.scenes.filter((s) => s.enabledInLoop);
        if (queued.length <= 1) return prev;
        const idx = queued.findIndex((s) => s.id === prev.activeSceneId);
        const nextScene = queued[(idx + 1) % queued.length];
        return { ...prev, activeSceneId: nextScene.id };
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [state.isLive, state.broadcast.autoLoop24x7, state.activeSceneId, state.scenes]);

  const executeToggleLive = () => {
    setState((prev) => {
      const nextLive = !prev.isLive;
      const limitSec = prev.parentalControls.enabled
        ? prev.parentalControls.dailyLimitMinutes * 60
        : 0;
      if (nextLive && limitSec > 0 && prev.liveElapsedSec >= limitSec) {
        notify('Daily stream time limit already reached. Adjust it in Settings & Parental Controls.');
        return prev;
      }
      notify(nextLive ? 'Broadcast is now live on all enabled channels.' : 'Broadcast moved to standby.');
      return {
        ...prev,
        isLive: nextLive,
        destinations: prev.destinations.map((d) => ({
          ...d,
          status: nextLive && d.enabled ? 'streaming' : d.enabled ? 'connected' : 'paused',
        })),
      };
    });
  };

  const handleToggleLive = () => {
    if (
      state.parentalControls.enabled &&
      state.parentalControls.requirePinToBroadcast &&
      state.parentalControls.pinHash
    ) {
      setBroadcastPinEntry('');
      setBroadcastPinError(null);
      setPinModalOpen(true);
      return;
    }
    executeToggleLive();
  };

  const handleConfirmBroadcastPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcastPinError(null);
    if (!/^\d{4}$/.test(broadcastPinEntry)) {
      setBroadcastPinError('Enter your 4-digit PIN.');
      return;
    }
    const candidate = await hashPin(broadcastPinEntry);
    if (candidate === state.parentalControls.pinHash) {
      setPinModalOpen(false);
      setBroadcastPinEntry('');
      executeToggleLive();
    } else {
      setBroadcastPinError('Incorrect PIN. Try again.');
    }
  };

  const handleSkipNextScene = () => {
    setState((prev) => {
      const list = prev.scenes.filter((s) => s.enabledInLoop);
      const pool = list.length > 0 ? list : prev.scenes;
      const idx = pool.findIndex((s) => s.id === prev.activeSceneId);
      const next = pool[(idx + 1) % pool.length];
      return { ...prev, activeSceneId: next.id };
    });
  };

  const handleAddSceneFromFile = (file: File): StudioScene => {
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 32) || 'Imported Media';
    const newScene: StudioScene = {
      id: `scene-${Date.now()}`,
      title: cleanName,
      subtitle: isVideo ? 'Uploaded video clip' : 'Uploaded artwork',
      category: isVideo ? 'Video' : 'Custom',
      durationSec: 15,
      imageUrl: isVideo ? SCENE_IMAGES.lofi : url,
      isVideo,
      videoUrl: isVideo ? url : undefined,
      audioTrackTitle: `${cleanName} — Studio Feed`,
      bpm: 100,
      enabledInLoop: true,
      views24h: 0,
      avgRetentionSec: 0,
    };
    setState((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      activeSceneId: newScene.id,
    }));
    notify(`Imported "${cleanName}" into your studio playlist.`);
    return newScene;
  };

  const handleAddGeneratedScene = (dataUrl: string, title: string, subtitle: string): StudioScene => {
    const newScene: StudioScene = {
      id: `scene-gen-${Date.now()}`,
      title: title.slice(0, 36) || 'Generated Backdrop',
      subtitle: subtitle || 'Local Canvas artwork',
      category: 'Generated',
      durationSec: 16,
      imageUrl: dataUrl,
      audioTrackTitle: `${title || 'Generated Backdrop'} — Studio Feed`,
      bpm: 96,
      enabledInLoop: true,
      views24h: 0,
      avgRetentionSec: 0,
    };
    setState((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      activeSceneId: newScene.id,
    }));
    notify(`Added "${newScene.title}" to your scenes.`);
    return newScene;
  };

  const handleUpdateParentalControls = (patch: Partial<ParentalControls>) => {
    setState((prev) => {
      const nextControls: ParentalControls = {
        ...prev.parentalControls,
        ...patch,
      };
      const existingWords = new Set(prev.moderationRules.blockedWords.map((w) => w.toLowerCase()));
      let nextBlockedWords = prev.moderationRules.blockedWords;
      if (nextControls.enabled && nextControls.blockMatureChat) {
        const additions = MATURE_CHAT_WORDS.filter((w) => !existingWords.has(w));
        if (additions.length > 0) {
          nextBlockedWords = [...prev.moderationRules.blockedWords, ...additions];
        }
      }
      return {
        ...prev,
        parentalControls: nextControls,
        moderationRules: {
          ...prev.moderationRules,
          blockLinks:
            nextControls.enabled && nextControls.blockExternalLinks
              ? true
              : prev.moderationRules.blockLinks,
          blockedWords: nextBlockedWords,
        },
        sponsor:
          nextControls.enabled && nextControls.disableDonationsAndAds
            ? { ...prev.sponsor, enabled: false }
            : prev.sponsor,
        adBreakActiveSec:
          nextControls.enabled && nextControls.disableDonationsAndAds ? 0 : prev.adBreakActiveSec,
      };
    });
  };

  const handleMoveScene = (id: string, dir: -1 | 1) => {
    setState((prev) => {
      const idx = prev.scenes.findIndex((s) => s.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.scenes.length) return prev;
      const next = [...prev.scenes];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, scenes: next };
    });
  };

  const handleSimulateMessage = (platform: PlatformId, author: string, text: string) => {
    setState((prev) => {
      const recent = prev.chatMessages
        .filter((m) => m.author.toLowerCase() === author.toLowerCase())
        .slice(0, 5)
        .map((m) => m.text);
      const result = evaluateMessage(text, prev.moderationRules, recent);
      const now = new Date();
      const timestamp = now.toTimeString().slice(0, 8);
      const msg = {
        id: `msg-${Date.now()}`,
        platform,
        author,
        text,
        timestamp,
        action: result.action,
        reason: result.reason,
      };
      notify(
        result.action === 'allowed'
          ? 'Message passed all moderation rules.'
          : `Auto-moderated (${result.action.replace('_', ' ')}): ${result.reason ?? 'Policy rule'}`
      );
      return {
        ...prev,
        chatMessages: [msg, ...prev.chatMessages],
      };
    });
  };

  const handleModerateMessage = (id: string, action: ModerationAction) => {
    setState((prev) => ({
      ...prev,
      chatMessages: prev.chatMessages.map((m) =>
        m.id === id ? { ...m, action, reviewed: true } : m
      ),
    }));
    notify(`Updated message status to ${action.replace('_', ' ')}.`);
  };

  const handleTriggerAdBreak = () => {
    if (state.parentalControls.enabled && state.parentalControls.disableDonationsAndAds) {
      notify('Ad breaks are disabled by parental controls.');
      return;
    }
    setState((prev) => ({ ...prev, adBreakActiveSec: 15 }));
    notify('Running 15-second ad break slate on program monitor.');
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F1F4F8] flex flex-col">
      <TopBar
        activeView={state.activeView}
        onSelectView={(activeView: ViewId) => {
          if (activeView === 'account') setAccountInitialTab('account');
          setState((p) => ({ ...p, activeView }));
        }}
        isLive={state.isLive}
        onToggleLive={handleToggleLive}
        accountLabel={profile ? profile.displayName.split(' ')[0] : undefined}
      />

      <main className="flex-1">
        {state.activeView === 'studio' && (
          <StudioView
            isLive={state.isLive}
            liveElapsedSec={state.liveElapsedSec}
            activeSceneId={state.activeSceneId}
            scenes={state.scenes}
            broadcast={state.broadcast}
            filters={state.filters}
            mixer={state.mixer}
            sponsor={state.sponsor}
            destinations={state.destinations}
            adBreakActiveSec={state.adBreakActiveSec}
            parentalControls={state.parentalControls}
            onSelectScene={(activeSceneId) => setState((p) => ({ ...p, activeSceneId }))}
            onToggleSceneLoop={(id) =>
              setState((p) => ({
                ...p,
                scenes: p.scenes.map((s) =>
                  s.id === id ? { ...s, enabledInLoop: !s.enabledInLoop } : s
                ),
              }))
            }
            onMoveScene={handleMoveScene}
            onAddSceneFromFile={handleAddSceneFromFile}
            onAddGeneratedScene={handleAddGeneratedScene}
            onUpdateBroadcast={(patch: Partial<BroadcastConfig>) =>
              setState((p) => ({ ...p, broadcast: { ...p.broadcast, ...patch } }))
            }
            onUpdateMixer={(patch: Partial<AudioMixerState>) =>
              setState((p) => ({ ...p, mixer: { ...p.mixer, ...patch } }))
            }
            onUpdateSponsor={(patch: Partial<SponsorOverlay>) =>
              setState((p) => ({ ...p, sponsor: { ...p.sponsor, ...patch } }))
            }
            onToggleDestination={(id: PlatformId) =>
              setState((p) => ({
                ...p,
                destinations: p.destinations.map((d) =>
                  d.id === id
                    ? {
                        ...d,
                        enabled: !d.enabled,
                        status: !d.enabled && p.isLive ? 'streaming' : !d.enabled ? 'connected' : 'paused',
                      }
                    : d
                ),
              }))
            }
            onTriggerAdBreak={handleTriggerAdBreak}
            onSkipNextScene={handleSkipNextScene}
            onNavigate={(activeView) => {
              if (activeView === 'editor') setEditorToolTab('media');
              setState((p) => ({ ...p, activeView }));
            }}
            onOpenEditorFilters={() => {
              setEditorToolTab('filters');
              setState((p) => ({ ...p, activeView: 'editor' }));
            }}
            onNotify={notify}
          />
        )}

        {state.activeView === 'editor' && (
          <EditorView
            scenes={state.scenes}
            clips={state.clips}
            filters={state.filters}
            aspectRatio={state.broadcast.aspectRatio}
            initialToolTab={editorToolTab}
            onSetAspectRatio={(aspectRatio) =>
              setState((p) => ({ ...p, broadcast: { ...p.broadcast, aspectRatio } }))
            }
            onUpdateClips={(clips: TimelineClip[]) => setState((p) => ({ ...p, clips }))}
            onUpdateFilters={(patch: Partial<FilterSettings>) =>
              setState((p) => ({ ...p, filters: { ...p.filters, ...patch } }))
            }
            onAddSceneFromFile={handleAddSceneFromFile}
            onAddGeneratedScene={handleAddGeneratedScene}
            onNotify={notify}
          />
        )}

        {state.activeView === 'streams' && (
          <StreamsView
            isLive={state.isLive}
            primarySource={state.primarySource}
            bridgeLinks={state.bridgeLinks}
            destinations={state.destinations}
            schedule={state.schedule}
            scenes={state.scenes}
            parentalControls={state.parentalControls}
            onSetPrimarySource={(primarySource: StreamSourceId) =>
              setState((p) => ({ ...p, primarySource }))
            }
            onAddBridgeLink={(link: Omit<StreamBridgeLink, 'id'>) =>
              setState((p) => ({
                ...p,
                bridgeLinks: [...p.bridgeLinks, { ...link, id: `bridge-${Date.now()}` }],
              }))
            }
            onUpdateBridgeLink={(id: string, patch: Partial<StreamBridgeLink>) =>
              setState((p) => ({
                ...p,
                bridgeLinks: p.bridgeLinks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
              }))
            }
            onDeleteBridgeLink={(id: string) =>
              setState((p) => ({
                ...p,
                bridgeLinks: p.bridgeLinks.filter((b) => b.id !== id),
              }))
            }
            onUpdateDestination={(id: PlatformId, patch: Partial<StreamDestination>) =>
              setState((p) => ({
                ...p,
                destinations: p.destinations.map((d) => (d.id === id ? { ...d, ...patch } : d)),
              }))
            }
            onSyncTitlesAll={(title) =>
              setState((p) => ({
                ...p,
                broadcast: { ...p.broadcast, streamTitle: title },
                destinations: p.destinations.map((d) => ({ ...d, streamTitle: title })),
              }))
            }
            onAddScheduleSlot={(slot: Omit<ScheduleSlot, 'id'>) =>
              setState((p) => ({
                ...p,
                schedule: [...p.schedule, { ...slot, id: `sch-${Date.now()}` }],
              }))
            }
            onToggleScheduleSlot={(id) =>
              setState((p) => ({
                ...p,
                schedule: p.schedule.map((s) =>
                  s.id === id ? { ...s, active: !s.active } : s
                ),
              }))
            }
            onDeleteScheduleSlot={(id) =>
              setState((p) => ({
                ...p,
                schedule: p.schedule.filter((s) => s.id !== id),
              }))
            }
            onNotify={notify}
          />
        )}

        {state.activeView === 'moderation' && (
          <ModerationView
            rules={state.moderationRules}
            messages={state.chatMessages}
            onUpdateRules={(patch: Partial<ModerationRules>) =>
              setState((p) => ({
                ...p,
                moderationRules: { ...p.moderationRules, ...patch },
              }))
            }
            onSimulateMessage={handleSimulateMessage}
            onModerateMessage={handleModerateMessage}
            onNotify={notify}
          />
        )}

        {state.activeView === 'analytics' && (
          <AnalyticsView
            isLive={state.isLive}
            destinations={state.destinations}
            scenes={state.scenes}
            monetization={state.monetization}
            sponsor={state.sponsor}
            transactions={state.transactions}
            adBreakActiveSec={state.adBreakActiveSec}
            adsDisabled={
              state.parentalControls.enabled && state.parentalControls.disableDonationsAndAds
            }
            viewersSnapshot={viewersSnapshot}
            onRefreshViewers={refreshViewers}
            onPushViewerUpdate={pushViewerUpdate}
            onUpdateMonetization={(patch: Partial<MonetizationConfig>) =>
              setState((p) => ({
                ...p,
                monetization: { ...p.monetization, ...patch },
              }))
            }
            onUpdateSponsor={(patch: Partial<SponsorOverlay>) =>
              setState((p) => ({ ...p, sponsor: { ...p.sponsor, ...patch } }))
            }
            onTriggerAdBreak={handleTriggerAdBreak}
            onNotify={notify}
          />
        )}

        {state.activeView === 'account' && (
          <AccountView
            parentalControls={state.parentalControls}
            paymentCards={state.paymentCards}
            liveElapsedSec={state.liveElapsedSec}
            initialSubTab={accountInitialTab}
            onUpdateParentalControls={handleUpdateParentalControls}
            onAddPaymentCard={(card) =>
              setState((p) => {
                const newCard: SavedPaymentCard = {
                  id: `card-${Date.now()}`,
                  brand: card.brand,
                  last4: card.last4.replace(/\D/g, '').slice(-4),
                  expMonth: card.expMonth,
                  expYear: card.expYear,
                  cardholderName: card.cardholderName.slice(0, 80),
                  billingPostal: card.billingPostal.slice(0, 16),
                  isDefault: p.paymentCards.length === 0,
                  addedAt: new Date().toISOString().slice(0, 10),
                };
                return { ...p, paymentCards: [...p.paymentCards, newCard] };
              })
            }
            onRemovePaymentCard={(id) =>
              setState((p) => {
                const remaining = p.paymentCards.filter((c) => c.id !== id);
                if (remaining.length > 0 && !remaining.some((c) => c.isDefault)) {
                  remaining[0] = { ...remaining[0], isDefault: true };
                }
                return { ...p, paymentCards: remaining };
              })
            }
            onSetDefaultPaymentCard={(id) =>
              setState((p) => ({
                ...p,
                paymentCards: p.paymentCards.map((c) => ({
                  ...c,
                  isDefault: c.id === id,
                })),
              }))
            }
            onNotify={notify}
            onContinueToStudio={() => setState((p) => ({ ...p, activeView: 'studio' }))}
          />
        )}

        {state.activeView === 'wiki' && (
          <WikiView
            onNavigate={(view, opts) => {
              if (view === 'account' && opts?.accountTab) {
                setAccountInitialTab(opts.accountTab);
              }
              setState((p) => ({ ...p, activeView: view }));
            }}
            onOpenStoreListings={() => setPlayListingOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="border-t border-[#232934] bg-[#0B0D10] py-4 px-4 sm:px-6 mt-8">
        <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#667085]">
          <span>
            Jamiestra Studio · Developer: <span className="text-[#98A2B3]">Djamila Djibril</span> · Free, no charge
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setState((p) => ({ ...p, activeView: 'wiki' }))}
              className="text-[#98A2B3] hover:text-[#F1F4F8] transition-colors whitespace-nowrap"
            >
              Wiki
            </button>
            <button
              type="button"
              onClick={() => setPlayListingOpen(true)}
              className="text-[#98A2B3] hover:text-[#F1F4F8] transition-colors whitespace-nowrap"
            >
              Store Listings
            </button>
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#98A2B3] hover:text-[#F1F4F8] transition-colors whitespace-nowrap"
            >
              Privacy &amp; Terms
            </a>
            <button
              type="button"
              onClick={() => {
                setAccountInitialTab('settings');
                setState((p) => ({ ...p, activeView: 'account' }));
              }}
              className="text-[#98A2B3] hover:text-[#F1F4F8] transition-colors whitespace-nowrap"
            >
              Settings &amp; Parental Controls
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(STORAGE_KEY);
                setState(INITIAL_STATE);
                notify('Studio workspace reset to default scenes.');
              }}
              className="text-[#98A2B3] hover:text-[#F1F4F8] transition-colors whitespace-nowrap"
            >
              Reset Studio Data
            </button>
          </div>
        </div>
      </footer>

      <PlayStoreListingModal
        open={playListingOpen}
        onClose={() => setPlayListingOpen(false)}
        onNotify={notify}
      />

      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="broadcast-pin-title"
        >
          <form
            onSubmit={handleConfirmBroadcastPin}
            className="w-full max-w-sm rounded-lg border border-[#2C3442] bg-[#111419] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#FCD34D] shrink-0" />
                <h2 id="broadcast-pin-title" className="text-sm font-semibold text-[#F1F4F8]">
                  {state.isLive ? 'Enter PIN to End Stream' : 'Enter PIN to Go Live'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                aria-label="Cancel PIN entry"
                className="p-1 text-[#98A2B3] hover:text-[#F1F4F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#98A2B3]">
              Parental controls require your 4-digit PIN before changing broadcast status.
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={broadcastPinEntry}
              onChange={(e) => setBroadcastPinEntry(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit PIN"
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-sm font-mono tracking-widest text-[#F1F4F8]"
            />
            {broadcastPinError && <p className="text-xs text-[#FCA5A5]">{broadcastPinError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-md text-[#98A2B3] hover:text-[#F1F4F8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#E53935] text-white hover:bg-[#C62828]"
              >
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-md border border-[#323A48] bg-[#171B22] px-4 py-2.5 text-xs font-medium text-[#F1F4F8] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
