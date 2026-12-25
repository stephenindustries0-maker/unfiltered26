# Unfiltered26 — Full Production Launch Guide

Complete operational playbook for launching **Unfiltered26** (`unfiltered26.vercel.app`) across mobile browsers, laptops/desktops, and the Android APK.

---

## 1. Pre-Launch Account & Legal Checklist

Complete these accounts before deploying to production:

### A. Core Infrastructure Accounts
- **Supabase (PostgreSQL Database)**
  1. Create a new project in the closest region to your target audience (e.g., `eu-west-1` / Ireland or `eu-central-1` / Frankfurt for strong West Africa latency).
  2. Save your **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`), **Anon Key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`), and **Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`).
  3. Never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code or `NEXT_PUBLIC_` / `VITE_` variables.
- **Vercel (Web Hosting & Edge Geo Headers)**
  1. Connect your GitHub repository to Vercel.
  2. Add your production domain (`unfiltered26.vercel.app` or custom domain) so Vercel injects `x-vercel-ip-city` and `x-vercel-ip-country` edge geolocation headers automatically on every request.
- **AI Hint Engine (Swappable OpenAI-Compatible Endpoint)**
  - **Default — Groq Free Tier** (fast, generous free quota for launch):
    1. Create an API key at `https://console.groq.com`.
    2. Set:
       - `AI_BASE_URL=https://api.groq.com/openai/v1`
       - `AI_API_KEY=<your-groq-key>`
       - `AI_MODEL=llama-3.1-8b-instant`
  - **Swap Later to DeepSeek (`deepseek-flash`) — Zero Code Changes**:
    1. Create an API key at `https://platform.deepseek.com`.
    2. Update ONLY these Vercel environment variables and redeploy:
       - `AI_BASE_URL=https://api.deepseek.com`
       - `AI_API_KEY=<your-deepseek-key>`
       - `AI_MODEL=deepseek-flash`

### B. Ad Monetization Accounts (18+ Legal Holder Setup)
Because Google AdMob, AdSense, Adsterra, and Monetag require verified **18+ adult identity & payout details**:
- If you are under 18, register the publisher account strictly under a **consenting 18+ parent, guardian, or older sibling's legal name, government ID (NIN/Passport/Driver's License), and matching bank account**, with a written agreement on payout splits and taxes.
- **Web Display Ads**: Set up **Adsterra** or **Monetag** (fast approval for new viral web apps) for the `320×50` top banner (`/u/[username]`) and `300×250` confirmation box (`/sent`). Keep ad scripts on HTTPS only.
- **Android Rewarded Video Ads**: Set up **Google AdMob** (and optionally **AppLovin MAX** mediation as a fallback). Create one **Rewarded Video** Ad Unit ID for the 3 Mystery Hint Chests and Streak Freeze Repair flow.
- **Mandatory Legal Files**: Ensure `/privacy-policy`, `/terms`, and `/app-ads.txt` are live on the exact root domain before submitting AdMob for review.

---

## 2. Database & Vercel Deployment

### A. Initialize Supabase Database
1. Open your Supabase Dashboard → **SQL Editor** → **New Query**.
2. Paste the entire contents of `supabase/schema.sql` and click **Run**.
3. Verify all 4 tables exist in **Table Editor**:
   - `public.users`
   - `public.messages`
   - `public.blocked_senders`
   - `public.abuse_reports`
4. Verify **RLS (Row Level Security)** is enabled on all 4 tables and direct `anon`/`authenticated` privileges are revoked (all mutations run strictly through server API routes).

### B. Generate Strong Server Secrets
Run locally (never commit the outputs):
```bash
node -e "console.log('IP_HASH_SALT=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('APK_REWARD_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

### C. Configure Environment Variables in Vercel
In Vercel → **Project Settings → Environment Variables** (Production & Preview):

| Variable | Visibility | Example / Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | `https://unfiltered26.vercel.app` |
| `VITE_SITE_URL` | Public | `https://unfiltered26.vercel.app` |
| `NEXT_PUBLIC_APK_URL` | Public | Leave blank until APK is uploaded to GitHub Releases / R2 |
| `VITE_APK_URL` | Public | Same URL as `NEXT_PUBLIC_APK_URL` |
| `NEXT_PUBLIC_AD_TOP_SCRIPT_URL` | Public | HTTPS script URL for `320×50` banner (blank collapses slot) |
| `NEXT_PUBLIC_AD_BOX_SCRIPT_URL` | Public | HTTPS script URL for `300×250` box (blank collapses slot) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | `https://<project-ref>.supabase.co` |
| `SUPABASE_URL` | Server | Same as above |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Only** | Supabase service role key |
| `AI_BASE_URL` | **Server Only** | `https://api.groq.com/openai/v1` |
| `AI_API_KEY` | **Server Only** | Groq (or DeepSeek) API key |
| `AI_MODEL` | **Server Only** | `llama-3.1-8b-instant` (or `deepseek-flash`) |
| `APK_REWARD_SECRET` | **Server Only** | 64-char random hex secret |
| `IP_HASH_SALT` | **Server Only** | 64-char random hex salt |

### D. Verify Compliance Endpoints & OpenGraph Previews
After deployment completes:
1. Open `https://unfiltered26.vercel.app/app-ads.txt` — replace `pub-0000000000000000` in `public/app-ads.txt` with your real AdMob publisher ID and confirm it renders as plain text (`200 OK`).
2. Open `https://unfiltered26.vercel.app/privacy-policy` and `https://unfiltered26.vercel.app/terms` — confirm both load cleanly on mobile and laptop.
3. Open `https://unfiltered26.vercel.app/api/health` — confirm `{ "ok": true, "envReady": true, "aiConfigured": true }`.
4. Test WhatsApp / X link preview: send `https://unfiltered26.vercel.app/u/<test-handle>` to yourself on WhatsApp (and inspect `/api/og/<test-handle>`) to confirm the crisp card renders cleanly.

---

## 3. Expo Android APK Build & Hosting

### A. Install Expo & EAS CLI
```bash
npm install -g eas-cli
eas login
```

### B. Configure `app.json` for Deep Linking & AdMob
Inside your Expo mobile project's `app.json`:
```json
{
  "expo": {
    "name": "Unfiltered26",
    "slug": "unfiltered26",
    "scheme": "unfiltered26",
    "android": {
      "package": "app.unfiltered26.android",
      "versionCode": 1
    },
    "plugins": [
      [
        "react-native-google-mobile-ads",
        {
          "androidAppId": "ca-app-pub-3940256099942544~3347511713"
        }
      ]
    ]
  }
}
```
> The sample `androidAppId` above is Google's **official test App ID**. Never click live ads during development or QA.

### C. Configure `eas.json` for Direct Sideload `.apk` Output
```json
{
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      },
      "env": {
        "EXPO_PUBLIC_SITE_URL": "https://unfiltered26.vercel.app",
        "EXPO_PUBLIC_ADMOB_REWARDED_ID": "ca-app-pub-3940256099942544/5224354917"
      }
    },
    "production": {
      "android": {
        "buildType": "apk"
      },
      "env": {
        "EXPO_PUBLIC_SITE_URL": "https://unfiltered26.vercel.app",
        "EXPO_PUBLIC_ADMOB_REWARDED_ID": "<YOUR_LIVE_ADMOB_REWARDED_UNIT_ID>"
      }
    }
  }
}
```

### D. Test Build → Live Signed APK Build
1. **Internal Test APK** (with Google Test Ad Unit ID):
   ```bash
   eas build -p android --profile preview
   ```
   Install on a physical Android phone and verify `EARNED_REWARD` triggers `/api/unlock-hint` sequentially (Chest 1 → Chest 2 → Chest 3).
2. **Swap to Live AdMob IDs** in `app.json` (`androidAppId`) and `eas.json` (`EXPO_PUBLIC_ADMOB_REWARDED_ID`).
3. **Production Signed APK**:
   ```bash
   eas build -p android --profile production
   ```
   Keep bundle lightweight (target `< 15 MB` by enabling ProGuard/R8 shrinking and excluding unused fonts/assets).

### E. Host the `.apk` Free & Connect Vercel
- **Option 1 — GitHub Releases (Free, unlimited bandwidth)**:
  1. Create a public release `v1.0.0` in your repo.
  2. Upload `Unfiltered26-v1.0.0.apk`.
  3. Copy the direct asset download URL (`https://github.com/<org>/<repo>/releases/download/v1.0.0/Unfiltered26-v1.0.0.apk`).
- **Option 2 — Cloudflare R2 (Free egress)**:
  1. Create an R2 bucket with public custom domain or `r2.dev` URL.
  2. Upload `Unfiltered26-v1.0.0.apk` with `Content-Type: application/vnd.android.package-archive`.
- Set `NEXT_PUBLIC_APK_URL` and `VITE_APK_URL` in Vercel to that direct `.apk` URL and redeploy. The `/download` page will automatically switch from **"APK Building — Available Shortly"** to the live download button and scannable desktop QR code.

---

## 4. Mobile & Laptop QA + Security Test Matrix (12-Point Checklist)

Run every check before announcing publicly:

| # | Check | Pass Criteria |
| --- | --- | --- |
| 1 | **Small Android Width (320px–360px)** | Zero horizontal overflow (`scrollWidth <= clientWidth`), all buttons >= 44px height, readable text. |
| 2 | **Mobile Keyboard Safety (`min-h-dvh`)** | On `/u/[username]` with virtual keyboard open, textarea and `SEND UNFILTERED` stay reachable and unclipped. |
| 3 | **Laptop Split Hero (1024px–1440px)** | `/` shows balanced 2-column hero (claim form left, interactive Story Card & chest preview right). |
| 4 | **Dashboard 2-Column Workspace** | `/dashboard` displays Prompt Studio left and sticky live 9:16 canvas Story Card + QR card right. |
| 5 | **Inbox 2-Column Grid** | `/inbox` renders clean 2-column card grid on tablet/desktop and single column on narrow phones. |
| 6 | **Ad Blocker Collapse** | When ad scripts are blocked or unset, `#ad-top-banner` and `#ad-sent-box` collapse completely with zero blank ugly boxes. |
| 7 | **QR / Deep-Link APK Transfer** | Desktop QR encodes `unfiltered26://claim?u=...&t=...`; mobile deep link opens app & syncs handle. |
| 8 | **Rate Limiting** | Sending 6 messages within 60s from the same device returns `429 Too Many Requests` on the 6th. |
| 9 | **Safety & Self-Harm Filter** | Abusive phrases are rejected before DB insert; self-harm phrases return crisis helpline copy safely. |
| 10 | **Token-Protected Inbox Isolation** | Calling `GET /api/inbox?username=alice` with no token or another user's token returns `401` / `403`. Locked clues are `null` in raw JSON. |
| 11 | **Rewarded Ad Callback Verification** | Calling `POST /api/unlock-hint` with wrong/missing `adVerificationToken` returns `403`; valid token unlocks tier `1 → 2 → 3` only. |
| 12 | **Abuse Reporting & Block Sender** | Clicking **Report Abuse** persists a row in `abuse_reports`; clicking **Block** hides all notes from that `sender_ip_hash` and prevents future sends. |

---

## 5. New Year's Eve Viral Rollout & Accounting Protocol

### A. Campus Launch Playbook (Crawford University & Beyond)
1. **Phase 1 — Seed 15 Core Voices (Day 1–2)**:
   - Partner with **CACOS executives**, class reps across Computer Science, Mass Comm, Accounting, and popular campus creators.
   - Give each rep 1 custom Story Card pre-styled with their name and a spicy `Campus & Classmates` or `2026 Year-End Recap` prompt.
2. **Phase 2 — Coordinated Status Drop (8:00 PM Peak Window)**:
   - Have all 15 reps post their 9:16 Story Card to WhatsApp Status + Instagram Stories at the exact same evening window (`8:00 PM – 9:30 PM WAT`).
   - Follow up 2 hours later with 2 funny **Reply & Share Cards** generated right from `/inbox` (this triggers the viral loop: viewers click the link to ask or claim their own handle).
3. **Phase 3 — Multi-Campus Expansion (Week 2+)**:
   - Repeat the 15-rep seeding script across neighboring universities (Caleb, Bells, Babcock, Redeemers, Covenant, UNILAG) using campus-specific prompts.
4. **Daily TikTok / Reels Content Hooks**:
   - *"My classmates really sent this anonymously before 2026 ended..."* (show Reply Card + blur 1 word)
   - *"Opening the 3rd hint chest on this confession broke my trust 😂"* (record Android chest reveal)
   - *"POV: You post your Unfiltered26 link on WhatsApp Status at 11 PM on Dec 31"*

### B. AdMob Invalid-Traffic Safety Rules
- **NEVER** click your own ads, ask friends to "support by clicking ads," or run auto-refresh scripts.
- Keep the **20 rewarded views/device/day cap** enforced in `mobile/HintUnlockScreen.tsx`.
- During internal QA, **always** use Google's official Test Ad Unit IDs (`TestIds.REWARDED`).
- Never incentivize clicks on banners (`320×50` / `300×250`); only Rewarded Video Ads exchange a completed view for a Mystery Hint Chest or Streak Repair.

### C. Simple Daily Revenue & Expense Log Template
Track daily numbers in a spreadsheet (Google Sheets) so unit economics stay crystal clear:

| Date | New Users | Messages Sent | APK Downloads | Web Ad Rev ($) | AdMob Rev ($) | Groq/AI Cost ($) | Infra ($) | Net ($) | Notes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2026-12-28 |  |  |  |  |  |  |  |  | Campus seed wave |
| 2026-12-31 |  |  |  |  |  |  |  |  | NYE peak push |
