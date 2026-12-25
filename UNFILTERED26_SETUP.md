# Unfiltered26 — Production Deployment Companion

This repository runs as a live, full-stack **React + Vite + Express** preview right here AND includes the production companion files for **Supabase + Vercel + Expo Android**:

- `supabase/schema.sql` — Complete PostgreSQL schema (`users`, `messages`, `blocked_senders`), Row Level Security (RLS), indexes, and atomic `claim_unfiltered_username` RPC.
- `data/prompts.json` — Structured 8-category starter catalog with 96 viral prompts ready to expand to 1,000 items.
- `mobile/HintUnlockScreen.tsx` — Expo / React Native screen using `RewardedAd` and `RewardedAdEventType` from `react-native-google-mobile-ads` with automatic preloading and a 20-view daily cap.
- `public/app-ads.txt` — AdMob publisher authorization file.
- `.env.example` — All environment variables including swappable OpenAI-compatible AI settings (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` defaulting to Groq `llama-3.1-8b-instant` and swappable to DeepSeek `deepseek-flash`).

## Switching AI Providers (Zero Code Changes)

- **Groq (default):**
  - `AI_BASE_URL=https://api.groq.com/openai/v1`
  - `AI_MODEL=llama-3.1-8b-instant`
- **DeepSeek:**
  - `AI_BASE_URL=https://api.deepseek.com`
  - `AI_MODEL=deepseek-flash`
