import {
  AspectRatio,
  FilterPresetId,
  FilterSettings,
  SponsorOverlay,
  TextStylePreset,
} from '../types';
import { FILTER_PRESETS } from '../data/seedData';

export interface RenderFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  timeSec: number;
  isLive: boolean;
  mediaSource: HTMLImageElement | HTMLVideoElement | null;
  filters: FilterSettings;
  activeFilterPresetOverride?: FilterPresetId;
  titleText?: string;
  subtitleText?: string;
  nowPlaying?: string;
  bpm?: number;
  showWaveform?: boolean;
  showNowPlaying?: boolean;
  showChannelBug?: boolean;
  audioEnergy?: number; // 0..1
  overlayText?: {
    content: string;
    position: 'top' | 'center' | 'bottom';
    style: TextStylePreset;
  } | null;
  sponsor?: SponsorOverlay | null;
  adBreakActiveSec?: number;
  transitionAlpha?: number;
}

export function getAspectDimensions(ratio: AspectRatio, maxWidth = 1280): { width: number; height: number } {
  if (ratio === '9:16') {
    const height = Math.min(960, maxWidth);
    return { width: Math.round((height * 9) / 16), height };
  }
  if (ratio === '1:1') {
    const side = Math.min(720, maxWidth);
    return { width: side, height: side };
  }
  return { width: maxWidth, height: Math.round((maxWidth * 9) / 16) };
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  width: number,
  height: number,
  zoom: number,
  panX: number,
  panY: number
) {
  const mediaW = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
  const mediaH = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
  if (!mediaW || !mediaH) return;

  const canvasRatio = width / height;
  const mediaRatio = mediaW / mediaH;

  let drawW = width;
  let drawH = height;

  if (mediaRatio > canvasRatio) {
    drawH = height * zoom;
    drawW = drawH * mediaRatio;
  } else {
    drawW = width * zoom;
    drawH = drawW / mediaRatio;
  }

  const x = (width - drawW) / 2 + panX;
  const y = (height - drawH) / 2 + panY;
  ctx.drawImage(media, x, y, drawW, drawH);
}

export function renderStudioFrame(opts: RenderFrameOptions) {
  const {
    ctx,
    width,
    height,
    timeSec,
    isLive,
    mediaSource,
    filters,
    activeFilterPresetOverride,
    nowPlaying,
    bpm = 96,
    showWaveform = true,
    showNowPlaying = true,
    showChannelBug = true,
    audioEnergy = 0.72,
    overlayText,
    sponsor,
    adBreakActiveSec = 0,
    transitionAlpha = 1,
  } = opts;

  const presetValues = activeFilterPresetOverride ? FILTER_PRESETS[activeFilterPresetOverride] : null;
  const brightness = presetValues ? presetValues.brightness : filters.brightness;
  const contrast = presetValues ? presetValues.contrast : filters.contrast;
  const saturation = presetValues ? presetValues.saturation : filters.saturation;
  const vignette = presetValues ? presetValues.vignette : filters.vignette;
  const grain = presetValues ? presetValues.grain : filters.grain;
  const tint = presetValues?.tint ?? (filters.preset !== 'original' ? FILTER_PRESETS[filters.preset].tint : undefined);

  ctx.save();
  ctx.fillStyle = '#07090c';
  ctx.fillRect(0, 0, width, height);

  // Subtle Ken Burns drift so 24/7 loop scenes feel alive
  const isImage = mediaSource instanceof HTMLImageElement;
  const zoom = isImage ? 1.04 + Math.sin(timeSec * 0.22) * 0.03 : 1.0;
  const panX = isImage ? Math.sin(timeSec * 0.16) * (width * 0.015) : 0;
  const panY = isImage ? Math.cos(timeSec * 0.13) * (height * 0.01) : 0;

  ctx.globalAlpha = Math.max(0.05, Math.min(1, transitionAlpha));
  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;

  if (mediaSource) {
    drawCoverMedia(ctx, mediaSource, width, height, zoom, panX, panY);
  } else {
    // Clean gradient studio fallback
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#141923');
    grad.addColorStop(1, '#0b0e14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.filter = 'none';
  ctx.globalAlpha = 1;

  // Color tint grade
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle measured bottom scrim for readable overlays
  const scrim = ctx.createLinearGradient(0, height * 0.56, 0, height);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(1, 'rgba(7,9,12,0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, height * 0.56, width, height * 0.44);

  // Vignette
  if (vignette > 0) {
    const rad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    rad.addColorStop(0, 'rgba(0,0,0,0)');
    rad.addColorStop(1, `rgba(0,0,0,${(vignette / 100) * 0.72})`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // Light scanline / film grain texture
  if (grain > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(grain / 100) * 0.045})`;
    const step = Math.max(4, Math.round(height / 85));
    const offset = Math.floor((timeSec * 30) % step);
    for (let y = offset; y < height; y += step * 2) {
      ctx.fillRect(0, y, width, 1);
    }
  }

  const pad = Math.round(Math.min(width, height) * 0.045);

  // Top-left Channel Bug (clean broadcast corner label)
  if (showChannelBug) {
    const fontSize = Math.max(12, Math.round(height * 0.024));
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    const label = isLive ? 'LIVE · LOOPCAST' : 'STANDBY · LOOPCAST';
    const textW = ctx.measureText(label).width;
    const boxW = textW + (isLive ? 34 : 22);
    const boxH = fontSize + 14;

    ctx.fillStyle = 'rgba(11, 13, 16, 0.74)';
    roundRect(ctx, pad, pad, boxW, boxH, 6);
    ctx.fill();

    if (isLive) {
      const pulse = 0.65 + Math.sin(timeSec * 4.5) * 0.35;
      ctx.fillStyle = `rgba(229, 57, 53, ${pulse})`;
      ctx.beginPath();
      ctx.arc(pad + 14, pad + boxH / 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#F3F5F8';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pad + (isLive ? 24 : 11), pad + boxH / 2 + 0.5);
  }

  // Sponsor Banner (top)
  if (sponsor?.enabled && sponsor.position === 'top') {
    drawSponsorBanner(ctx, sponsor, width, height, pad);
  }

  // Animated Audio Waveform Equalizer (bottom right)
  if (showWaveform) {
    const barCount = 24;
    const barW = Math.max(3, Math.round(width * 0.0048));
    const gap = Math.max(2, Math.round(barW * 0.7));
    const totalW = barCount * (barW + gap);
    const startX = width - pad - totalW;
    const baseY = height - pad;
    const maxBarH = Math.round(height * 0.085);
    const beatFreq = (bpm / 60) * Math.PI * 2;

    for (let i = 0; i < barCount; i++) {
      const waveA = Math.abs(Math.sin(timeSec * beatFreq * 0.5 + i * 0.42));
      const waveB = Math.abs(Math.cos(timeSec * 2.8 + i * 0.25));
      const level = Math.min(1, Math.max(0.12, (waveA * 0.65 + waveB * 0.35) * audioEnergy));
      const h = Math.round(level * maxBarH);
      ctx.fillStyle = i > barCount - 5 ? 'rgba(229, 57, 53, 0.9)' : 'rgba(241, 244, 248, 0.82)';
      roundRect(ctx, startX + i * (barW + gap), baseY - h, barW, h, 2);
      ctx.fill();
    }
  }

  // Now Playing line (bottom left)
  if (showNowPlaying && nowPlaying && !(sponsor?.enabled && sponsor.position === 'bottom')) {
    const smallSize = Math.max(11, Math.round(height * 0.02));
    const mainSize = Math.max(14, Math.round(height * 0.03));
    ctx.textBaseline = 'alphabetic';
    ctx.font = `500 ${smallSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(241, 244, 248, 0.72)';
    ctx.fillText('NOW PLAYING', pad, height - pad - mainSize - 6);

    ctx.font = `600 ${mainSize}px "Bricolage Grotesque", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(truncateText(ctx, nowPlaying, width * 0.58), pad, height - pad - 2);
  }

  // Sponsor Banner (bottom)
  if (sponsor?.enabled && sponsor.position === 'bottom') {
    drawSponsorBanner(ctx, sponsor, width, height, pad);
  }

  // CapCut Text / Caption Overlay
  if (overlayText && overlayText.content.trim().length > 0) {
    drawTextOverlay(ctx, overlayText.content, overlayText.position, overlayText.style, width, height, pad);
  }

  // Ad Break Slate Overlay
  if (adBreakActiveSec > 0) {
    ctx.fillStyle = 'rgba(11, 13, 16, 0.88)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.max(14, Math.round(height * 0.028))}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('AD BREAK IN PROGRESS', width / 2, height / 2 - Math.round(height * 0.06));
    ctx.font = `700 ${Math.max(26, Math.round(height * 0.08))}px "Bricolage Grotesque", sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`Resuming in ${adBreakActiveSec}s`, width / 2, height / 2 + Math.round(height * 0.02));
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function drawSponsorBanner(
  ctx: CanvasRenderingContext2D,
  sponsor: SponsorOverlay,
  width: number,
  height: number,
  pad: number
) {
  const headlineSize = Math.max(13, Math.round(height * 0.028));
  const subSize = Math.max(11, Math.round(height * 0.021));
  const boxH = headlineSize + subSize + 24;
  const boxW = Math.min(width - pad * 2, Math.max(320, Math.round(width * 0.56)));
  const x = pad;
  const y = sponsor.position === 'top' ? pad + Math.round(height * 0.085) : height - pad - boxH;

  ctx.fillStyle = 'rgba(17, 20, 25, 0.92)';
  roundRect(ctx, x, y, boxW, boxH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textBaseline = 'top';
  ctx.font = `700 ${headlineSize}px "Bricolage Grotesque", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(truncateText(ctx, sponsor.headline, boxW - 140), x + 16, y + 10);

  ctx.font = `400 ${subSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = '#C9D1DC';
  ctx.fillText(truncateText(ctx, sponsor.subline, boxW - 140), x + 16, y + 14 + headlineSize);

  if (sponsor.ctaLabel) {
    ctx.font = `600 ${Math.max(10, subSize - 1)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F59E0B';
    ctx.fillText(sponsor.ctaLabel, x + boxW - 16, y + boxH / 2 - 4);
    ctx.textAlign = 'left';
  }
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  content: string,
  position: 'top' | 'center' | 'bottom',
  style: TextStylePreset,
  width: number,
  height: number,
  pad: number
) {
  const fontSize =
    style === 'bold_outline'
      ? Math.max(18, Math.round(height * 0.056))
      : Math.max(15, Math.round(height * 0.038));

  const y =
    position === 'top'
      ? pad + Math.round(height * 0.14)
      : position === 'center'
        ? Math.round(height * 0.5)
        : Math.round(height * 0.78);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${fontSize}px "Bricolage Grotesque", sans-serif`;

  const displayText = truncateText(ctx, content, width * 0.86);
  const measured = ctx.measureText(displayText).width;

  if (style === 'lower_third' || style === 'kinetic') {
    const bgW = measured + 36;
    const bgH = fontSize + 20;
    ctx.fillStyle = style === 'kinetic' ? 'rgba(229, 57, 53, 0.92)' : 'rgba(11, 13, 16, 0.82)';
    roundRect(ctx, width / 2 - bgW / 2, y - bgH / 2, bgW, bgH, 6);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(displayText, width / 2, y + 1);
  } else if (style === 'bold_outline') {
    ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
    ctx.strokeStyle = 'rgba(0,0,0,0.88)';
    ctx.strokeText(displayText, width / 2, y);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(displayText, width / 2, y);
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(displayText, width / 2, y);
  }

  ctx.restore();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}...`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTimecode(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}
