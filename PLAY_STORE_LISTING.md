# Google Play Store Listing — LoopCast Studio

## Store Metadata
- **App Name:** LoopCast Studio
- **Developer Name:** Djamila Djibril
- **Package ID (suggested):** `com.djamiladjibril.loopcaststudio`
- **Price:** Free — No charge ($0.00)
- **In-App Purchases:** None (free app, no subscription required)
- **Category:** Video Players & Editors / Music & Audio
- **Content Rating:** Everyone / Teen (includes built-in Parental Controls with G, PG-13, and 18+ modes)

---

## Short Description (78 / 80 characters)
```
Free 24/7 live streaming studio & video editor by Djamila Djibril. No charge.
```

---

## Full Description
```
LoopCast Studio — Free 24/7 Live Streaming Studio & Video Editor
Developed by Djamila Djibril • Free, no charge

Run a continuous 24/7 broadcast and edit videos from one clean workspace. LoopCast Studio brings together live stream controls, multi-track editing, cross-platform stream links, automated chat moderation, analytics, and parental controls—completely free to download and use with no charge.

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
Price: Free — No charge ($0.00).
```

---

## How to Publish on Google Play Console
AI Studio cannot log into your Google Play Developer account or upload `.aab` bundles directly. Once you publish your live HTTPS URL using AI Studio's **Publish** button, follow these steps:

1. **Create a Google Play Developer Account** at [play.google.com/console](https://play.google.com/console) (one-time $25 registration fee charged by Google).
2. **Package the PWA as an Android App Bundle (`.aab`):**
   - **Easiest option (no command line):** Go to [pwabuilder.com](https://www.pwabuilder.com/), paste your published HTTPS app URL, select **Android**, set Package ID to `com.djamiladjibril.loopcaststudio`, App Name to `LoopCast Studio`, and download the signed `.aab` package.
   - **CLI option (Bubblewrap):**
     ```bash
     npm install -g @bubblewrap/cli
     bubblewrap init --manifest=https://YOUR_PUBLISHED_URL/manifest.webmanifest
     bubblewrap build
     ```
3. **Verify Full-Screen Mode (Optional but Recommended):** Copy your Google Play App Signing SHA-256 fingerprint into `public/.well-known/assetlinks.json` and republish so the app launches full-screen without a browser bar.
4. **Create Your Listing in Google Play Console:**
   - Set **App Name** to `LoopCast Studio` and **Developer Name** to `Djamila Djibril`.
   - Under **App pricing**, select **Free** (no charge).
   - Paste the **Short Description** and **Full Description** above.
   - Upload your 512×512 icon (`public/pwa-512x512.png`), screenshots, and privacy policy URL.
   - Upload the `.aab` file to **Testing / Production**, complete Google's Data Safety & Content Rating forms, and submit for review.
