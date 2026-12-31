import React, { useEffect, useRef, useState } from 'react';
import { Download, Plus, Shuffle, X } from 'lucide-react';
import { AspectRatio } from '../types';

type ArtStyleId = 'midnight_dusk' | 'sunset_horizon' | 'vinyl_waves' | 'deep_bokeh' | 'warm_analog' | 'broadcast_grid';

interface ImageGeneratorModalProps {
  open: boolean;
  defaultAspectRatio: AspectRatio;
  targetLabel: string;
  onClose: () => void;
  onAddImage: (dataUrl: string, title: string, subtitle: string) => void;
}

const STYLE_PRESETS: {
  id: ArtStyleId;
  label: string;
  bgA: string;
  bgB: string;
  accentA: string;
  accentB: string;
}[] = [
  { id: 'midnight_dusk', label: 'Midnight Dusk', bgA: '#0B1220', bgB: '#1E2A44', accentA: '#E53935', accentB: '#38BDF8' },
  { id: 'sunset_horizon', label: 'Sunset Horizon', bgA: '#1B1126', bgB: '#4A1E35', accentA: '#F97316', accentB: '#FACC15' },
  { id: 'vinyl_waves', label: 'Vinyl Waves', bgA: '#0E1015', bgB: '#1C222D', accentA: '#22C55E', accentB: '#94A3B8' },
  { id: 'deep_bokeh', label: 'Deep Bokeh', bgA: '#0B131E', bgB: '#12263A', accentA: '#F59E0B', accentB: '#EC4899' },
  { id: 'warm_analog', label: 'Warm Analog', bgA: '#1A1410', bgB: '#38281D', accentA: '#D97706', accentB: '#FDE68A' },
  { id: 'broadcast_grid', label: 'Broadcast Grid', bgA: '#0B0D10', bgB: '#181E29', accentA: '#E53935', accentB: '#F1F4F8' },
];

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function renderArtwork(
  canvas: HTMLCanvasElement,
  styleId: ArtStyleId,
  ratio: AspectRatio,
  seed: number,
  headline: string,
  showHeadline: boolean
) {
  const width = ratio === '9:16' ? 720 : ratio === '1:1' ? 880 : 1280;
  const height = ratio === '9:16' ? 1280 : ratio === '1:1' ? 880 : 720;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const preset = STYLE_PRESETS.find((p) => p.id === styleId) ?? STYLE_PRESETS[0];
  const rand = seededRandom(seed);

  // Base gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, preset.bgA);
  grad.addColorStop(1, preset.bgB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft ambient light blooms
  for (let i = 0; i < 4; i++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const r = Math.min(width, height) * (0.28 + rand() * 0.35);
    const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const color = i % 2 === 0 ? preset.accentA : preset.accentB;
    bloom.addColorStop(0, `${color}44`);
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, width, height);
  }

  // Style-specific geometry
  if (styleId === 'vinyl_waves') {
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.42;
    for (let i = 1; i <= 14; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (maxR / 14) * i, 0, Math.PI * 2);
      ctx.strokeStyle = i % 3 === 0 ? `${preset.accentA}55` : 'rgba(255,255,255,0.09)';
      ctx.lineWidth = i === 14 ? 2 : 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = `${preset.accentA}CC`;
    ctx.fill();
  } else if (styleId === 'sunset_horizon') {
    const horizonY = height * 0.62;
    const sunR = Math.min(width, height) * 0.22;
    const sunGrad = ctx.createLinearGradient(0, horizonY - sunR, 0, horizonY + sunR * 0.2);
    sunGrad.addColorStop(0, preset.accentB);
    sunGrad.addColorStop(1, preset.accentA);
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(width / 2, horizonY - sunR * 0.15, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Horizon bands
    ctx.fillStyle = preset.bgA;
    ctx.fillRect(0, horizonY, width, height - horizonY);
    for (let i = 0; i < 10; i++) {
      const y = horizonY + Math.pow(i / 10, 1.8) * (height - horizonY);
      ctx.fillStyle = `${preset.accentA}${i % 2 === 0 ? '40' : '22'}`;
      ctx.fillRect(0, y, width, 2);
    }
  } else if (styleId === 'deep_bokeh' || styleId === 'midnight_dusk') {
    const count = 28;
    for (let i = 0; i < count; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const r = 10 + rand() * (Math.min(width, height) * 0.08);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      const col = i % 3 === 0 ? preset.accentA : i % 3 === 1 ? preset.accentB : '#FFFFFF';
      ctx.fillStyle = `${col}${Math.floor(14 + rand() * 32).toString(16).padStart(2, '0')}`;
      ctx.fill();
    }
    if (styleId === 'midnight_dusk') {
      // Distant skyline silhouettes
      ctx.fillStyle = 'rgba(7, 9, 14, 0.72)';
      let bx = 0;
      while (bx < width) {
        const bw = 28 + rand() * 72;
        const bh = height * (0.14 + rand() * 0.28);
        ctx.fillRect(bx, height - bh, bw - 4, bh);
        bx += bw;
      }
    }
  } else if (styleId === 'broadcast_grid') {
    const step = Math.round(Math.min(width, height) / 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    // Crisp accent diagonal frame
    ctx.strokeStyle = `${preset.accentA}99`;
    ctx.lineWidth = 3;
    ctx.strokeRect(step, step, width - step * 2, height - step * 2);
  } else {
    // Warm analog layered waveforms
    for (let line = 0; line < 7; line++) {
      ctx.beginPath();
      const baseY = height * (0.28 + line * 0.085);
      for (let x = 0; x <= width; x += 12) {
        const y =
          baseY +
          Math.sin(x * 0.008 + seed * 0.1 + line * 0.7) * 28 +
          Math.cos(x * 0.019 + line) * 12;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = line % 2 === 0 ? `${preset.accentA}66` : `${preset.accentB}33`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Subtle vignette
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Subtle film scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < height; y += 4) {
    ctx.fillRect(0, y, width, 1);
  }

  if (showHeadline && headline.trim()) {
    const fontSize = Math.round(Math.min(width, height) * 0.075);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px "Bricolage Grotesque", sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(headline.trim().slice(0, 36), width / 2 + 2, height / 2 + 3);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(headline.trim().slice(0, 36), width / 2, height / 2);
  }
}

export function ImageGeneratorModal({
  open,
  defaultAspectRatio,
  targetLabel,
  onClose,
  onAddImage,
}: ImageGeneratorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [promptTitle, setPromptTitle] = useState('Late Night Broadcast Backdrop');
  const [styleId, setStyleId] = useState<ArtStyleId>('midnight_dusk');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultAspectRatio);
  const [showHeadline, setShowHeadline] = useState(true);
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 99999) + 1);

  useEffect(() => {
    setAspectRatio(defaultAspectRatio);
  }, [defaultAspectRatio, open]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderArtwork(canvasRef.current, styleId, aspectRatio, seed, promptTitle, showHeadline);
  }, [open, styleId, aspectRatio, seed, promptTitle, showHeadline]);

  if (!open) return null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `jamiestra-scene-${styleId}-${seed}.png`;
    a.click();
  };

  const handleAdd = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.88);
    const label = promptTitle.trim() || STYLE_PRESETS.find((p) => p.id === styleId)?.label || 'Generated Scene';
    const presetName = STYLE_PRESETS.find((p) => p.id === styleId)?.label ?? 'Custom';
    onAddImage(dataUrl, label.slice(0, 36), `${presetName} · ${aspectRatio}`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gen-img-title"
    >
      <div className="w-full max-w-3xl rounded-lg border border-[#2C3442] bg-[#111419] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232934] px-5 py-3.5">
          <div>
            <h2 id="gen-img-title" className="text-base font-semibold text-[#F1F4F8]">
              Generate Scene Image
            </h2>
            <p className="text-xs text-[#98A2B3]">
              Creates instant HD backdrop artwork right on your device — free, no API key required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image generator"
            className="p-1.5 rounded text-[#98A2B3] hover:text-[#F1F4F8] hover:bg-[#1D232D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 p-5">
          {/* Preview */}
          <div className="md:col-span-7 flex flex-col items-center justify-center rounded-md border border-[#232934] bg-[#07090C] p-3 min-h-[260px]">
            <canvas
              ref={canvasRef}
              className={
                aspectRatio === '9:16'
                  ? 'max-h-[300px] aspect-[9/16] rounded'
                  : aspectRatio === '1:1'
                    ? 'max-h-[290px] aspect-square rounded'
                    : 'w-full max-h-[290px] aspect-video rounded object-contain'
              }
            />
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-4">
            <div className="space-y-1">
              <label htmlFor="art-title" className="text-xs font-medium text-[#98A2B3]">
                Title / Text Overlay
              </label>
              <input
                id="art-title"
                type="text"
                maxLength={36}
                value={promptTitle}
                onChange={(e) => setPromptTitle(e.target.value)}
                placeholder="Enter scene title..."
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#98A2B3] block">Visual Style</span>
              <div className="grid grid-cols-2 gap-1.5">
                {STYLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStyleId(p.id)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium text-left transition-colors ${
                      styleId === p.id
                        ? 'border-[#E53935] bg-[#E53935]/15 text-[#F1F4F8]'
                        : 'border-[#232934] bg-[#0B0D10] text-[#98A2B3] hover:text-[#F1F4F8]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center rounded-md bg-[#0E1116] p-0.5 border border-[#232934]">
                {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`px-2 py-1 text-[11px] font-mono rounded ${
                      aspectRatio === r ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowHeadline((v) => !v)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded border whitespace-nowrap ${
                  showHeadline
                    ? 'border-[#323A48] bg-[#1D232D] text-[#F1F4F8]'
                    : 'border-[#232934] text-[#98A2B3]'
                }`}
              >
                Text: {showHeadline ? 'Shown' : 'Hidden'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSeed(Math.floor(Math.random() * 99999) + 1)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Generate New Variation
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232934] bg-[#0E1116] px-5 py-3">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
          >
            <Download className="h-3.5 w-3.5" />
            Download PNG
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-md text-[#98A2B3] hover:text-[#F1F4F8]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#E53935] text-white hover:bg-[#C62828]"
            >
              <Plus className="h-3.5 w-3.5" />
              {targetLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
