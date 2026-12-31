import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';

interface PlayStoreListingModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const DEVELOPER_NAME = 'Djamila Djibril';
const APP_NAME = 'Jamiestra Studio';
const PACKAGE_ID = 'com.djamiladjibril.jamiestra';
const PRICING_LABEL = 'Free — No charge ($0.00)';
const SHORT_DESCRIPTION =
  'Free 24/7 live streaming studio & video editor by Djamila Djibril. No charge.';
const FULL_DESCRIPTION = `Jamiestra Studio — Free 24/7 Live Streaming Studio & Video Editor
Developed by Djamila Djibril • Free, no charge

Run a continuous 24/7 broadcast and edit videos from one clean workspace. Jamiestra Studio brings together live stream controls, multi-track editing, cross-platform stream links, automated chat moderation, analytics, and parental controls—completely free to download and use with no charge.

KEY FEATURES
• 24/7 Live Streaming Studio: Program monitor, auto-looping scene playlists, camera support, live audio mixer with auto-ducking, sponsor banners, and WebM clip recording.
• Multi-Track Video Editor: Split, trim, duplicate, adjust playback speed, add transitions, generate timed captions from scripts, and switch between 16:9, 9:16, and 1:1 formats.
• Video Filters & Local Image Generator: Apply cinematic filter presets and fine-tune brightness, contrast, saturation, vignette, and grain. Generate instant HD scene backdrop images right on your device for free.
• Cross-Platform Stream Bridge: Link and route feeds, audio, titles, and chat rules between YouTube Live, TikTok Live, and Spotify Audio with RTMP key testing and recurring 24/7 show scheduling.
• Automated Moderation: Protect your chat with blocked word filters, scam and link blocking, caps/spam limits, slow mode, and one-tap Shield Mode.
• Analytics & Monetization Tools: Track concurrent viewers, audience growth, peak hours, top loop scenes, ad break cadence, and payout ledger exports.
• Creator Accounts: Sign in or register with Google, Microsoft, or any email service.
• Built-In Parental Controls: Protect your workspace with a 4-digit PIN lock, content ratings (G, PG-13, 18+), chat and link safety filters, ad disabling, daily stream time limits, and PIN gates for going live and editing stream keys.

DEVELOPER & PRICING
Developer: Djamila Djibril
Price: Free — No charge ($0.00).`;

export const PlayStoreListingModal: React.FC<PlayStoreListingModalProps> = ({
  open,
  onClose,
  onNotify,
}) => {
  const [store, setStore] = useState<'uptodown' | 'google_play'>('uptodown');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!open) return null;

  const copyText = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      onNotify(`${field} copied to clipboard.`);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      onNotify(`Select and copy ${field} manually.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-listing-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-lg border border-[#2C3442] bg-[#111419] overflow-hidden shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#232934] px-5 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Jamiestra Studio app icon"
              className="h-11 w-11 rounded-lg border border-[#232934] shrink-0"
            />
            <div>
              <h2 id="play-listing-title" className="text-base font-semibold text-[#F1F4F8]">
                App Store Listings
              </h2>
              <p className="text-xs text-[#98A2B3]">
                Developer: {DEVELOPER_NAME} · {PRICING_LABEL}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close store listing"
            className="p-1.5 rounded text-[#98A2B3] hover:text-[#F1F4F8] hover:bg-[#1D232D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="inline-flex items-center p-1 rounded-md bg-[#0E1116] border border-[#232934]">
            <button
              type="button"
              onClick={() => setStore('uptodown')}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                store === 'uptodown' ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
              }`}
            >
              Uptodown (Free $0 · APK)
            </button>
            <button
              type="button"
              onClick={() => setStore('google_play')}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                store === 'google_play' ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
              }`}
            >
              Google Play ($25 · AAB)
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-md border border-[#232934] bg-[#0B0D10] p-3">
              <div className="text-[#98A2B3]">App Name</div>
              <div className="mt-0.5 font-semibold text-[#F1F4F8]">{APP_NAME}</div>
            </div>
            <div className="rounded-md border border-[#232934] bg-[#0B0D10] p-3">
              <div className="text-[#98A2B3]">Developer Name</div>
              <div className="mt-0.5 font-semibold text-[#F1F4F8]">{DEVELOPER_NAME}</div>
            </div>
            <div className="rounded-md border border-[#232934] bg-[#0B0D10] p-3">
              <div className="text-[#98A2B3]">Price</div>
              <div className="mt-0.5 font-semibold text-[#86EFAC]">{PRICING_LABEL}</div>
            </div>
            <div className="rounded-md border border-[#232934] bg-[#0B0D10] p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[#98A2B3]">Suggested Package ID</div>
                <div className="mt-0.5 font-mono text-[#F1F4F8] truncate">{PACKAGE_ID}</div>
              </div>
              <button
                type="button"
                onClick={() => copyText(PACKAGE_ID, 'Package ID')}
                className="p-1.5 rounded border border-[#2C3442] bg-[#171B22] text-[#98A2B3] hover:text-[#F1F4F8] shrink-0"
                aria-label="Copy Package ID"
              >
                {copiedField === 'Package ID' ? (
                  <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F1F4F8]">
                Short Description ({SHORT_DESCRIPTION.length}/80 chars)
              </span>
              <button
                type="button"
                onClick={() => copyText(SHORT_DESCRIPTION, 'Short Description')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
              >
                {copiedField === 'Short Description' ? (
                  <Check className="h-3 w-3 text-[#86EFAC]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy
              </button>
            </div>
            <div className="rounded-md border border-[#232934] bg-[#0B0D10] px-3 py-2 text-[#E4E7EC]">
              {SHORT_DESCRIPTION}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F1F4F8]">Full Description</span>
              <button
                type="button"
                onClick={() => copyText(FULL_DESCRIPTION, 'Full Description')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
              >
                {copiedField === 'Full Description' ? (
                  <Check className="h-3 w-3 text-[#86EFAC]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans rounded-md border border-[#232934] bg-[#0B0D10] p-3 text-[#E4E7EC] leading-relaxed">
              {FULL_DESCRIPTION}
            </pre>
          </div>

          <div className="space-y-2.5">
            <span className="font-semibold text-[#F1F4F8]">Store Graphics &amp; Privacy URL</span>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4 rounded-md border border-[#232934] bg-[#0B0D10] p-3 flex flex-col items-center justify-between gap-2.5">
                <img
                  src="/pwa-512x512.png"
                  alt="Jamiestra Studio 512x512 icon"
                  className="h-16 w-16 rounded-lg border border-[#232934]"
                />
                <div className="text-center">
                  <div className="font-medium text-[#F1F4F8]">App Icon</div>
                  <div className="text-[11px] text-[#667085] tabular-nums">512×512 PNG</div>
                </div>
                <a
                  href="/pwa-512x512.png"
                  download="jamiestra-icon-512x512.png"
                  className="inline-flex w-full items-center justify-center gap-1.5 px-2.5 py-1.5 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] font-medium"
                >
                  <Download className="h-3 w-3" />
                  Download Icon
                </a>
              </div>

              <div className="sm:col-span-8 rounded-md border border-[#232934] bg-[#0B0D10] p-3 flex flex-col justify-between gap-2.5">
                <img
                  src="/feature-graphic.png"
                  alt="Jamiestra Studio 1024x500 feature banner"
                  className="w-full h-24 object-cover rounded border border-[#232934]"
                />
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-[#F1F4F8]">Feature Graphic</div>
                    <div className="text-[11px] text-[#667085] tabular-nums">1024×500 PNG</div>
                  </div>
                  <a
                    href="/feature-graphic.png"
                    download="jamiestra-feature-1024x500.png"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] font-medium shrink-0"
                  >
                    <Download className="h-3 w-3" />
                    Download Banner
                  </a>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#232934] bg-[#0B0D10] px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[#98A2B3]">Privacy Policy URL</div>
                <div className="font-mono text-[11px] text-[#E4E7EC] truncate">
                  {typeof window !== 'undefined' ? `${window.location.origin}/privacy.html` : '/privacy.html'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
                >
                  Open
                </a>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/privacy.html`
                        : '/privacy.html',
                      'Privacy URL'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
                >
                  {copiedField === 'Privacy URL' ? (
                    <Check className="h-3 w-3 text-[#86EFAC]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#232934] bg-[#0E1116] p-3.5 space-y-2.5 text-[#98A2B3] leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-[#F1F4F8]">
                {store === 'uptodown' ? 'Get Downloadable APK & Publish on Uptodown ($0)' : 'Google Play Publishing Steps'}
              </div>
              <a
                href="https://www.pwabuilder.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] font-medium"
              >
                Open PWABuilder.com
              </a>
            </div>
            <div className="flex items-center justify-between gap-2 rounded border border-[#232934] bg-[#0B0D10] px-2.5 py-1.5">
              <span className="font-mono text-[11px] text-[#E4E7EC] truncate">
                {typeof window !== 'undefined' ? window.location.origin : ''}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    typeof window !== 'undefined' ? window.location.origin : '',
                    'App URL'
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] shrink-0"
              >
                {copiedField === 'App URL' ? (
                  <Check className="h-3 w-3 text-[#86EFAC]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy URL
              </button>
            </div>
            {store === 'uptodown' ? (
              <p>
                1. Publish your live HTTPS URL using the <strong className="text-[#F1F4F8]">Publish</strong> button in AI Studio.
                <br />
                2. Paste that live URL into <strong className="text-[#F1F4F8]">PWABuilder.com</strong>, choose <strong className="text-[#F1F4F8]">Android</strong>, and download the signed <span className="font-mono text-[#F1F4F8]">.apk</span> from the ZIP (or push to GitHub and run the <span className="font-mono text-[#F1F4F8]">Build Android APK</span> Action).
                <br />
                3. Install the <span className="font-mono text-[#F1F4F8]">.apk</span> directly on Android or upload it for free at <strong className="text-[#F1F4F8]">developers.uptodown.com</strong> ($0 fee) with developer <strong className="text-[#F1F4F8]">Djamila Djibril</strong> and license <strong className="text-[#86EFAC]">Free</strong>.
              </p>
            ) : (
              <p>
                1. Publish your live HTTPS URL using the <strong className="text-[#F1F4F8]">Publish</strong> button in AI Studio.
                <br />
                2. Paste that live URL into <strong className="text-[#F1F4F8]">PWABuilder.com</strong> to generate a signed Android App Bundle (<span className="font-mono text-[#F1F4F8]">.aab</span>).
                <br />
                3. Upload the <span className="font-mono text-[#F1F4F8]">.aab</span> in Google Play Console ($25 one-time fee), set pricing to <strong className="text-[#86EFAC]">Free</strong>, set developer name to <strong className="text-[#F1F4F8]">Djamila Djibril</strong>, and paste the descriptions above.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-[#232934] bg-[#0E1116] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[#F1F4F8] text-[#0B0D10] hover:bg-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
