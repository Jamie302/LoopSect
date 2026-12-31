# Jamiestra Studio Wiki

- **App Name:** Jamiestra Studio (short name: `Jamiestra`)
- **Developer:** Djamila Djibril
- **Price:** Free — No charge ($0.00)
- **Android Package ID:** `com.djamiladjibril.jamiestra`

---

## Table of Contents
1. [Quick Start](#quick-start)
2. [24/7 Live Streaming Studio](#247-live-streaming-studio)
3. [Video Editor, Filters & Local Image Generator](#video-editor-filters--local-image-generator)
4. [Stream Bridge & Scheduling](#stream-bridge--scheduling)
5. [Automated Moderation](#automated-moderation)
6. [Analytics & Live Viewers API](#analytics--live-viewers-api)
7. [Accounts, Payment Card & Parental Controls](#accounts-payment-card--parental-controls)
8. [Android APK, Uptodown & Google Play](#android-apk-uptodown--google-play)
9. [FAQ & Data Storage](#faq--data-storage)

---

## Quick Start
1. Open **Studio** to configure your looping broadcast scenes, background music, and optional sponsor banner.
2. Open **Editor** to trim clips, apply **Video Filters**, link looks to clips, add timed captions, or generate free local scene images.
3. Open **Streams** to connect YouTube Live, TikTok Live, or Spotify Audio, validate RTMP stream keys, and schedule recurring 24/7 shows.
4. Open **Moderation** to set blocked words, scam/link filters, slow mode, or **Shield Mode**.
5. Click **Go Live** in the header (enter your 4-digit Parental Controls PIN if enabled) and monitor viewer counts in **Analytics**.

---

## 24/7 Live Streaming Studio
- Program monitor with auto-looping scene playlists.
- Local camera capture and direct image/video upload.
- Audio mixer with independent master, music, and mic levels plus auto-ducking.
- Sponsor banners and lower-third overlays.
- Live WebM recording (`jamiestra-capture-*.webm`).
- Automatic stop when a Parental Controls daily stream limit is reached.

---

## Video Editor, Filters & Local Image Generator
- **Aspect ratios:** `16:9`, `9:16`, and `1:1`.
- **Timeline controls:** split, trim, duplicate, playback speed, and transitions (`cut`, `crossfade`, `dip_black`, `zoom`, `slide`).
- **Captions:** generate timed captions from script text with preset styles (`bold_outline`, `lower_third`, `minimal`, `kinetic`).
- **Video Filters:** Original, Cinematic, Warm Sunset, Noir B&W, Vivid Pop, Moody Teal, Retro VHS plus brightness, contrast, saturation, vignette, and grain controls.
- **Link Look:** select any clip and click `Link Look to "<clip>"` to bind a filter look to that clip.
- **Local Image Generator:** free HTML5 Canvas generator requiring no API key; saves PNGs as `jamiestra-scene-*.png`.
- **Exports:** timeline JSON (`jamiestra-edit-*.json`) and 5-second WebM previews (`jamiestra-render-*.webm`).

---

## Stream Bridge & Scheduling
- Choose a primary ingest source (`Jamiestra Studio`, `YouTube Live`, `TikTok Live`, `Spotify Audio`, or `Kick Live`).
- Route video, audio, titles, and moderation rules across platforms.
- Test RTMP destination URLs and stream keys before going live.
- Pin-protect stream key viewing/editing via Parental Controls.
- Build recurring 24/7 show schedules with days, start/end times, scenes, and target platforms.

---

## Automated Moderation
- Blocked word list with flag, hide, or timeout auto-actions.
- Spam sensitivity and uppercase threshold limits.
- Link blocking with configurable trusted domain allowlist (`youtube.com`, `spotify.com`).
- Scam filter, slow mode cooldown timers, and one-tap **Shield Mode**.

---

## Analytics & Live Viewers API

| Method & Path | Purpose | Notes |
| --- | --- | --- |
| `GET /api/viewers` | Read total & per-platform counts | Pulls live YouTube count when OAuth is connected |
| `POST /api/viewers` | Push an updated viewer count | Validates platform (`youtube`, `tiktok`, `spotify`, `kick`) & range `0–10,000,000` |
| `GET /api/viewers/stream` | Subscribe to live SSE updates | Emits `viewers` events with 25s keepalive |

Example `POST /api/viewers` (set `VIEWERS_API_KEY` on the server for external clients):

```bash
curl -X POST https://YOUR_APP_URL/api/viewers \
  -H "Content-Type: application/json" \
  -H "X-API-Key: YOUR_VIEWERS_API_KEY" \
  -d '{"platform":"youtube","viewers":1250,"isLive":true}'
```

Export revenue ledger records as CSV (`jamiestra-revenue-ledger-*.csv`) from **Analytics**.

---

## Accounts, Payment Card & Parental Controls
- **Accounts:** sign in with Google, Microsoft, or any email provider via Firebase Authentication.
- **Payment Card:** Jamiestra Studio stays free. The card form runs a Luhn check and saves only non-sensitive display metadata (`brand`, `last4`, expiration month/year, cardholder name, billing postal code). Full card numbers and CVVs are discarded immediately.
- **Parental Controls:** hashed 4-digit PIN lock, content ratings (`G`, `PG-13`, `18+`), chat/link/ad blocking, daily broadcast time limits, and PIN gates for going live and editing stream keys.

---

## Android APK, Uptodown & Google Play

| Platform | Developer Fee | Package Format | App Price |
| --- | --- | --- | --- |
| Web / PWA Install | $0 Free | Home Screen App | Free ($0.00) |
| Uptodown | $0 Free | Signed `.apk` | Free ($0.00) |
| Google Play Console | $25 one-time | Signed `.aab` | Free ($0.00) |

- **PWABuilder:** Publish your live HTTPS URL, paste it into `https://www.pwabuilder.com/`, choose **Android**, set Package ID `com.djamiladjibril.jamiestra`, and download the signed `.apk` (for Uptodown/sideloading) or `.aab` (for Google Play).
- **GitHub Actions:** Push to GitHub and run **Build Android APK** (`.github/workflows/build-apk.yml`, using `twa-manifest.json`) from the **Actions** tab to download `Jamiestra-Studio-APK` and `Jamiestra-Studio-AAB`.
- **Store Graphics & Privacy URL:** Download `/pwa-512x512.png` (512×512 icon) and `/feature-graphic.png` (1024×500 banner) from **Store Listings**, and use `/privacy.html` (mirrored in `PRIVACY_POLICY.md`) as your Privacy Policy URL.

---

## Keystore & Release Checklist
1. Generate a permanent keystore once:
   ```bash
   keytool -genkeypair -v -keystore jamiestra.keystore -alias jamiestra -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Add GitHub repo secrets (`ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) so future updates keep the same signing key.
3. Increment `version_code` and `version_name` for every store update.
4. Verify `/manifest.webmanifest`, `/privacy.html`, `512×512` icon, `1024×500` feature graphic, and developer name (`Djamila Djibril`, Free $0.00).

---

## FAQ & Data Storage
- **Scenes, edits, schedule, moderation, settings, masked card metadata:** stored in browser `localStorage`.
- **Creator account profile:** stored in Firebase Auth & Firestore.
- **Live Viewers API counts:** stored in server memory (resets on server restart).
- **Reset workspace:** click **Reset Studio Data** in the footer to restore default scenes and settings without deleting your Firebase account.
