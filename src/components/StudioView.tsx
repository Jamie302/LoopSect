import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  ImagePlus,
  Megaphone,
  Pause,
  Play,
  Repeat,
  SkipForward,
  Square,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AspectRatio,
  AudioMixerState,
  BroadcastConfig,
  FilterSettings,
  ParentalControls,
  PlatformId,
  SponsorOverlay,
  StreamDestination,
  StudioScene,
  ViewId,
} from '../types';
import { formatTimecode, getAspectDimensions, renderStudioFrame } from '../utils/mediaCanvas';
import { ImageGeneratorModal } from './ImageGeneratorModal';

interface StudioViewProps {
  isLive: boolean;
  liveElapsedSec: number;
  activeSceneId: string;
  scenes: StudioScene[];
  broadcast: BroadcastConfig;
  filters: FilterSettings;
  mixer: AudioMixerState;
  sponsor: SponsorOverlay;
  destinations: StreamDestination[];
  adBreakActiveSec: number;
  parentalControls: ParentalControls;
  onSelectScene: (id: string) => void;
  onToggleSceneLoop: (id: string) => void;
  onMoveScene: (id: string, dir: -1 | 1) => void;
  onAddSceneFromFile: (file: File) => void;
  onAddGeneratedScene: (dataUrl: string, title: string, subtitle: string) => void;
  onUpdateBroadcast: (patch: Partial<BroadcastConfig>) => void;
  onUpdateMixer: (patch: Partial<AudioMixerState>) => void;
  onUpdateSponsor: (patch: Partial<SponsorOverlay>) => void;
  onToggleDestination: (id: PlatformId) => void;
  onTriggerAdBreak: () => void;
  onSkipNextScene: () => void;
  onNavigate: (view: ViewId) => void;
  onOpenEditorFilters: () => void;
  onNotify: (message: string) => void;
}

export function StudioView({
  isLive,
  liveElapsedSec,
  activeSceneId,
  scenes,
  broadcast,
  filters,
  mixer,
  sponsor,
  destinations,
  adBreakActiveSec,
  parentalControls,
  onSelectScene,
  onToggleSceneLoop,
  onMoveScene,
  onAddSceneFromFile,
  onAddGeneratedScene,
  onUpdateBroadcast,
  onUpdateMixer,
  onUpdateSponsor,
  onToggleDestination,
  onTriggerAdBreak,
  onSkipNextScene,
  onNavigate,
  onOpenEditorFilters,
  onNotify,
}: StudioViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const transitionStartRef = useRef<number>(0);

  const [isRecording, setIsRecording] = useState(false);
  const [monitorPaused, setMonitorPaused] = useState(false);
  const [panelTab, setPanelTab] = useState<'playlist' | 'mixer' | 'overlays'>('playlist');
  const [genModalOpen, setGenModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const adsDisabled = parentalControls.enabled && parentalControls.disableDonationsAndAds;

  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];
  const totalViewers = destinations
    .filter((d) => d.enabled)
    .reduce((sum, d) => sum + (isLive ? d.viewers : 0), 0);

  // Trigger smooth crossfade on scene change
  useEffect(() => {
    transitionStartRef.current = performance.now();
  }, [activeSceneId]);

  // Load webcam when enabled
  useEffect(() => {
    let cancelled = false;
    async function setupWebcam() {
      if (!broadcast.webcamEnabled) {
        if (webcamStreamRef.current) {
          webcamStreamRef.current.getTracks().forEach((t) => t.stop());
          webcamStreamRef.current = null;
        }
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        onNotify('Camera access is not available in this browser context.');
        onUpdateBroadcast({ webcamEnabled: false });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        webcamStreamRef.current = stream;
        if (videoElRef.current) {
          videoElRef.current.srcObject = stream;
          await videoElRef.current.play().catch(() => {});
        }
        onNotify('Live camera connected to program monitor.');
      } catch {
        onNotify('Camera permission declined. Showing active scene instead.');
        onUpdateBroadcast({ webcamEnabled: false });
      }
    }
    setupWebcam();
    return () => {
      cancelled = true;
    };
  }, [broadcast.webcamEnabled]);

  // Clean up webcam stream on unmount
  useEffect(() => {
    return () => {
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  // Load scene video source if active scene is a local video
  useEffect(() => {
    const vid = videoElRef.current;
    if (!vid || broadcast.webcamEnabled) return;
    if (activeScene?.isVideo && activeScene.videoUrl) {
      vid.srcObject = null;
      vid.src = activeScene.videoUrl;
      vid.loop = true;
      vid.muted = true;
      vid.play().catch(() => {});
    } else {
      vid.pause();
      vid.removeAttribute('src');
    }
  }, [activeScene?.id, activeScene?.isVideo, activeScene?.videoUrl, broadcast.webcamEnabled]);

  // Render loop on the live program monitor canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims = getAspectDimensions(broadcast.aspectRatio, 1280);
    canvas.width = dims.width;
    canvas.height = dims.height;

    let raf = 0;
    const startMs = performance.now();

    const draw = (now: number) => {
      if (!monitorPaused) {
        let mediaSource: HTMLImageElement | HTMLVideoElement | null = null;

        if (broadcast.webcamEnabled && videoElRef.current && videoElRef.current.readyState >= 2) {
          mediaSource = videoElRef.current;
        } else if (activeScene?.isVideo && videoElRef.current && videoElRef.current.readyState >= 2) {
          mediaSource = videoElRef.current;
        } else if (activeScene?.imageUrl) {
          let img = imageCacheRef.current.get(activeScene.imageUrl);
          if (!img) {
            img = new Image();
            img.crossOrigin = 'anonymous';
            img.src = activeScene.imageUrl;
            imageCacheRef.current.set(activeScene.imageUrl, img);
          }
          if (img.complete && img.naturalWidth > 0) {
            mediaSource = img;
          }
        }

        const transElapsed = (now - transitionStartRef.current) / 550;
        const transitionAlpha =
          broadcast.activeTransition === 'cut' ? 1 : Math.min(1, Math.max(0.2, transElapsed));

        const audioEnergy =
          (mixer.master / 100) * (mixer.musicMuted ? 0.14 : (mixer.music / 100) * 0.92 + 0.08);

        renderStudioFrame({
          ctx,
          width: dims.width,
          height: dims.height,
          timeSec: (now - startMs) / 1000,
          isLive,
          mediaSource,
          filters,
          nowPlaying: activeScene?.audioTrackTitle,
          bpm: activeScene?.bpm ?? 96,
          showWaveform: broadcast.showWaveform,
          showNowPlaying: broadcast.showNowPlaying,
          showChannelBug: broadcast.showChannelBug,
          audioEnergy,
          sponsor: sponsor.enabled ? sponsor : null,
          adBreakActiveSec,
          transitionAlpha,
        });
      }
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [
    activeScene,
    broadcast,
    filters,
    isLive,
    mixer,
    sponsor,
    adBreakActiveSec,
    monitorPaused,
  ]);

  const handleToggleRecording = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      onNotify('Video recording is not supported in this browser.');
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jamiestra-capture-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        onNotify('Broadcast clip saved as WebM.');
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
      onNotify('Recording live canvas output.');
    } catch {
      onNotify('Unable to start recording on this browser.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onAddSceneFromFile(file);
    e.target.value = '';
  };

  const aspectContainerClass =
    broadcast.aspectRatio === '9:16'
      ? 'max-h-[540px] aspect-[9/16] mx-auto'
      : broadcast.aspectRatio === '1:1'
        ? 'max-h-[520px] aspect-square mx-auto'
        : 'w-full aspect-video';

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      {/* Hidden video decoder for webcam & uploaded local videos */}
      <video ref={videoElRef} className="hidden" playsInline muted />
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Quiet metadata header strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#232934] pb-5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#98A2B3] font-mono tabular-nums">
            <span className={isLive ? 'text-[#EF5350] font-semibold' : 'text-[#98A2B3]'}>
              {isLive ? 'Live on Air' : 'Standby'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatTimecode(liveElapsedSec)}</span>
            <span aria-hidden="true">·</span>
            <span>{totalViewers.toLocaleString()} watching</span>
            <span aria-hidden="true">·</span>
            <span>{broadcast.resolution}</span>
            <span aria-hidden="true">·</span>
            <span>{broadcast.bitrateKbps.toLocaleString()} kbps</span>
            {parentalControls.enabled && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#86EFAC]">Rated {parentalControls.contentRating}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#F1F4F8] truncate">
            {broadcast.streamTitle}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center rounded-md bg-[#111419] p-1 border border-[#232934]">
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onUpdateBroadcast({ aspectRatio: ratio })}
                className={`px-2.5 py-1 text-xs font-mono rounded whitespace-nowrap shrink-0 transition-colors ${
                  broadcast.aspectRatio === ratio
                    ? 'bg-[#232934] text-[#F1F4F8]'
                    : 'text-[#98A2B3] hover:text-[#F1F4F8]'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onOpenEditorFilters}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#111419] text-[#F1F4F8] hover:bg-[#1D232D] whitespace-nowrap shrink-0 transition-colors"
          >
            Video Filters
          </button>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap shrink-0 transition-colors"
          >
            Open Video Editor
          </button>
        </div>
      </div>

      {/* Main 2-column Studio Control Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Program Monitor */}
        <section className="lg:col-span-8 space-y-4">
          <div className="rounded-lg border border-[#232934] bg-[#07090C] overflow-hidden flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className={`${aspectContainerClass} block object-contain`}
              aria-label="Live 24/7 broadcast program monitor"
            />
          </div>

          {/* Transport & Live Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMonitorPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#232934] bg-[#111419] text-[#F1F4F8] hover:bg-[#171B22] whitespace-nowrap shrink-0 transition-colors"
              >
                {monitorPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {monitorPaused ? 'Resume Preview' : 'Pause Preview'}
              </button>
              <button
                type="button"
                onClick={onSkipNextScene}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#232934] bg-[#111419] text-[#F1F4F8] hover:bg-[#171B22] whitespace-nowrap shrink-0 transition-colors"
              >
                <SkipForward className="h-3.5 w-3.5" />
                Next Scene
              </button>
              <button
                type="button"
                onClick={() => onUpdateBroadcast({ autoLoop24x7: !broadcast.autoLoop24x7 })}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  broadcast.autoLoop24x7
                    ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                    : 'border-[#232934] bg-[#111419] text-[#98A2B3] hover:text-[#F1F4F8]'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                24/7 Loop {broadcast.autoLoop24x7 ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateBroadcast({ webcamEnabled: !broadcast.webcamEnabled })}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  broadcast.webcamEnabled
                    ? 'border-[#E53935]/60 bg-[#E53935]/15 text-[#FCA5A5]'
                    : 'border-[#232934] bg-[#111419] text-[#F1F4F8] hover:bg-[#171B22]'
                }`}
              >
                {broadcast.webcamEnabled ? (
                  <CameraOff className="h-3.5 w-3.5" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                {broadcast.webcamEnabled ? 'Stop Camera' : 'Use Camera'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onTriggerAdBreak}
                disabled={adBreakActiveSec > 0 || adsDisabled}
                title={adsDisabled ? 'Disabled by parental controls' : undefined}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#232934] bg-[#111419] text-[#F1F4F8] hover:bg-[#171B22] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
              >
                <Megaphone className="h-3.5 w-3.5" />
                {adsDisabled ? 'Ads Blocked' : adBreakActiveSec > 0 ? `Ad (${adBreakActiveSec}s)` : 'Run Ad Break'}
              </button>
              <button
                type="button"
                onClick={handleToggleRecording}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  isRecording
                    ? 'bg-[#E53935] text-white hover:bg-[#C62828]'
                    : 'border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    Stop &amp; Save Clip
                  </>
                ) : (
                  <>
                    <Circle className="h-3.5 w-3.5 text-[#E53935] fill-[#E53935]" />
                    Record Clip
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Linked 24/7 Platform Strip */}
          <div className="pt-4 border-t border-[#232934]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#F1F4F8]">Linked 24/7 Destinations</h2>
              <button
                type="button"
                onClick={() => onNavigate('streams')}
                className="inline-flex items-center gap-1 text-xs text-[#98A2B3] hover:text-[#F1F4F8] whitespace-nowrap shrink-0"
              >
                Configure keys &amp; schedule
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {destinations.map((dest) => {
                const active = isLive && dest.enabled;
                return (
                  <div
                    key={dest.id}
                    className="flex flex-col justify-between rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F1F4F8] truncate">
                          {dest.name}
                        </div>
                        <div className="text-xs text-[#98A2B3] font-mono">
                          {dest.aspectRatio} · {dest.bitrateKbps} kbps
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleDestination(dest.id)}
                        aria-label={`Toggle ${dest.name} stream`}
                        className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                          dest.enabled
                            ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                            : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                        }`}
                      >
                        {dest.enabled ? 'On' : 'Off'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-2 border-t border-[#232934]">
                      <span className={active ? 'text-[#86EFAC]' : 'text-[#98A2B3]'}>
                        {active ? 'Streaming' : dest.enabled ? 'Ready' : 'Paused'}
                      </span>
                      <span className="text-[#F1F4F8]">
                        {active ? `${dest.viewers.toLocaleString()} live` : `${dest.uptimePercent}% SLA`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Studio Control Panel (Playlist, Mixer, Overlays) */}
        <aside className="lg:col-span-4 rounded-lg border border-[#232934] bg-[#111419] overflow-hidden">
          <div className="flex border-b border-[#232934] p-1 bg-[#0E1116] gap-1">
            {(
              [
                { id: 'playlist', label: 'Playlist Loop' },
                { id: 'mixer', label: 'Audio Mixer' },
                { id: 'overlays', label: 'Overlays' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPanelTab(tab.id)}
                className={`flex-1 py-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                  panelTab === tab.id
                    ? 'bg-[#1D232D] text-[#F1F4F8]'
                    : 'text-[#98A2B3] hover:text-[#F1F4F8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {panelTab === 'playlist' && (
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#98A2B3]">
                  {scenes.filter((s) => s.enabledInLoop).length} of {scenes.length} queued
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGenModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E53935]/50 bg-[#E53935]/15 text-[#FCA5A5] hover:bg-[#E53935]/25 whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Generate Image
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#232934]">
                {scenes.map((scene, idx) => {
                  const isActive = scene.id === activeSceneId;
                  return (
                    <div
                      key={scene.id}
                      className={`py-3 flex items-center gap-3 ${isActive ? 'opacity-100' : 'opacity-90 hover:opacity-100'}`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectScene(scene.id)}
                        className={`relative h-14 w-24 shrink-0 overflow-hidden rounded border transition-colors ${
                          isActive ? 'border-[#E53935]' : 'border-[#232934]'
                        } bg-[#171B22]`}
                      >
                        {scene.isVideo ? (
                          <div className="flex h-full w-full items-center justify-center text-[11px] font-mono text-[#F1F4F8]">
                            VIDEO
                          </div>
                        ) : (
                          <img
                            src={scene.imageUrl}
                            alt={scene.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectScene(scene.id)}
                          className="text-left block w-full"
                        >
                          <div className="text-sm font-medium text-[#F1F4F8] truncate">
                            {scene.title}
                          </div>
                          <div className="text-xs text-[#98A2B3] font-mono tabular-nums truncate">
                            {isActive ? 'On Air · ' : ''}
                            {scene.category} · {scene.durationSec}s
                          </div>
                        </button>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleSceneLoop(scene.id)}
                          className={`text-[11px] font-medium px-2 py-0.5 rounded border whitespace-nowrap ${
                            scene.enabledInLoop
                              ? 'border-[#2C3442] text-[#F1F4F8] bg-[#171B22]'
                              : 'border-[#232934] text-[#667085]'
                          }`}
                        >
                          {scene.enabledInLoop ? 'Queued' : 'Skipped'}
                        </button>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onMoveScene(scene.id, -1)}
                            disabled={idx === 0}
                            aria-label="Move scene up"
                            className="p-0.5 text-[#98A2B3] hover:text-[#F1F4F8] disabled:opacity-30"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveScene(scene.id, 1)}
                            disabled={idx === scenes.length - 1}
                            aria-label="Move scene down"
                            className="p-0.5 text-[#98A2B3] hover:text-[#F1F4F8] disabled:opacity-30"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {panelTab === 'mixer' && (
            <div className="p-4 space-y-5">
              {(
                [
                  { key: 'master', label: 'Master Output', value: mixer.master, muted: false },
                  { key: 'music', label: 'Loop Music Track', value: mixer.music, muted: mixer.musicMuted, muteKey: 'musicMuted' },
                  { key: 'mic', label: 'Host Microphone', value: mixer.mic, muted: mixer.micMuted, muteKey: 'micMuted' },
                  { key: 'sfx', label: 'Transitions & SFX', value: mixer.sfx, muted: mixer.sfxMuted, muteKey: 'sfxMuted' },
                ] as const
              ).map((ch) => (
                <div key={ch.key} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#F1F4F8]">{ch.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-[#98A2B3]">{ch.muted ? 'Muted' : `${ch.value}%`}</span>
                      {'muteKey' in ch && (
                        <button
                          type="button"
                          onClick={() => onUpdateMixer({ [ch.muteKey]: !ch.muted })}
                          aria-label={`Toggle mute for ${ch.label}`}
                          className="text-[#98A2B3] hover:text-[#F1F4F8]"
                        >
                          {ch.muted ? <VolumeX className="h-3.5 w-3.5 text-[#E53935]" /> : <Volume2 className="h-3.5 w-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ch.value}
                    onChange={(e) => onUpdateMixer({ [ch.key]: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>
              ))}

              <div className="pt-3 border-t border-[#232934] flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-[#F1F4F8]">Auto-Ducking</div>
                  <div className="text-xs text-[#98A2B3]">Lower music when mic is active</div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateMixer({ duckingEnabled: !mixer.duckingEnabled })}
                  className={`px-3 py-1.5 text-xs font-medium rounded border whitespace-nowrap ${
                    mixer.duckingEnabled
                      ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                      : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                  }`}
                >
                  {mixer.duckingEnabled ? 'Enabled' : 'Off'}
                </button>
              </div>
            </div>
          )}

          {panelTab === 'overlays' && (
            <div className="p-4 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#98A2B3]" htmlFor="stream-title-input">
                  Broadcast Title
                </label>
                <input
                  id="stream-title-input"
                  type="text"
                  value={broadcast.streamTitle}
                  onChange={(e) => onUpdateBroadcast({ streamTitle: e.target.value })}
                  className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#98A2B3]" htmlFor="res-select">
                    Output Quality
                  </label>
                  <select
                    id="res-select"
                    value={broadcast.resolution}
                    onChange={(e) =>
                      onUpdateBroadcast({ resolution: e.target.value as BroadcastConfig['resolution'] })
                    }
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
                  >
                    <option value="1080p60">1080p 60fps</option>
                    <option value="720p30">720p 30fps</option>
                    <option value="4K30">4K 30fps</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#98A2B3]" htmlFor="trans-select">
                    Scene Transition
                  </label>
                  <select
                    id="trans-select"
                    value={broadcast.activeTransition}
                    onChange={(e) =>
                      onUpdateBroadcast({
                        activeTransition: e.target.value as BroadcastConfig['activeTransition'],
                      })
                    }
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-2 text-xs text-[#F1F4F8]"
                  >
                    <option value="crossfade">Crossfade</option>
                    <option value="cut">Hard Cut</option>
                    <option value="slide">Slide</option>
                    <option value="zoom">Zoom</option>
                  </select>
                </div>
              </div>

              <div className="divide-y divide-[#232934] pt-2">
                {(
                  [
                    { key: 'showWaveform', label: 'Audio Spectrum Bars' },
                    { key: 'showNowPlaying', label: 'Now Playing Lower-Third' },
                    { key: 'showChannelBug', label: 'Corner Broadcast Bug' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="flex items-center justify-between py-2.5">
                    <span className="text-xs font-medium text-[#F1F4F8]">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateBroadcast({ [item.key]: !broadcast[item.key] })}
                      className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap ${
                        broadcast[item.key]
                          ? 'border-[#16A34A]/50 bg-[#16A34A]/15 text-[#86EFAC]'
                          : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                      }`}
                    >
                      {broadcast[item.key] ? 'Shown' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#232934] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F1F4F8]">Sponsor Banner</span>
                  <button
                    type="button"
                    disabled={adsDisabled}
                    onClick={() => onUpdateSponsor({ enabled: !sponsor.enabled })}
                    className={`px-2.5 py-1 text-xs font-medium rounded border whitespace-nowrap disabled:opacity-50 ${
                      sponsor.enabled && !adsDisabled
                        ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#FCD34D]'
                        : 'border-[#2C3442] bg-[#171B22] text-[#98A2B3]'
                    }`}
                  >
                    {adsDisabled ? 'Blocked' : sponsor.enabled ? 'Live on Air' : 'Off'}
                  </button>
                </div>
                {adsDisabled && (
                  <p className="text-[11px] text-[#98A2B3]">
                    Sponsor banners are paused by parental controls.
                  </p>
                )}
                <input
                  type="text"
                  value={sponsor.headline}
                  onChange={(e) => onUpdateSponsor({ headline: e.target.value })}
                  placeholder="Sponsor name"
                  className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-1.5 text-xs text-[#F1F4F8]"
                />
                <input
                  type="text"
                  value={sponsor.subline}
                  onChange={(e) => onUpdateSponsor({ subline: e.target.value })}
                  placeholder="Promo message"
                  className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-1.5 text-xs text-[#F1F4F8]"
                />
              </div>
            </div>
          )}
        </aside>
      </div>

      <ImageGeneratorModal
        open={genModalOpen}
        defaultAspectRatio={broadcast.aspectRatio}
        targetLabel="Add to Playlist"
        onClose={() => setGenModalOpen(false)}
        onAddImage={onAddGeneratedScene}
      />
    </div>
  );
}
