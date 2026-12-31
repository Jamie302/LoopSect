import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Search,
  X,
} from 'lucide-react';
import { ViewId } from '../types';

interface WikiViewProps {
  onNavigate: (view: ViewId, opts?: { accountTab?: 'account' | 'settings' }) => void;
  onOpenStoreListings: () => void;
  onNotify: (msg: string) => void;
}

interface WikiCodeBlock {
  label: string;
  code: string;
}

interface WikiTable {
  headers: string[];
  rows: string[][];
}

interface WikiSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  codeBlock?: WikiCodeBlock;
  table?: WikiTable;
}

interface WikiArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  action?: {
    label: string;
    view?: ViewId;
    accountTab?: 'account' | 'settings';
    openListings?: boolean;
  };
  sections: WikiSection[];
}

const APP_ORIGIN =
  typeof window !== 'undefined' && window.location.origin
    ? window.location.origin
    : 'https://ais-pre-edjl2c26yx4tmn5eam2oxl-1058974303734.europe-west2.run.app';

const WIKI_ARTICLES: WikiArticle[] = [
  {
    id: 'overview',
    category: 'Getting Started',
    title: 'Welcome to Jamiestra Studio',
    summary:
      'Complete guide to running a 24/7 live streaming studio, editing multi-track videos, moderating chat, tracking viewers, and publishing Android builds—free with no charge.',
    action: { label: 'Open Studio', view: 'studio' },
    sections: [
      {
        heading: 'At a Glance',
        table: {
          headers: ['Detail', 'Value'],
          rows: [
            ['App Name', 'Jamiestra Studio (short name: Jamiestra)'],
            ['Developer', 'Djamila Djibril'],
            ['Price', 'Free — No charge ($0.00)'],
            ['Android Package ID', 'com.djamiladjibril.jamiestra'],
            ['Platforms', 'Web / PWA, Android (.apk for Uptodown, .aab for Google Play)'],
          ],
        },
      },
      {
        heading: 'Quick Start Workflow',
        steps: [
          'Open Studio and choose or add your looping broadcast scenes, background music, and optional sponsor banner.',
          'Open Editor to trim clips, apply Video Filters, link a filter look to any clip, add timed captions, or generate free local scene images.',
          'Open Streams to link YouTube Live, TikTok Live, or Spotify Audio, verify RTMP ingest keys, and schedule recurring 24/7 shows.',
          'Open Moderation to turn on blocked words, scam/link protection, slow mode, or Shield Mode.',
          'Click Go Live in the top bar (enter your 4-digit Parental Controls PIN first if enabled) and track real-time counts in Analytics.',
        ],
      },
      {
        heading: 'Brand Package ID',
        paragraphs: [
          'Use this exact package identifier when wrapping Jamiestra Studio into an Android APK or AAB for Uptodown or Google Play.',
        ],
        codeBlock: {
          label: 'Android Package ID',
          code: 'com.djamiladjibril.jamiestra',
        },
      },
    ],
  },
  {
    id: 'studio',
    category: 'Workspace',
    title: '24/7 Live Streaming Studio',
    summary:
      'Manage your continuous broadcast program monitor, auto-looping scene playlist, audio mixer, camera feed, sponsor banners, and WebM recording.',
    action: { label: 'Open Studio', view: 'studio' },
    sections: [
      {
        heading: 'Program Monitor & Scene Loop',
        bullets: [
          'Toggle any scene into or out of the continuous 24/7 loop playlist.',
          'Switch active scenes instantly from the playlist or drag/reorder upcoming rotation slots.',
          'Connect a local camera feed or upload images/videos directly from your device.',
          'Record a live WebM clip straight to your computer (saved with the jamiestra-capture- prefix).',
        ],
      },
      {
        heading: 'Audio Mixer & Overlays',
        bullets: [
          'Balance master output, music loop, and microphone channels independently.',
          'Use auto-ducking so background audio dips cleanly while speaking.',
          'Configure lower-third titles, sponsor banners, and on-screen broadcast badges.',
          'Jump straight to Video Filters from the Studio shortcuts to style your look before broadcasting.',
        ],
      },
      {
        heading: 'Going Live Safely',
        paragraphs: [
          'If Parental Controls are locked with a 4-digit PIN, pressing Go Live prompts for the PIN before starting the stream. If a daily stream time limit is set, the broadcast stops automatically when the daily limit is reached.',
        ],
      },
    ],
  },
  {
    id: 'editor',
    category: 'Workspace',
    title: 'Video Editor, Filters & Image Generator',
    summary:
      'Multi-track timeline editing with aspect-ratio switching, cinematic color presets, clip-linked looks, captions, and free on-device scene generation.',
    action: { label: 'Open Editor', view: 'editor' },
    sections: [
      {
        heading: 'Timeline & Aspect Ratios',
        bullets: [
          'Switch output framing between 16:9 (YouTube/landscape), 9:16 (TikTok/vertical), and 1:1 (Spotify Canvas/square).',
          'Split, trim, duplicate, adjust playback speed, and assign transitions (cut, crossfade, dip to black, zoom, slide).',
          'Generate timed captions directly from script text and pick from bold outline, lower-third, minimal, or kinetic styles.',
          'Export project JSON backups (jamiestra-edit-*.json) or render 5-second WebM preview clips (jamiestra-render-*.webm).',
        ],
      },
      {
        heading: 'Video Filters & Linking a Look',
        steps: [
          'Open Editor and click the Video Filters tab (or click the filter label directly beneath the preview monitor).',
          'Pick a preset—Original, Cinematic, Warm Sunset, Noir B&W, Vivid Pop, Moody Teal, or Retro VHS—and fine-tune brightness, contrast, saturation, vignette, and grain.',
          'Select any clip on the timeline and click Link Look to "<clip>" in the inspector or filter tab to bind that visual style to that specific clip.',
        ],
      },
      {
        heading: 'Free Local Image Generator',
        paragraphs: [
          'The built-in Generate Image tool runs locally using HTML5 Canvas—it requires no paid API key and costs $0. Choose a backdrop style, customize the title and seed, add it directly to your scenes or timeline, or download it as a PNG.',
        ],
      },
    ],
  },
  {
    id: 'streams',
    category: 'Workspace',
    title: 'Stream Bridge & Scheduling',
    summary:
      'Route video, audio, titles, and chat rules across YouTube Live, TikTok Live, Spotify Audio, and Kick Live with RTMP key validation and recurring show slots.',
    action: { label: 'Open Streams', view: 'streams' },
    sections: [
      {
        heading: 'Cross-Platform Bridge Links',
        bullets: [
          'Select your primary ingest source (Jamiestra Studio, YouTube Live, TikTok Live, Spotify Audio, or Kick Live).',
          'Create directional bridge links to route feeds, audio, titles, and moderation rules between apps.',
          'Test any RTMP destination URL and stream key using the built-in validator before going live.',
          'When Parental Controls PIN protection is active, viewing or editing stream keys requires unlocking with the 4-digit PIN.',
        ],
      },
      {
        heading: 'OAuth Account Linking',
        paragraphs: [
          'YouTube, TikTok, and Spotify OAuth connections run through server-side routes configured with your environment variables. When YouTube OAuth is linked, the Live Viewers API can automatically pull your real concurrent viewer count.',
        ],
      },
      {
        heading: '24/7 Show Schedule',
        paragraphs: [
          'Assign recurring day ranges, start/end times, scenes, and target platforms so your studio rotates through overnight loops, focus sessions, DJ sets, and live Q&A slots automatically.',
        ],
      },
    ],
  },
  {
    id: 'moderation',
    category: 'Safety & API',
    title: 'Automated Moderation',
    summary:
      'Keep live chat clean across connected platforms using blocked words, link allowlists, scam detection, caps/spam filters, slow mode, and Shield Mode.',
    action: { label: 'Open Moderation', view: 'moderation' },
    sections: [
      {
        heading: 'Protection Rules',
        bullets: [
          'Blocked words list: automatically catch and flag, hide, or time out messages containing restricted phrases.',
          'Spam & caps limits: adjust spam sensitivity and maximum uppercase threshold percentage.',
          'Link protection: block unapproved URLs while keeping trusted domains (such as youtube.com and spotify.com) on your allowlist.',
          'Scam filter & slow mode: slow down rapid floods with configurable per-user cooldown timers.',
        ],
      },
      {
        heading: 'One-Tap Shield Mode',
        paragraphs: [
          'Enable Shield Mode during raids or spam spikes to apply strict moderation immediately across chat without losing your custom rule list. Rules also respect your Parental Controls content rating.',
        ],
      },
    ],
  },
  {
    id: 'api',
    category: 'Safety & API',
    title: 'Analytics & Live Viewers API',
    summary:
      'Track concurrent viewers, audience growth, peak hours, revenue ledgers, and sync real-time viewer counts from external tools over HTTP and SSE.',
    action: { label: 'Open Analytics', view: 'analytics' },
    sections: [
      {
        heading: 'API Endpoints',
        table: {
          headers: ['Method & Path', 'Purpose', 'Notes'],
          rows: [
            ['GET /api/viewers', 'Read total & per-platform viewer counts', 'Pulls live YouTube count when OAuth is connected'],
            ['POST /api/viewers', 'Push an updated count for a platform', 'Validates platform & integer range (0–10,000,000)'],
            ['GET /api/viewers/stream', 'Subscribe to live updates (SSE)', 'Emits viewers events; keeps connection alive every 25s'],
          ],
        },
      },
      {
        heading: 'Read Current Viewers',
        codeBlock: {
          label: 'GET /api/viewers',
          code: `curl ${APP_ORIGIN}/api/viewers`,
        },
      },
      {
        heading: 'Push a Viewer Count',
        paragraphs: [
          'Set VIEWERS_API_KEY in your server environment to allow external scripts and cross-origin clients to update counts securely using Authorization: Bearer <key> or X-API-Key. Counts are kept in server memory and reset when the server restarts.',
        ],
        codeBlock: {
          label: 'POST /api/viewers',
          code: `curl -X POST ${APP_ORIGIN}/api/viewers \\\n  -H "Content-Type: application/json" \\\n  -H "X-API-Key: YOUR_VIEWERS_API_KEY" \\\n  -d '{"platform":"youtube","viewers":1250,"isLive":true}'`,
        },
      },
      {
        heading: 'Monetization & CSV Export',
        paragraphs: [
          'Review ad break cadence, sponsorship slots, and payout ledger records inside Analytics, then download your ledger as jamiestra-revenue-ledger-*.csv.',
        ],
      },
    ],
  },
  {
    id: 'account',
    category: 'Safety & API',
    title: 'Accounts, Payment Card & Parental Controls',
    summary:
      'Sign in with Google, Microsoft, or email; manage masked payment card display profiles; and protect the studio with a 4-digit PIN and safety rules.',
    action: { label: 'Open Settings', view: 'account', accountTab: 'settings' },
    sections: [
      {
        heading: 'Creator Accounts',
        bullets: [
          'Register or sign in with Google, Microsoft, or any email provider (Gmail, Outlook, Yahoo, iCloud, Proton, or custom domains).',
          'Customize your creator display name and broadcast channel name in your profile.',
          'Email accounts include verification emails and password reset links.',
        ],
      },
      {
        heading: 'Payment Card in Settings',
        paragraphs: [
          'Jamiestra Studio remains free with no charge. The Payment Card form validates card numbers locally with the Luhn check and saves only non-sensitive display metadata (brand, last 4 digits, expiration month/year, cardholder name, and billing postal code). Full card numbers and CVV codes are discarded immediately and never stored.',
        ],
      },
      {
        heading: 'Parental Controls',
        bullets: [
          'Lock settings, going live, and stream key editing behind a hashed 4-digit PIN.',
          'Choose a content rating mode: G (family-safe), PG-13, or 18+.',
          'Block mature chat words, external links, or ads with one toggle each.',
          'Set a daily stream time limit so active broadcasts stop automatically when reached.',
        ],
      },
    ],
  },
  {
    id: 'android',
    category: 'Distribution',
    title: 'Android APK, Uptodown & Google Play',
    summary:
      'Install Jamiestra Studio as a free PWA, generate a signed Android .apk or .aab, and publish free on Uptodown ($0) or Google Play ($25 one-time).',
    action: { label: 'Open Store Listings', openListings: true },
    sections: [
      {
        heading: 'Store Comparison',
        table: {
          headers: ['Platform', 'Developer Fee', 'Package Format', 'App Price'],
          rows: [
            ['Web / PWA Install', '$0 Free', 'Browser / Home Screen', 'Free ($0.00)'],
            ['Uptodown', '$0 Free', 'Signed .apk', 'Free ($0.00)'],
            ['Google Play Console', '$25 one-time', 'Signed .aab', 'Free ($0.00)'],
          ],
        },
      },
      {
        heading: 'Option 1 — Generate a Signed APK with PWABuilder',
        steps: [
          'Publish your live HTTPS app URL.',
          'Open Store Listings in the footer and click Copy URL (and copy Package ID com.djamiladjibril.jamiestra).',
          'Go to pwabuilder.com, paste your live URL, select Android, and download the package ZIP.',
          'Extract the signed .apk inside the ZIP to install directly on Android or upload to Uptodown (do not upload .aab to Uptodown).',
        ],
      },
      {
        heading: 'Option 2 — Automated GitHub Actions Build',
        paragraphs: [
          'This repository includes twa-manifest.json and .github/workflows/build-apk.yml. Push the repo to GitHub, open the Actions tab, run Build Android APK, and download Jamiestra-Studio-APK (and Jamiestra-Studio-AAB). To keep the same signing key across future app updates, add ANDROID_KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, and KEY_PASSWORD as GitHub repository secrets.',
        ],
      },
      {
        heading: 'Store Assets & Privacy Policy',
        bullets: [
          'App Icon (512×512 PNG): /pwa-512x512.png — downloadable inside Store Listings.',
          'Feature Graphic (1024×500 PNG): /feature-graphic.png — ready for Google Play & Uptodown banners.',
          'Privacy Policy & Terms: /privacy.html — standalone public URL required by Google Play.',
        ],
      },
      {
        heading: 'Note on App Name & Trademark',
        paragraphs: [
          'Web and app searches returned no exact matches for Jamiestra. Before submitting to public app stores, consider running a quick official trademark check in your target region.',
        ],
      },
    ],
  },
  {
    id: 'release-checklist',
    category: 'Distribution',
    title: 'Keystore & Release Checklist',
    summary:
      'Generate and back up one permanent Android signing key so future Jamiestra Studio APK/AAB updates install smoothly over older versions.',
    action: { label: 'Open Store Listings', openListings: true },
    sections: [
      {
        heading: '1. Create a Permanent Signing Keystore',
        paragraphs: [
          'Run this once on any computer with Java installed. Store the generated jamiestra.keystore file and passwords safely offline—losing this key prevents shipping seamless updates to existing Android installs.',
        ],
        codeBlock: {
          label: 'Generate Android Keystore (run once)',
          code: `keytool -genkeypair -v \\\n  -keystore jamiestra.keystore \\\n  -alias jamiestra \\\n  -keyalg RSA -keysize 2048 -validity 10000`,
        },
      },
      {
        heading: '2. Encode Keystore for GitHub Actions Secrets',
        codeBlock: {
          label: 'macOS / Linux base64 encode',
          code: `base64 -i jamiestra.keystore | tr -d '\\n'`,
        },
      },
      {
        heading: '3. GitHub Repository Secrets',
        table: {
          headers: ['Secret Name', 'Value'],
          rows: [
            ['ANDROID_KEYSTORE_BASE64', 'Single-line base64 output of jamiestra.keystore'],
            ['KEYSTORE_PASSWORD', 'Password chosen when generating the keystore'],
            ['KEY_ALIAS', 'jamiestra'],
            ['KEY_PASSWORD', 'Key password (often same as keystore password)'],
          ],
        },
      },
      {
        heading: '4. Pre-Submit Store Checklist',
        steps: [
          'Publish the latest HTTPS build and confirm /manifest.webmanifest and /privacy.html load cleanly.',
          'Increment version_code (integer: 1, 2, 3...) and version_name (e.g. 1.0.1) for every new release.',
          'Download your signed .apk (Uptodown, $0) or .aab (Google Play, $25 one-time).',
          'Upload the 512×512 icon, 1024×500 feature graphic, phone screenshots, and paste your /privacy.html URL.',
          'Confirm Developer Name is Djamila Djibril and App Price is Free ($0.00).',
          'Copy your Google Play App Signing SHA-256 fingerprint into public/.well-known/assetlinks.json for full-screen mode without a browser bar.',
        ],
      },
    ],
  },
  {
    id: 'faq',
    category: 'Help',
    title: 'FAQ & Where Data Is Stored',
    summary:
      'Clear answers about local browser storage, cloud profiles, resetting workspace state, and keeping sensitive keys safe.',
    sections: [
      {
        heading: 'Where is my data stored?',
        table: {
          headers: ['Data Type', 'Storage Location', 'Persists After Refresh?'],
          rows: [
            ['Scenes, edits, schedule, moderation, settings', 'Browser localStorage', 'Yes (per browser/device)'],
            ['Creator account profile', 'Firebase Auth & Firestore', 'Yes (across devices)'],
            ['Payment card display metadata', 'Browser localStorage (masked only)', 'Yes (no full card number or CVV)'],
            ['Live Viewers API counts', 'Server memory', 'No (resets on server restart)'],
          ],
        },
      },
      {
        heading: 'How do I reset my workspace back to defaults?',
        paragraphs: [
          'Click Reset Studio Data in the footer to clear saved local workspace state and reload the default scenes, timeline, and settings. Your Firebase creator account stays intact.',
        ],
      },
      {
        heading: 'Why does the app ask for a PIN when I click Go Live?',
        paragraphs: [
          'Parental Controls are enabled with a 4-digit PIN. Go to Account → Settings & Parental Controls, unlock with your PIN, and adjust or turn off the broadcast gate anytime.',
        ],
      },
      {
        heading: 'Is Jamiestra Studio completely free?',
        paragraphs: [
          'Yes. Developed by Djamila Djibril, Jamiestra Studio is free with no charge and no required subscription. Optional external platform costs (such as Google Play’s $25 one-time developer registration fee) are charged only by those third parties—Uptodown and direct PWA installation are $0.',
        ],
      },
    ],
  },
];

const CATEGORIES = Array.from(new Set(WIKI_ARTICLES.map((a) => a.category)));

export function WikiView({ onNavigate, onOpenStoreListings, onNotify }: WikiViewProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(WIKI_ARTICLES[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WIKI_ARTICLES;
    return WIKI_ARTICLES.filter((article) => {
      if (
        article.title.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q)
      ) {
        return true;
      }
      return article.sections.some((sec) => {
        if (sec.heading.toLowerCase().includes(q)) return true;
        if (sec.paragraphs?.some((p) => p.toLowerCase().includes(q))) return true;
        if (sec.bullets?.some((b) => b.toLowerCase().includes(q))) return true;
        if (sec.steps?.some((s) => s.toLowerCase().includes(q))) return true;
        if (sec.codeBlock?.code.toLowerCase().includes(q)) return true;
        if (
          sec.table?.rows.some((row) =>
            row.some((cell) => cell.toLowerCase().includes(q))
          )
        ) {
          return true;
        }
        return false;
      });
    });
  }, [query]);

  const activeArticle =
    filteredArticles.find((a) => a.id === selectedId) ??
    filteredArticles[0] ??
    WIKI_ARTICLES[0];

  const activeIndex = WIKI_ARTICLES.findIndex((a) => a.id === activeArticle.id);
  const prevArticle = activeIndex > 0 ? WIKI_ARTICLES[activeIndex - 1] : null;
  const nextArticle =
    activeIndex < WIKI_ARTICLES.length - 1 ? WIKI_ARTICLES[activeIndex + 1] : null;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('Copied to clipboard.');
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Select and copy manually.');
    }
  };

  const handleArticleAction = (action: NonNullable<WikiArticle['action']>) => {
    if (action.openListings) {
      onOpenStoreListings();
      return;
    }
    if (action.view) {
      onNavigate(action.view, action.accountTab ? { accountTab: action.accountTab } : undefined);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar: Search & Index */}
        <aside className="lg:col-span-3 lg:sticky lg:top-24 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#98A2B3]">
              <BookOpen className="h-3.5 w-3.5 text-[#E53935]" />
              Knowledge Base
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F1F4F8]">
              Jamiestra Wiki
            </h1>
            <p className="text-xs text-[#98A2B3] leading-relaxed">
              Documentation, setup steps, API reference, and Android build guides.
            </p>
          </div>

          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#667085]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search wiki articles..."
              aria-label="Search wiki articles"
              className="w-full rounded-md border border-[#2C3442] bg-[#111419] pl-9 pr-8 py-2 text-xs text-[#F1F4F8] placeholder:text-[#667085] focus:border-[#E53935] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#F1F4F8]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <nav aria-label="Wiki chapters" className="space-y-5 border-t border-[#232934] pt-4">
            {filteredArticles.length === 0 ? (
              <p className="text-xs text-[#98A2B3]">No articles match &ldquo;{query}&rdquo;.</p>
            ) : (
              CATEGORIES.map((category) => {
                const items = filteredArticles.filter((a) => a.category === category);
                if (items.length === 0) return null;
                return (
                  <div key={category} className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                      {category}
                    </div>
                    <ul className="space-y-0.5 border-l border-[#232934]">
                      {items.map((item) => {
                        const isActive = item.id === activeArticle.id;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(item.id);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className={`relative -ml-px w-full border-l-2 py-1.5 pl-3.5 pr-2 text-left text-xs transition-colors ${
                                isActive
                                  ? 'border-[#E53935] font-semibold text-[#F1F4F8]'
                                  : 'border-transparent text-[#98A2B3] hover:border-[#3A4354] hover:text-[#F1F4F8]'
                              }`}
                            >
                              {item.title}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })
            )}
          </nav>

          <div className="border-t border-[#232934] pt-4 text-[11px] text-[#667085] leading-relaxed">
            Companion file: <span className="font-mono text-[#98A2B3]">WIKI.md</span> in project root.
          </div>
        </aside>

        {/* Main Article Content */}
        <article className="lg:col-span-9 min-w-0">
          {filteredArticles.length === 0 ? (
            <div className="rounded-lg border border-[#232934] bg-[#111419] p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#F1F4F8]">
                No wiki articles found for &ldquo;{query}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#F1F4F8] text-[#0B0D10] hover:bg-white"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-[#232934] bg-[#111419] p-6 sm:p-10 space-y-8">
              <header className="space-y-4 border-b border-[#232934] pb-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#98A2B3]">
                    <span>Wiki</span>
                    <span className="mx-2 text-[#475467]">/</span>
                    <span className="text-[#E4E7EC]">{activeArticle.category}</span>
                  </div>
                  {activeArticle.action && (
                    <button
                      type="button"
                      onClick={() => handleArticleAction(activeArticle.action!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap shrink-0"
                    >
                      {activeArticle.action.label}
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#98A2B3]" />
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-w-3xl">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F4F8]">
                    {activeArticle.title}
                  </h2>
                  <p className="text-sm text-[#98A2B3] leading-relaxed">
                    {activeArticle.summary}
                  </p>
                </div>
              </header>

              <div className="space-y-8 max-w-3xl">
                {activeArticle.sections.map((section, idx) => {
                  const codeKey = `${activeArticle.id}-${idx}`;
                  return (
                    <section key={section.heading} className="space-y-3">
                      <h3 className="text-base font-semibold text-[#F1F4F8]">
                        {section.heading}
                      </h3>

                      {section.paragraphs?.map((p, pIdx) => (
                        <p key={pIdx} className="text-sm text-[#CBD5E1] leading-relaxed">
                          {p}
                        </p>
                      ))}

                      {section.bullets && (
                        <ul className="space-y-2 pl-5 list-disc marker:text-[#E53935] text-sm text-[#CBD5E1] leading-relaxed">
                          {section.bullets.map((b, bIdx) => (
                            <li key={bIdx}>{b}</li>
                          ))}
                        </ul>
                      )}

                      {section.steps && (
                        <ol className="space-y-2.5 text-sm text-[#CBD5E1] leading-relaxed">
                          {section.steps.map((s, sIdx) => (
                            <li key={sIdx} className="flex gap-3">
                              <span className="font-mono text-xs font-semibold text-[#E53935] tabular-nums pt-0.5 shrink-0">
                                {String(sIdx + 1).padStart(2, '0')}
                              </span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ol>
                      )}

                      {section.table && (
                        <div className="overflow-x-auto rounded-md border border-[#232934]">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-[#232934] bg-[#0E1116]">
                                {section.table.headers.map((header) => (
                                  <th
                                    key={header}
                                    className="px-3.5 py-2.5 font-semibold text-[#98A2B3] whitespace-nowrap"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#232934] bg-[#0B0D10]">
                              {section.table.rows.map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`px-3.5 py-2.5 align-top leading-relaxed ${
                                        cIdx === 0
                                          ? 'font-medium text-[#F1F4F8]'
                                          : 'text-[#CBD5E1]'
                                      }`}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {section.codeBlock && (
                        <div className="overflow-hidden rounded-md border border-[#232934] bg-[#0B0D10]">
                          <div className="flex items-center justify-between gap-2 border-b border-[#232934] bg-[#0E1116] px-3.5 py-2">
                            <span className="text-[11px] font-medium text-[#98A2B3]">
                              {section.codeBlock.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(section.codeBlock!.code, codeKey)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2C3442] bg-[#171B22] text-[11px] text-[#F1F4F8] hover:bg-[#232934]"
                            >
                              {copiedKey === codeKey ? (
                                <Check className="h-3 w-3 text-[#86EFAC]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === codeKey ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre className="overflow-x-auto p-3.5 font-mono text-xs text-[#E4E7EC] leading-relaxed">
                            <code>{section.codeBlock.code}</code>
                          </pre>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>

              {/* Prev / Next Navigation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[#232934] pt-6">
                {prevArticle ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(prevArticle.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group flex items-center gap-3 rounded-md border border-[#232934] bg-[#0E1116] px-4 py-3 text-left transition-colors hover:border-[#3A4354]"
                  >
                    <ArrowLeft className="h-4 w-4 text-[#667085] group-hover:text-[#F1F4F8] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#667085]">Previous</div>
                      <div className="text-xs font-semibold text-[#F1F4F8] truncate">
                        {prevArticle.title}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div />
                )}

                {nextArticle && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(nextArticle.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="group flex items-center justify-end gap-3 rounded-md border border-[#232934] bg-[#0E1116] px-4 py-3 text-right transition-colors hover:border-[#3A4354]"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#667085]">Next</div>
                      <div className="text-xs font-semibold text-[#F1F4F8] truncate">
                        {nextArticle.title}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#667085] group-hover:text-[#F1F4F8] shrink-0" />
                  </button>
                )}
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
