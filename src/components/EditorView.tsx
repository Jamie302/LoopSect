import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Film,
  ImagePlus,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  SlidersHorizontal,
  SkipBack,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  AspectRatio,
  FilterPresetId,
  FilterSettings,
  StudioScene,
  TextStylePreset,
  TimelineClip,
  TransitionType,
} from '../types';
import { FILTER_PRESETS } from '../data/seedData';
import { formatTimecode, getAspectDimensions, renderStudioFrame } from '../utils/mediaCanvas';
import { ImageGeneratorModal } from './ImageGeneratorModal';

interface EditorViewProps {
  scenes: StudioScene[];
  clips: TimelineClip[];
  filters: FilterSettings;
  aspectRatio: AspectRatio;
  onSetAspectRatio: (ratio: AspectRatio) => void;
  onUpdateClips: (clips: TimelineClip[]) => void;
  onUpdateFilters: (patch: Partial<FilterSettings>) => void;
  onAddSceneFromFile: (file: File) => StudioScene | void;
  onAddGeneratedScene: (dataUrl: string, title: string, subtitle: string) => StudioScene;
  onNotify: (msg: string) => void;
  initialToolTab?: ToolTab;
}

export type ToolTab = 'media' | 'text' | 'filters' | 'audio';

const TRACK_META: { id: TimelineClip['track']; label: string; accent: string }[] = [
  { id: 'video', label: 'Video', accent: 'bg-[#2563EB]' },
  { id: 'audio', label: 'Audio', accent: 'bg-[#16A34A]' },
  { id: 'text', label: 'Captions', accent: 'bg-[#D97706]' },
  { id: 'effect', label: 'Filters', accent: 'bg-[#7C3AED]' },
];

export function EditorView({
  scenes,
  clips,
  filters,
  aspectRatio,
  onSetAspectRatio,
  onUpdateClips,
  onUpdateFilters,
  onAddSceneFromFile,
  onAddGeneratedScene,
  onNotify,
  initialToolTab = 'media',
}: EditorViewProps) {
  const [toolTab, setToolTab] = useState<ToolTab>(initialToolTab);
  useEffect(() => {
    setToolTab(initialToolTab);
  }, [initialToolTab]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(clips[0]?.id ?? null);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [captionScript, setCaptionScript] = useState(
    'Late night analog session live.\nRecorded straight to tape.\nDrop your track request in chat.'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalDuration = useMemo(() => {
    const maxEnd = clips.reduce((acc, c) => Math.max(acc, c.startSec + c.durationSec), 20);
    return Math.ceil(maxEnd);
  }, [clips]);

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;

  // Active clips at current playhead
  const activeVideoClip = useMemo(
    () =>
      clips.find(
        (c) => c.track === 'video' && playheadSec >= c.startSec && playheadSec < c.startSec + c.durationSec
      ) ?? clips.find((c) => c.track === 'video') ?? null,
    [clips, playheadSec]
  );

  const activeTextClip = useMemo(
    () =>
      clips.find(
        (c) => c.track === 'text' && playheadSec >= c.startSec && playheadSec < c.startSec + c.durationSec
      ) ?? null,
    [clips, playheadSec]
  );

  const activeEffectClip = useMemo(
    () =>
      clips.find(
        (c) => c.track === 'effect' && playheadSec >= c.startSec && playheadSec < c.startSec + c.durationSec
      ) ?? null,
    [clips, playheadSec]
  );

  const activeAudioClip = useMemo(
    () =>
      clips.find(
        (c) => c.track === 'audio' && playheadSec >= c.startSec && playheadSec < c.startSec + c.durationSec
      ) ?? null,
    [clips, playheadSec]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let raf = 0;
    const speed = activeVideoClip?.speed ?? 1;

    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * speed;
      last = now;
      setPlayheadSec((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          if (isExporting) {
            setIsPlaying(false);
            return totalDuration;
          }
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, totalDuration, activeVideoClip?.speed, isExporting]);

  // Canvas preview rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims = getAspectDimensions(aspectRatio, 960);
    canvas.width = dims.width;
    canvas.height = dims.height;

    const imgUrl = activeVideoClip?.imageUrl ?? scenes[0]?.imageUrl;
    let mediaSource: HTMLImageElement | null = null;
    if (imgUrl) {
      let img = imageCacheRef.current.get(imgUrl);
      if (!img) {
        img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = imgUrl;
        imageCacheRef.current.set(imgUrl, img);
        img.onload = () => {
          renderStudioFrame({
            ctx,
            width: dims.width,
            height: dims.height,
            timeSec: playheadSec,
            isLive: false,
            mediaSource: img!,
            filters,
            activeFilterPresetOverride: activeEffectClip?.filterPreset,
            nowPlaying: activeAudioClip?.title ?? 'Edited Sequence',
            showWaveform: Boolean(activeAudioClip && !activeAudioClip.muted),
            showNowPlaying: false,
            showChannelBug: false,
            audioEnergy: activeAudioClip && !activeAudioClip.muted ? (activeAudioClip.volume ?? 80) / 100 : 0.12,
            overlayText: activeTextClip
              ? {
                  content: activeTextClip.textContent ?? activeTextClip.title,
                  position: activeTextClip.textPosition ?? 'bottom',
                  style: activeTextClip.textStyle ?? 'lower_third',
                }
              : null,
          });
        };
      }
      if (img.complete && img.naturalWidth > 0) {
        mediaSource = img;
      }
    }

    // Simple transition alpha on clip entry
    let transitionAlpha = 1;
    if (activeVideoClip && activeVideoClip.transitionIn !== 'cut') {
      const localT = playheadSec - activeVideoClip.startSec;
      if (localT < 0.7) {
        transitionAlpha = Math.max(0.12, localT / 0.7);
      }
    }

    renderStudioFrame({
      ctx,
      width: dims.width,
      height: dims.height,
      timeSec: playheadSec,
      isLive: false,
      mediaSource,
      filters,
      activeFilterPresetOverride: activeEffectClip?.filterPreset,
      nowPlaying: activeAudioClip?.title ?? 'Edited Sequence',
      showWaveform: Boolean(activeAudioClip && !activeAudioClip.muted),
      showNowPlaying: false,
      showChannelBug: false,
      audioEnergy: activeAudioClip && !activeAudioClip.muted ? (activeAudioClip.volume ?? 80) / 100 : 0.12,
      overlayText: activeTextClip
        ? {
            content: activeTextClip.textContent ?? activeTextClip.title,
            position: activeTextClip.textPosition ?? 'bottom',
            style: activeTextClip.textStyle ?? 'lower_third',
          }
        : null,
      transitionAlpha,
    });
  }, [playheadSec, activeVideoClip, activeTextClip, activeEffectClip, activeAudioClip, filters, aspectRatio, scenes]);

  const handleUpdateClip = (id: string, patch: Partial<TimelineClip>) => {
    onUpdateClips(clips.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleSplitAtPlayhead = () => {
    const target =
      (selectedClip &&
        playheadSec > selectedClip.startSec + 0.5 &&
        playheadSec < selectedClip.startSec + selectedClip.durationSec - 0.5 &&
        selectedClip) ||
      clips.find(
        (c) => playheadSec > c.startSec + 0.5 && playheadSec < c.startSec + c.durationSec - 0.5
      );

    if (!target) {
      onNotify('Move the playhead inside a clip to split it.');
      return;
    }

    const firstDur = Number((playheadSec - target.startSec).toFixed(1));
    const secondDur = Number((target.durationSec - firstDur).toFixed(1));
    const secondId = `clip-${Date.now()}`;

    const nextClips = clips.flatMap((c) => {
      if (c.id !== target.id) return [c];
      return [
        { ...c, durationSec: firstDur },
        {
          ...c,
          id: secondId,
          title: `${c.title} (Part 2)`,
          startSec: Number(playheadSec.toFixed(1)),
          durationSec: secondDur,
        },
      ];
    });
    onUpdateClips(nextClips);
    setSelectedClipId(secondId);
    onNotify(`Split "${target.title}" at ${playheadSec.toFixed(1)}s.`);
  };

  const handleDuplicateSelected = () => {
    if (!selectedClip) {
      onNotify('Select a clip on the timeline to duplicate.');
      return;
    }
    const newId = `clip-${Date.now()}`;
    const copy: TimelineClip = {
      ...selectedClip,
      id: newId,
      title: `${selectedClip.title} Copy`,
      startSec: Number((selectedClip.startSec + selectedClip.durationSec).toFixed(1)),
    };
    onUpdateClips([...clips, copy]);
    setSelectedClipId(newId);
    onNotify(`Duplicated "${selectedClip.title}".`);
  };

  const handleDeleteSelected = () => {
    if (!selectedClip) return;
    if (clips.length <= 1) {
      onNotify('Keep at least one clip on the timeline.');
      return;
    }
    const next = clips.filter((c) => c.id !== selectedClip.id);
    onUpdateClips(next);
    setSelectedClipId(next[0]?.id ?? null);
    onNotify(`Removed "${selectedClip.title}".`);
  };

  const handleAddSceneClip = (scene: StudioScene) => {
    const videoClips = clips.filter((c) => c.track === 'video');
    const endSec = videoClips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    const id = `clip-v-${Date.now()}`;
    onUpdateClips([
      ...clips,
      {
        id,
        sceneId: scene.id,
        title: scene.title,
        track: 'video',
        startSec: endSec,
        durationSec: Math.min(12, scene.durationSec),
        speed: 1,
        color: '#2563EB',
        imageUrl: scene.imageUrl,
        transitionIn: 'crossfade',
      },
    ]);
    setSelectedClipId(id);
    onNotify(`Added "${scene.title}" to Video track.`);
  };

  const handleAddTextClip = (style: TextStylePreset) => {
    const id = `clip-t-${Date.now()}`;
    onUpdateClips([
      ...clips,
      {
        id,
        title: style === 'lower_third' ? 'Lower Third' : 'Caption Overlay',
        track: 'text',
        startSec: Number(playheadSec.toFixed(1)),
        durationSec: 6,
        speed: 1,
        color: '#D97706',
        transitionIn: 'crossfade',
        textContent: 'New live caption',
        textPosition: style === 'bold_outline' ? 'center' : 'bottom',
        textStyle: style,
      },
    ]);
    setSelectedClipId(id);
    onNotify('Added text overlay at playhead.');
  };

  const handleGenerateAutoCaptions = () => {
    const lines = captionScript
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      onNotify('Enter at least one line of script to generate captions.');
      return;
    }
    const perLine = Math.max(3, Math.floor(Math.min(totalDuration, lines.length * 5) / lines.length));
    const generated: TimelineClip[] = lines.map((line, i) => ({
      id: `clip-cap-${Date.now()}-${i}`,
      title: `Caption ${i + 1}`,
      track: 'text',
      startSec: i * perLine,
      durationSec: perLine,
      speed: 1,
      color: '#D97706',
      transitionIn: 'crossfade',
      textContent: line,
      textPosition: 'bottom',
      textStyle: 'lower_third',
    }));
    const withoutOldText = clips.filter((c) => c.track !== 'text');
    onUpdateClips([...withoutOldText, ...generated]);
    setSelectedClipId(generated[0].id);
    onNotify(`Generated ${generated.length} timed captions on the timeline.`);
  };

  const handleAddFilterClip = (preset: FilterPresetId) => {
    const id = `clip-e-${Date.now()}`;
    onUpdateClips([
      ...clips,
      {
        id,
        title: `${FILTER_PRESETS[preset].label} Look`,
        track: 'effect',
        startSec: Number(playheadSec.toFixed(1)),
        durationSec: 8,
        speed: 1,
        color: '#7C3AED',
        transitionIn: 'crossfade',
        filterPreset: preset,
      },
    ]);
    onUpdateFilters({ preset });
    setSelectedClipId(id);
    onNotify(`Applied ${FILTER_PRESETS[preset].label} filter clip.`);
  };

  const handleAddAudioClip = (title: string) => {
    const audioClips = clips.filter((c) => c.track === 'audio');
    const endSec = audioClips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    const id = `clip-a-${Date.now()}`;
    onUpdateClips([
      ...clips,
      {
        id,
        title,
        track: 'audio',
        startSec: endSec,
        durationSec: 12,
        speed: 1,
        color: '#16A34A',
        transitionIn: 'crossfade',
        volume: 82,
      },
    ]);
    setSelectedClipId(id);
    onNotify(`Added audio track "${title}".`);
  };

  const handleTimelineScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = timelineRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const sec = (relX / rect.width) * totalDuration;
    setPlayheadSec(Number(sec.toFixed(1)));
  };

  const handleExportProjectJson = () => {
    const payload = JSON.stringify({ aspectRatio, filters, totalDuration, clips }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jamiestra-edit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported timeline project JSON.');
  };

  const handleExportWebm = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      onNotify('WebM export is not supported in this browser.');
      return;
    }
    setIsExporting(true);
    setPlayheadSec(0);
    setIsPlaying(true);

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jamiestra-render-${aspectRatio.replace(':', 'x')}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
      setIsPlaying(false);
      onNotify('Rendered 5-second preview clip as WebM.');
    };
    recorder.start();
    window.setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, 5000);
    onNotify('Rendering 5-second export preview...');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const created = onAddSceneFromFile(file);
    if (created) {
      handleAddSceneClip(created);
    }
    e.target.value = '';
  };

  const pixelsWidthPercent = Math.max(100, zoom * 100);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* Editor Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#232934] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F1F4F8]">
            Video Editor
          </h1>
          <p className="text-xs text-[#98A2B3] font-mono tabular-nums">
            {clips.length} clips · {totalDuration}s sequence · {aspectRatio} canvas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md bg-[#111419] p-1 border border-[#232934]">
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onSetAspectRatio(ratio)}
                className={`px-2.5 py-1 text-xs font-mono rounded whitespace-nowrap ${
                  aspectRatio === ratio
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
            onClick={handleExportProjectJson}
            className="px-3 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap"
          >
            Save Project
          </button>
          <button
            type="button"
            onClick={handleExportWebm}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#E53935] text-white hover:bg-[#C62828] disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {isExporting ? 'Exporting...' : 'Export Video'}
          </button>
        </div>
      </div>

      {/* Upper 3-Column Editing Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Tool Panel */}
        <section className="lg:col-span-3 rounded-lg border border-[#232934] bg-[#111419] flex flex-col overflow-hidden min-h-[380px]">
          <div className="grid grid-cols-4 border-b border-[#232934] bg-[#0E1116]">
            {(
              [
                { id: 'media', label: 'Media', icon: Film },
                { id: 'text', label: 'Text', icon: Type },
                { id: 'filters', label: 'Filters', icon: SlidersHorizontal },
                { id: 'audio', label: 'Audio', icon: Music },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = toolTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setToolTab(t.id)}
                  className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium border-b-2 transition-colors ${
                    active
                      ? 'border-[#E53935] text-[#F1F4F8] bg-[#161B23]'
                      : 'border-transparent text-[#98A2B3] hover:text-[#F1F4F8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 space-y-3 overflow-y-auto max-h-[360px]">
            {toolTab === 'media' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-dashed border-[#3A4354] bg-[#171B22] py-2.5 text-xs font-medium text-[#F1F4F8] hover:bg-[#1F2530] whitespace-nowrap"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import Media
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E53935]/50 bg-[#E53935]/15 py-2.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#E53935]/25 whitespace-nowrap"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Generate Image
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {scenes.map((scene) => (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => handleAddSceneClip(scene)}
                      className="group text-left rounded-md border border-[#232934] bg-[#0B0D10] overflow-hidden hover:border-[#3A4354]"
                    >
                      <div className="aspect-video w-full overflow-hidden bg-[#171B22]">
                        {scene.isVideo ? (
                          <div className="flex h-full w-full items-center justify-center text-[11px] font-mono text-[#98A2B3]">
                            VIDEO
                          </div>
                        ) : (
                          <img
                            src={scene.imageUrl}
                            alt={scene.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        )}
                      </div>
                      <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                        <span className="text-[11px] font-medium text-[#F1F4F8] truncate">
                          {scene.title}
                        </span>
                        <Plus className="h-3 w-3 text-[#98A2B3] shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {toolTab === 'text' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'lower_third', label: 'Lower Third' },
                      { id: 'bold_outline', label: 'Bold Title' },
                      { id: 'kinetic', label: 'Highlight Bar' },
                      { id: 'minimal', label: 'Minimal' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleAddTextClip(st.id)}
                      className="rounded-md border border-[#2C3442] bg-[#171B22] px-2.5 py-2 text-xs font-medium text-[#F1F4F8] hover:bg-[#232934]"
                    >
                      + {st.label}
                    </button>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#232934] space-y-2">
                  <label className="text-xs font-semibold text-[#F1F4F8]" htmlFor="auto-cap-input">
                    Auto-Captions from Script
                  </label>
                  <textarea
                    id="auto-cap-input"
                    rows={4}
                    value={captionScript}
                    onChange={(e) => setCaptionScript(e.target.value)}
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] p-2.5 text-xs text-[#F1F4F8]"
                    placeholder="One caption line per row..."
                  />
                  <button
                    type="button"
                    onClick={handleGenerateAutoCaptions}
                    className="w-full py-2 text-xs font-semibold rounded-md bg-[#232934] text-[#F1F4F8] hover:bg-[#2F3847]"
                  >
                    Generate Timed Captions
                  </button>
                </div>
              </div>
            )}

            {toolTab === 'filters' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(FILTER_PRESETS) as FilterPresetId[]).map((presetKey) => {
                    const p = FILTER_PRESETS[presetKey];
                    const active = filters.preset === presetKey;
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => {
                          onUpdateFilters({
                            preset: presetKey,
                            brightness: p.brightness,
                            contrast: p.contrast,
                            saturation: p.saturation,
                            vignette: p.vignette,
                            grain: p.grain,
                          });
                        }}
                        className={`rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[#E53935] bg-[#E53935]/15 text-[#F1F4F8]'
                            : 'border-[#232934] bg-[#0B0D10] text-[#98A2B3] hover:text-[#F1F4F8]'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleAddFilterClip(filters.preset)}
                    className="w-full py-1.5 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
                  >
                    + Add Look Clip at Playhead
                  </button>
                  {selectedClip?.track === 'video' && (
                    <button
                      type="button"
                      onClick={() => {
                        const preset = filters.preset;
                        const existingIdx = clips.findIndex(
                          (c) =>
                            c.track === 'effect' &&
                            Math.abs(c.startSec - selectedClip.startSec) < 0.25 &&
                            Math.abs(c.durationSec - selectedClip.durationSec) < 0.25
                        );
                        if (existingIdx >= 0) {
                          const updated = clips.map((c, i) =>
                            i === existingIdx
                              ? { ...c, filterPreset: preset, title: `${FILTER_PRESETS[preset].label} Look` }
                              : c
                          );
                          onUpdateClips(updated);
                        } else {
                          onUpdateClips([
                            ...clips,
                            {
                              id: `clip-e-${Date.now()}`,
                              sceneId: selectedClip.id,
                              title: `${FILTER_PRESETS[preset].label} Look`,
                              track: 'effect',
                              startSec: selectedClip.startSec,
                              durationSec: selectedClip.durationSec,
                              speed: 1,
                              color: '#7C3AED',
                              transitionIn: 'cut',
                              filterPreset: preset,
                            },
                          ]);
                        }
                        onNotify(`Linked ${FILTER_PRESETS[preset].label} filter to "${selectedClip.title}".`);
                      }}
                      className="w-full py-1.5 text-xs font-medium rounded-md border border-[#7C3AED]/60 bg-[#7C3AED]/15 text-[#DDD6FE] hover:bg-[#7C3AED]/25"
                    >
                      Link Look to &ldquo;{selectedClip.title}&rdquo;
                    </button>
                  )}
                </div>

                <div className="pt-2 border-t border-[#232934] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#98A2B3]">Adjustments</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateFilters({
                          preset: 'original',
                          brightness: 100,
                          contrast: 100,
                          saturation: 100,
                          vignette: 18,
                          grain: 0,
                        })
                      }
                      className="text-[11px] text-[#98A2B3] hover:text-[#F1F4F8]"
                    >
                      Reset
                    </button>
                  </div>
                  {(
                    [
                      { key: 'brightness', label: 'Brightness', min: 50, max: 150 },
                      { key: 'contrast', label: 'Contrast', min: 50, max: 150 },
                      { key: 'saturation', label: 'Saturation', min: 0, max: 200 },
                      { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                      { key: 'grain', label: 'Film Grain', min: 0, max: 100 },
                    ] as const
                  ).map((sl) => (
                    <div key={sl.key} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#98A2B3]">{sl.label}</span>
                        <span className="font-mono tabular-nums text-[#F1F4F8]">{filters[sl.key]}</span>
                      </div>
                      <input
                        type="range"
                        min={sl.min}
                        max={sl.max}
                        value={filters[sl.key]}
                        onChange={(e) => onUpdateFilters({ [sl.key]: Number(e.target.value) })}
                        className="studio-slider w-full"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {toolTab === 'audio' && (
              <div className="space-y-2.5">
                <p className="text-xs text-[#98A2B3]">
                  Add backing stems or ambient loops to the Audio track.
                </p>
                {[
                  'Midnight Tape Loop No. 4',
                  'Rain on Studio Window (Stem)',
                  'Analog Warmth Drone',
                  'Harbor Skyline Dub (Instrumental)',
                  'Subtle Vinyl Crackle Bed',
                ].map((track) => (
                  <button
                    key={track}
                    type="button"
                    onClick={() => handleAddAudioClip(track)}
                    className="w-full flex items-center justify-between gap-2 rounded-md border border-[#232934] bg-[#0B0D10] px-3 py-2 text-left text-xs text-[#F1F4F8] hover:border-[#3A4354]"
                  >
                    <span className="truncate">{track}</span>
                    <Plus className="h-3.5 w-3.5 text-[#16A34A] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Center Preview Canvas */}
        <section className="lg:col-span-6 flex flex-col justify-center rounded-lg border border-[#232934] bg-[#07090C] p-4 min-h-[380px]">
          <div className="flex flex-1 items-center justify-center">
            <canvas
              ref={canvasRef}
              className={
                aspectRatio === '9:16'
                  ? 'max-h-[330px] aspect-[9/16] rounded border border-[#232934]'
                  : aspectRatio === '1:1'
                    ? 'max-h-[330px] aspect-square rounded border border-[#232934]'
                    : 'w-full max-h-[340px] aspect-video rounded border border-[#232934] object-contain'
              }
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-xs font-mono tabular-nums text-[#98A2B3]">
            <span>{formatTimecode(playheadSec)} / {formatTimecode(totalDuration)}</span>
            <div className="flex items-center gap-1.5 truncate">
              <span className="truncate">{activeVideoClip ? activeVideoClip.title : 'No clip'}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setToolTab('filters')}
                className="text-[#F1F4F8] underline decoration-[#475467] underline-offset-2 hover:decoration-[#E53935] whitespace-nowrap shrink-0"
              >
                Filter: {activeEffectClip?.filterPreset
                  ? FILTER_PRESETS[activeEffectClip.filterPreset].label
                  : FILTER_PRESETS[filters.preset].label}
              </button>
            </div>
          </div>
        </section>

        {/* Right Clip Inspector */}
        <aside className="lg:col-span-3 rounded-lg border border-[#232934] bg-[#111419] p-4 space-y-4 overflow-y-auto max-h-[420px]">
          <div className="flex items-center justify-between border-b border-[#232934] pb-2.5">
            <h2 className="text-sm font-semibold text-[#F1F4F8]">Clip Inspector</h2>
            {selectedClip && (
              <span className="text-[11px] font-mono text-[#98A2B3] capitalize">
                {selectedClip.track}
              </span>
            )}
          </div>

          {!selectedClip ? (
            <p className="text-xs text-[#98A2B3] py-6">
              Select any clip on the timeline below to trim, adjust speed, edit captions, or change transitions.
            </p>
          ) : (
            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs text-[#98A2B3]" htmlFor="clip-title">
                  Clip Label
                </label>
                <input
                  id="clip-title"
                  type="text"
                  value={selectedClip.title}
                  onChange={(e) => handleUpdateClip(selectedClip.id, { title: e.target.value })}
                  className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs text-[#98A2B3]" htmlFor="clip-start">
                    Start (s)
                  </label>
                  <input
                    id="clip-start"
                    type="number"
                    min={0}
                    step={0.5}
                    value={selectedClip.startSec}
                    onChange={(e) =>
                      handleUpdateClip(selectedClip.id, {
                        startSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F1F4F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[#98A2B3]" htmlFor="clip-dur">
                    Duration (s)
                  </label>
                  <input
                    id="clip-dur"
                    type="number"
                    min={1}
                    max={60}
                    step={0.5}
                    value={selectedClip.durationSec}
                    onChange={(e) =>
                      handleUpdateClip(selectedClip.id, {
                        durationSec: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#F1F4F8]"
                  />
                </div>
              </div>

              {selectedClip.track === 'video' && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs text-[#98A2B3]" htmlFor="clip-speed">
                      Playback Speed ({selectedClip.speed}x)
                    </label>
                    <select
                      id="clip-speed"
                      value={selectedClip.speed}
                      onChange={(e) =>
                        handleUpdateClip(selectedClip.id, { speed: Number(e.target.value) })
                      }
                      className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs font-mono text-[#F1F4F8]"
                    >
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((sp) => (
                        <option key={sp} value={sp}>
                          {sp}x
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#98A2B3]" htmlFor="clip-trans">
                      Transition In
                    </label>
                    <select
                      id="clip-trans"
                      value={selectedClip.transitionIn}
                      onChange={(e) =>
                        handleUpdateClip(selectedClip.id, {
                          transitionIn: e.target.value as TransitionType,
                        })
                      }
                      className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
                    >
                      <option value="cut">Hard Cut</option>
                      <option value="crossfade">Crossfade</option>
                      <option value="dip_black">Dip to Black</option>
                      <option value="zoom">Zoom</option>
                      <option value="slide">Slide</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setToolTab('filters')}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] transition-colors"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Open Video Filters
                  </button>
                </>
              )}

              {selectedClip.track === 'text' && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs text-[#98A2B3]" htmlFor="clip-text-val">
                      Caption Text
                    </label>
                    <textarea
                      id="clip-text-val"
                      rows={2}
                      value={selectedClip.textContent ?? ''}
                      onChange={(e) =>
                        handleUpdateClip(selectedClip.id, { textContent: e.target.value })
                      }
                      className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] p-2 text-xs text-[#F1F4F8]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Text position"
                      value={selectedClip.textPosition ?? 'bottom'}
                      onChange={(e) =>
                        handleUpdateClip(selectedClip.id, {
                          textPosition: e.target.value as 'top' | 'center' | 'bottom',
                        })
                      }
                      className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-1.5 text-xs text-[#F1F4F8]"
                    >
                      <option value="top">Top</option>
                      <option value="center">Center</option>
                      <option value="bottom">Bottom</option>
                    </select>
                    <select
                      aria-label="Text style"
                      value={selectedClip.textStyle ?? 'lower_third'}
                      onChange={(e) =>
                        handleUpdateClip(selectedClip.id, {
                          textStyle: e.target.value as TextStylePreset,
                        })
                      }
                      className="rounded-md border border-[#2C3442] bg-[#0B0D10] px-2 py-1.5 text-xs text-[#F1F4F8]"
                    >
                      <option value="lower_third">Lower Third</option>
                      <option value="bold_outline">Bold Outline</option>
                      <option value="kinetic">Highlight Bar</option>
                      <option value="minimal">Minimal</option>
                    </select>
                  </div>
                </>
              )}

              {selectedClip.track === 'audio' && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#98A2B3]">Clip Volume</span>
                    <span className="font-mono tabular-nums text-[#F1F4F8]">
                      {selectedClip.muted ? 'Muted' : `${selectedClip.volume ?? 80}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={selectedClip.volume ?? 80}
                    onChange={(e) =>
                      handleUpdateClip(selectedClip.id, { volume: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateClip(selectedClip.id, { muted: !selectedClip.muted })
                    }
                    className="w-full py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8]"
                  >
                    {selectedClip.muted ? 'Unmute Clip' : 'Mute Clip'}
                  </button>
                </div>
              )}

              {selectedClip.track === 'effect' && (
                <div className="space-y-1">
                  <label className="text-xs text-[#98A2B3]" htmlFor="clip-filter">
                    Filter Preset
                  </label>
                  <select
                    id="clip-filter"
                    value={selectedClip.filterPreset ?? 'cinematic'}
                    onChange={(e) =>
                      handleUpdateClip(selectedClip.id, {
                        filterPreset: e.target.value as FilterPresetId,
                        title: `${FILTER_PRESETS[e.target.value as FilterPresetId].label} Look`,
                      })
                    }
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-[#F1F4F8]"
                  >
                    {(Object.keys(FILTER_PRESETS) as FilterPresetId[]).map((k) => (
                      <option key={k} value={k}>
                        {FILTER_PRESETS[k].label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Multi-Track Interactive Timeline */}
      <section className="rounded-lg border border-[#232934] bg-[#111419] overflow-hidden">
        {/* Timeline Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232934] px-4 py-2.5 bg-[#0E1116]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlayheadSec(0)}
              aria-label="Jump to start"
              className="p-1.5 rounded border border-[#232934] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#F1F4F8] text-[#0B0D10] hover:bg-white whitespace-nowrap"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <span className="ml-2 font-mono text-xs tabular-nums text-[#F1F4F8]">
              {formatTimecode(playheadSec)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSplitAtPlayhead}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap"
            >
              <Scissors className="h-3.5 w-3.5" />
              Split
            </button>
            <button
              type="button"
              onClick={handleDuplicateSelected}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
            <div className="flex items-center gap-2 pl-2 border-l border-[#232934]">
              <span className="text-[11px] text-[#98A2B3]">Zoom</span>
              <input
                type="range"
                min={1}
                max={2}
                step={0.25}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="studio-slider w-20"
              />
            </div>
          </div>
        </div>

        {/* Scrollable Track Lanes */}
        <div className="flex overflow-hidden">
          <div className="w-24 shrink-0 border-r border-[#232934] bg-[#0E1116]">
            <div className="h-7 border-b border-[#232934]" />
            {TRACK_META.map((track) => (
              <div
                key={track.id}
                className="h-12 px-3 flex items-center text-xs font-medium text-[#98A2B3] border-b border-[#232934] last:border-b-0"
              >
                {track.label}
              </div>
            ))}
          </div>

          <div className="flex-1 overflow-x-auto">
            <div
              ref={timelineRef}
              onClick={handleTimelineScrub}
              style={{ width: `${pixelsWidthPercent}%` }}
              className="relative min-w-full select-none"
            >
              {/* Ruler */}
              <div className="relative h-7 border-b border-[#232934] bg-[#0B0D10] flex items-end justify-between px-1 text-[10px] font-mono tabular-nums text-[#667085]">
                {Array.from({ length: 7 }).map((_, i) => {
                  const sec = Math.round((totalDuration / 6) * i);
                  return (
                    <span key={i} className="pb-1">
                      {sec}s
                    </span>
                  );
                })}
              </div>

              {/* Lanes */}
              {TRACK_META.map((track) => {
                const trackClips = clips.filter((c) => c.track === track.id);
                return (
                  <div
                    key={track.id}
                    className="relative h-12 border-b border-[#232934] last:border-b-0 bg-[#111419]"
                  >
                    {trackClips.map((clip) => {
                      const leftPct = (clip.startSec / totalDuration) * 100;
                      const widthPct = Math.max(4, (clip.durationSec / totalDuration) * 100);
                      const isSelected = clip.id === selectedClipId;
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                          }}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            backgroundColor: `${clip.color}26`,
                            borderColor: isSelected ? '#F1F4F8' : `${clip.color}88`,
                          }}
                          className="absolute top-1.5 bottom-1.5 rounded border px-2 text-left overflow-hidden flex items-center transition-colors"
                        >
                          <span className="truncate text-[11px] font-medium text-[#F1F4F8]">
                            {clip.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* Playhead Needle */}
              <div
                style={{ left: `${Math.min(100, (playheadSec / totalDuration) * 100)}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#E53935] z-10"
              >
                <div className="absolute -top-0.5 -left-[4px] h-2.5 w-2.5 rounded-sm bg-[#E53935]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <ImageGeneratorModal
        open={genModalOpen}
        defaultAspectRatio={aspectRatio}
        targetLabel="Add to Timeline"
        onClose={() => setGenModalOpen(false)}
        onAddImage={(dataUrl, title, subtitle) => {
          const created = onAddGeneratedScene(dataUrl, title, subtitle);
          handleAddSceneClip(created);
        }}
      />
    </div>
  );
}
