export type ViewId = 'studio' | 'editor' | 'streams' | 'moderation' | 'analytics' | 'account' | 'wiki';

export type AspectRatio = '16:9' | '9:16' | '1:1';

export type FilterPresetId =
  | 'original'
  | 'cinematic'
  | 'warm_sunset'
  | 'noir_bw'
  | 'vivid_pop'
  | 'moody_teal'
  | 'retro_vhs';

export type TransitionType = 'cut' | 'crossfade' | 'dip_black' | 'zoom' | 'slide';

export type TextStylePreset = 'bold_outline' | 'lower_third' | 'minimal' | 'kinetic';

export type PlatformId = 'youtube' | 'tiktok' | 'spotify' | 'kick';

export interface FilterSettings {
  preset: FilterPresetId;
  brightness: number; // 50..150
  contrast: number; // 50..150
  saturation: number; // 0..200
  vignette: number; // 0..100
  grain: number; // 0..100
}

export interface StudioScene {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  durationSec: number;
  imageUrl: string;
  isVideo?: boolean;
  videoUrl?: string;
  audioTrackTitle: string;
  bpm: number;
  enabledInLoop: boolean;
  views24h: number;
  avgRetentionSec: number;
}

export interface TimelineClip {
  id: string;
  sceneId?: string;
  title: string;
  track: 'video' | 'audio' | 'text' | 'effect';
  startSec: number;
  durationSec: number;
  speed: number;
  color: string;
  imageUrl?: string;
  videoUrl?: string;
  transitionIn: TransitionType;
  filterPreset?: FilterPresetId;
  textContent?: string;
  textPosition?: 'top' | 'center' | 'bottom';
  textStyle?: TextStylePreset;
  volume?: number;
  muted?: boolean;
}

export interface AudioMixerState {
  master: number;
  mic: number;
  music: number;
  sfx: number;
  micMuted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  duckingEnabled: boolean;
}

export interface SponsorOverlay {
  enabled: boolean;
  headline: string;
  subline: string;
  ctaLabel: string;
  position: 'bottom' | 'top';
}

export interface StreamDestination {
  id: PlatformId;
  name: string;
  formatLabel: string;
  enabled: boolean;
  status: 'connected' | 'streaming' | 'paused' | 'attention';
  rtmpUrl: string;
  streamKey: string;
  aspectRatio: AspectRatio;
  bitrateKbps: number;
  resolution: string;
  autoReconnect: boolean;
  streamTitle: string;
  category: string;
  viewers: number;
  uptimePercent: number;
  followers: number;
  revenue30d: number;
}

export interface ScheduleSlot {
  id: string;
  dayRange: string;
  startTime: string;
  endTime: string;
  showTitle: string;
  sceneId: string;
  platforms: PlatformId[];
  active: boolean;
}

export interface ModerationRules {
  blockedWords: string[];
  spamProtection: boolean;
  spamSensitivity: number; // 1..100
  blockCaps: boolean;
  capsThresholdPercent: number; // 50..100
  blockLinks: boolean;
  allowedDomains: string[];
  scamFilter: boolean;
  slowModeSec: number;
  shieldMode: boolean;
  autoAction: 'flag' | 'hide' | 'timeout';
}

export type ModerationAction = 'allowed' | 'flagged' | 'hidden' | 'timed_out' | 'banned';

export interface ChatMessage {
  id: string;
  platform: PlatformId;
  author: string;
  text: string;
  timestamp: string;
  action: ModerationAction;
  reason?: string;
  reviewed?: boolean;
}

export interface MonetizationConfig {
  youtubeSuperChat: boolean;
  youtubeMemberships: boolean;
  youtubeMemberPrice: number;
  tiktokGifts: boolean;
  tiktokSubs: boolean;
  spotifySupport: boolean;
  spotifySponsorReads: boolean;
  adBreakIntervalMin: number;
  autoAdsEnabled: boolean;
  payoutSchedule: 'weekly' | 'biweekly' | 'monthly';
  payoutThresholdUsd: number;
}

export interface LedgerTransaction {
  id: string;
  date: string;
  source: string;
  platform: PlatformId | 'direct';
  description: string;
  grossUsd: number;
  feeUsd: number;
  netUsd: number;
  status: 'Settled' | 'Pending' | 'Processing';
}

export interface BroadcastConfig {
  streamTitle: string;
  resolution: '1080p60' | '720p30' | '4K30';
  bitrateKbps: number;
  aspectRatio: AspectRatio;
  autoLoop24x7: boolean;
  activeTransition: TransitionType;
  showWaveform: boolean;
  showNowPlaying: boolean;
  showChannelBug: boolean;
  webcamEnabled: boolean;
}

export type StreamSourceId = 'studio' | PlatformId;

export interface StreamBridgeLink {
  id: string;
  source: StreamSourceId;
  target: PlatformId;
  enabled: boolean;
  syncVideo: boolean;
  syncAudio: boolean;
  syncMetadata: boolean;
  syncChat: boolean;
  autoCropMode: 'auto_fill' | 'letterbox' | 'audio_only';
}

export interface ParentalControls {
  enabled: boolean;
  pinHash: string | null;
  contentRating: 'G' | 'PG-13' | '18+';
  blockMatureChat: boolean;
  blockExternalLinks: boolean;
  disableDonationsAndAds: boolean;
  requirePinToBroadcast: boolean;
  requirePinForStreamKeys: boolean;
  dailyLimitMinutes: number;
}

export type CardBrand = 'Visa' | 'Mastercard' | 'Amex' | 'Discover' | 'Card';

export interface SavedPaymentCard {
  id: string;
  brand: CardBrand;
  last4: string;
  expMonth: string;
  expYear: string;
  cardholderName: string;
  billingPostal: string;
  isDefault: boolean;
  addedAt: string;
}

export interface AppState {
  activeView: ViewId;
  isLive: boolean;
  liveElapsedSec: number;
  activeSceneId: string;
  primarySource: StreamSourceId;
  bridgeLinks: StreamBridgeLink[];
  broadcast: BroadcastConfig;
  scenes: StudioScene[];
  clips: TimelineClip[];
  filters: FilterSettings;
  mixer: AudioMixerState;
  sponsor: SponsorOverlay;
  destinations: StreamDestination[];
  schedule: ScheduleSlot[];
  moderationRules: ModerationRules;
  chatMessages: ChatMessage[];
  monetization: MonetizationConfig;
  transactions: LedgerTransaction[];
  adBreakActiveSec: number;
  parentalControls: ParentalControls;
  paymentCards: SavedPaymentCard[];
}
