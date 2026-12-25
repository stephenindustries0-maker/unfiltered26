
import 'dotenv/config';

import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { GoogleGenAI } from '@google/genai';

import {
  getSiteDisplayHost,
  normalizeSiteUrl,
  validateServerEnv,
} from './lib/env.ts';

// ============================================================
// SUPABASE CONNECTION
// ============================================================

const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  ''
).trim();

const SUPABASE_SECRET_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
).trim();

const IP_HASH_SALT = (process.env.IP_HASH_SALT || '').trim();

const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_SECRET_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      })
    : null;

function getSupabase(res: Response): SupabaseClient | null {
  if (!supabase) {
    res.status(503).json({
      error: 'Database connection is not configured. Check Supabase environment variables.',
    });

    return null;
  }

  return supabase;
}

// ============================================================
// TYPES
// ============================================================

interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  tokenHash: string;
  streakCount: number;
  lastActiveDate: string;
  createdAt: string;
}

interface MessageRecord {
  id: string;
  recipientUsername: string;
  promptUsed: string;
  content: string;
  hintDevice: string;
  hintLocation: string;
  hintTimeStreak: string;
  hintAiClue: string | null;
  unlockedTier: number;
  senderIpHash: string;
  isBlocked: boolean;
  isSystemBot: boolean;
  createdAt: string;
}

interface BlockedSenderRecord {
  id: string;
  recipientUsername: string;
  senderIpHash: string;
  createdAt: string;
}

interface AbuseReportRecord {
  id: string;
  targetUsername: string;
  messageId: string | null;
  reason: string;
  details: string | null;
  reporterIpHash: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

// ============================================================
// DATABASE ROW MAPPERS
// ============================================================

function mapUser(row: any): UserRecord {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
    tokenHash: row.token_hash,
    streakCount: Number(row.streak_count ?? 0),
    lastActiveDate: row.last_active_date || '',
    createdAt: row.created_at,
  };
}

function mapMessage(row: any): MessageRecord {
  return {
    id: row.id,
    recipientUsername: row.recipient_username,
    promptUsed: row.prompt_used || '',
    content: row.content,
    hintDevice: row.hint_device || '',
    hintLocation: row.hint_location || '',
    hintTimeStreak: row.hint_time_streak || '',
    hintAiClue: row.hint_ai_clue || null,
    unlockedTier: Number(row.unlocked_tier ?? 0),
    senderIpHash: row.sender_ip_hash || '',
    isBlocked: Boolean(row.is_blocked),
    isSystemBot: Boolean(row.is_system_bot),
    createdAt: row.created_at,
  };
}

function mapBlockedSender(row: any): BlockedSenderRecord {
  return {
    id: row.id,
    recipientUsername: row.recipient_username,
    senderIpHash: row.sender_ip_hash,
    createdAt: row.created_at,
  };
}

function mapAbuseReport(row: any): AbuseReportRecord {
  return {
    id: row.id,
    targetUsername: row.target_username,
    messageId: row.message_id || null,
    reason: row.reason,
    details: row.details || null,
    reporterIpHash: row.reporter_ip_hash || '',
    status: row.status,
    createdAt: row.created_at,
  };
}

// ============================================================
// SECURITY AND HELPERS
// ============================================================

const USERNAME_REGEX = /^[a-z][a-z0-9_-]{2,23}$/;

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';

  return raw.trim().toLowerCase().replace(/^@+/, '');
}

function hashValue(value: string): string {
  if (!IP_HASH_SALT) {
    throw new Error('IP_HASH_SALT is not configured.');
  }

  return crypto
    .createHash('sha256')
    .update(`${IP_HASH_SALT}:${value}`)
    .digest('hex');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);

  if (bufA.length !== bufB.length) return false;

  return crypto.timingSafeEqual(bufA, bufB);
}

function getBearerToken(req: Request): string {
  const header = req.headers.authorization;

  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }

  return '';
}

async function requireAuthenticatedUser(
  req: Request,
  res: Response,
  usernameRaw: unknown,
  client: SupabaseClient
): Promise<UserRecord | null> {
  const username = normalizeUsername(usernameRaw);
  const token = getBearerToken(req);

  if (!username || !USERNAME_REGEX.test(username) || !token) {
    res.status(401).json({
      error: 'Missing valid username or ownership token.',
    });

    return null;
  }

  const { data, error } = await client
    .from('users')
    .select('*')
    .eq('username', username)
    .maybeSingle();

  if (error) {
    console.error('[Auth] Database lookup failed:', error.message);

    res.status(500).json({
      error: 'Unable to verify account. Please try again.',
    });

    return null;
  }

  if (!data) {
    res.status(404).json({
      error: 'Username not found.',
    });

    return null;
  }

  const user = mapUser(data);
  const candidateHash = hashValue(token);

  if (!timingSafeEqualStr(user.tokenHash, candidateHash)) {
    res.status(403).json({
      error: 'Ownership token does not match this username.',
    });

    return null;
  }

  return user;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];

  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }

  const realIp = req.headers['x-real-ip'];

  if (typeof realIp === 'string' && realIp.length > 0) {
    return realIp.trim();
  }

  return req.socket?.remoteAddress || 'unknown';
}

function parseUserAgentDevice(uaRaw: unknown): string {
  const ua = typeof uaRaw === 'string' ? uaRaw : '';

  if (!ua) return 'Mobile Browser';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/tecno/i.test(ua)) return 'Tecno';
  if (/infinix/i.test(ua)) return 'Infinix';
  if (/redmi|xiaomi|poco|mi\s\d/i.test(ua)) return 'Xiaomi / Redmi';
  if (/sm-|samsung|galaxy/i.test(ua)) return 'Samsung Galaxy';
  if (/itel/i.test(ua)) return 'itel Phone';
  if (/pixel/i.test(ua)) return 'Google Pixel';
  if (/oppo|realme|oneplus|vivo|huawei/i.test(ua)) return 'Android Phone';
  if (/android/i.test(ua)) return 'Android Phone';
  if (/macintosh|mac os x/i.test(ua)) return 'Desktop / Mac';
  if (/windows nt/i.test(ua)) return 'Desktop / Windows';
  if (/linux/i.test(ua)) return 'Desktop / Linux';

  return 'Mobile Browser';
}

function extractLocationHint(req: Request): string {
  const rawCity =
    req.headers['x-vercel-ip-city'] || req.headers['cf-ipcity'];

  const rawCountry =
    req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'];

  let city = '';

  if (typeof rawCity === 'string') {
    try {
      city = decodeURIComponent(rawCity).trim();
    } catch {
      city = rawCity.trim();
    }
  }

  const country =
    typeof rawCountry === 'string'
      ? rawCountry.trim().toUpperCase()
      : '';

  if (city && country) return `${city}, ${country}`;
  if (city) return city;
  if (country) return country;

  return 'Location unavailable';
}

function formatLagosTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Lagos',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }
}

function todayDateString(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function daysBetweenDates(dateStr: string, refStr: string): number {
  if (!dateStr || !refStr) return 0;

  const d1 = new Date(`${dateStr}T00:00:00Z`).getTime();
  const d2 = new Date(`${refStr}T00:00:00Z`).getTime();

  if (!Number.isFinite(d1) || !Number.isFinite(d2)) return 0;

  return Math.max(
    0,
    Math.floor((d2 - d1) / (1000 * 60 * 60 * 24))
  );
}

function serializeUser(user: UserRecord) {
  const today = todayDateString();

  const daysSinceActive = daysBetweenDates(
    user.lastActiveDate,
    today
  );

  return {
    username: user.username,
    displayName: user.displayName,
    streakCount: user.streakCount,
    lastActiveDate: user.lastActiveDate,
    createdAt: user.createdAt,
    isFrozen: daysSinceActive > 1,
    daysSinceActive,
  };
}

function serializeMessageForOwner(msg: MessageRecord) {
  return {
    id: msg.id,
    recipientUsername: msg.recipientUsername,
    promptUsed: msg.promptUsed,
    content: msg.content,
    hintDevice: msg.unlockedTier >= 1 ? msg.hintDevice : null,
    hintLocation: msg.unlockedTier >= 2 ? msg.hintLocation : null,
    hintTimeStreak: msg.unlockedTier >= 2 ? msg.hintTimeStreak : null,
    hintAiClue: msg.unlockedTier >= 3 ? msg.hintAiClue : null,
    unlockedTier: msg.unlockedTier,
    isSystemBot: msg.isSystemBot,
    createdAt: msg.createdAt,
  };
}

function getPublicSiteUrl(): string {
  return normalizeSiteUrl(
    process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.VITE_SITE_URL ||
      process.env.APP_URL
  );
}

function getApkUrl(): string {
  const raw = (
    process.env.NEXT_PUBLIC_APK_URL ||
    process.env.VITE_APK_URL ||
    ''
  ).trim();

  if (!raw) return '';

  try {
    const parsed = new URL(raw);

    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? raw
      : '';
  } catch {
    return '';
  }
}

function getValidScriptUrl(raw?: string): string {
  const trimmed = (raw || '').trim();

  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);

    return parsed.protocol === 'https:' ? trimmed : '';
  } catch {
    return '';
  }
}

function isAiConfigured(): boolean {
  const hasOpenAiCompat = Boolean(
    (process.env.AI_API_KEY || '').trim()
  );

  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  const hasGemini = Boolean(
    geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'
  );

  return hasOpenAiCompat || hasGemini;
}

// ============================================================
// CONTENT SAFETY
// ============================================================

const SELF_HARM_PATTERNS = [
  /\bkill myself\b/i,
  /\bend my life\b/i,
  /\bsuicide\b/i,
  /\bself[- ]?harm\b/i,
  /\bwant to die\b/i,
];

const SEVERE_ABUSE_WORDS = [
  'kys',
  'go die',
  'kill yourself',
  'nigger',
  'faggot',
];

function checkMessageSafety(
  text: string
):
  | { ok: true }
  | {
      ok: false;
      code: 'self_harm' | 'abuse';
      message: string;
    } {
  for (const re of SELF_HARM_PATTERNS) {
    if (re.test(text)) {
      return {
        ok: false,
        code: 'self_harm',
        message:
          'If you or someone you know is struggling, please reach out to a trusted person or local emergency services.',
      };
    }
  }

  const lower = text.toLowerCase();

  for (const word of SEVERE_ABUSE_WORDS) {
    if (lower.includes(word)) {
      return {
        ok: false,
        code: 'abuse',
        message:
          'This message violates Unfiltered26 anti-bullying rules.',
      };
    }
  }

  return { ok: true };
}

// ============================================================
// AI DETECTIVE
// ============================================================

function isAllowedExternalAiUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);

    if (parsed.protocol !== 'https:') return false;

    const host = parsed.hostname.toLowerCase();

    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

async function generateAiDetectiveClue(
  msg: MessageRecord
): Promise<string | null> {
  const systemPrompt =
    'You are the playful Unfiltered26 Detective Owl. Write exactly 2 short, witty, harmless sentences guessing the sender vibe, texting energy, or closeness based only on the message text, prompt, device type, and timing. Never claim real identity or personal data.';

  const userPrompt =
    `Prompt: "${msg.promptUsed}"\n` +
    `Message: "${msg.content}"\n` +
    `Device: ${msg.hintDevice}\n` +
    `Timing: ${msg.hintTimeStreak}`;

  // Primary AI provider: Groq / OpenAI-compatible API.
  const aiBaseUrl = (
    process.env.AI_BASE_URL ||
    'https://api.groq.com/openai/v1'
  ).replace(/\/+$/, '');

  const aiApiKey = (process.env.AI_API_KEY || '').trim();

  const aiModel = (
    process.env.AI_MODEL || 'llama-3.1-8b-instant'
  ).trim();

  if (aiApiKey && isAllowedExternalAiUrl(aiBaseUrl)) {
    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      9000
    );

    try {
      const response = await fetch(
        `${aiBaseUrl}/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${aiApiKey}`,
          },
          body: JSON.stringify({
            model: aiModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.8,
            max_tokens: 120,
          }),
          signal: controller.signal,
        }
      );

      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{
            message?: { content?: string };
          }>;
        };

        const content =
          data.choices?.[0]?.message?.content?.trim();

        if (content) return content;
      } else {
        console.error(
          '[AI] Primary provider returned:',
          response.status
        );
      }
    } catch (error) {
      console.error('[AI] Primary provider failed:', error);
    } finally {
      clearTimeout(timeout);
    }
  }

  // Secondary AI provider: Gemini.
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });

      const result = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `${systemPrompt}\n\n${userPrompt}`,
      });

      const text = result.text?.trim();

      if (text) return text;
    } catch (error) {
      console.error('[AI] Gemini fallback failed:', error);
    }
  }

  return null;
}

// ============================================================
// RATE LIMITING
// ============================================================

const sendRateLimitMap = new Map<string, number[]>();
const reportRateLimitMap = new Map<string, number[]>();

function checkRateLimit(
  map: Map<string, number[]>,
  key: string,
  maxPerMin: number
): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;

  const existing = (map.get(key) || []).filter(
    (timestamp) => timestamp > windowStart
  );

  if (existing.length >= maxPerMin) {
    map.set(key, existing);
    return false;
  }

  existing.push(now);
  map.set(key, existing);

  return true;
}

// ============================================================
// EXPRESS APPLICATION
// ============================================================

export async function createApp() {
  if (!IP_HASH_SALT) {
    throw new Error(
      'Missing IP_HASH_SALT. Configure it before starting the server.'
    );
  }

  if (!supabase) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.'
    );
  }

  const app = express();

  app.set('trust proxy', 1);

  app.use(express.json({ limit: '64kb' }));

  const envReport = validateServerEnv(process.env);

  if (!envReport.isComplete) {
    console.info(
      `[Unfiltered26] Optional production env keys not set: ${envReport.missing.join(', ')}`
    );
  }

  // ==========================================================
  // PUBLIC CONFIG
  // ==========================================================

  app.get('/api/config', (_req, res) => {
    res.json({
      siteUrl: getPublicSiteUrl(),
      apkUrl: getApkUrl(),

      adTopScriptUrl: getValidScriptUrl(
        process.env.NEXT_PUBLIC_AD_TOP_SCRIPT_URL ||
          process.env.VITE_AD_TOP_SCRIPT_URL
      ),

      adBoxScriptUrl: getValidScriptUrl(
        process.env.NEXT_PUBLIC_AD_BOX_SCRIPT_URL ||
          process.env.VITE_AD_BOX_SCRIPT_URL
      ),

      aiConfigured: isAiConfigured(),

      apkRewardRequired: Boolean(
        (process.env.APK_REWARD_SECRET || '').trim()
      ),

      envReady: envReport.isComplete,
    });
  });

  // ==========================================================
  // HEALTH CHECK
  // ==========================================================

  app.get('/api/health', async (_req, res) => {
    try {
      const { count, error } = await supabase!
        .from('users')
        .select('id', { count: 'exact', head: true });

      if (error) throw error;

      res.json({
        ok: true,
        service: 'unfiltered26',
        database: 'connected',
        users: count ?? 0,
        aiConfigured: isAiConfigured(),
        envReady: envReport.isComplete,
      });
    } catch (error) {
      console.error('[Health] Database check failed:', error);

      res.status(503).json({
        ok: false,
        service: 'unfiltered26',
        database: 'disconnected',
      });
    }
  });

  // ==========================================================
  // CHECK USERNAME AVAILABILITY
  // ==========================================================

  app.get('/api/check-username', async (req, res) => {
    try {
      const username = normalizeUsername(req.query.username);

      if (!username) {
        res.json({
          available: false,
          reason: 'Enter a username (3-20 letters).',
        });

        return;
      }

      if (!USERNAME_REGEX.test(username)) {
        res.json({
          available: false,
          reason:
            'Use 3-20 characters. Start with a letter; use letters, numbers, or underscores only.',
        });

        return;
      }

      const { data, error } = await supabase!
        .from('users')
        .select('id')
        .eq('username', username)
        .maybeSingle();

      if (error) throw error;

      const taken = Boolean(data);

      res.json({
        available: !taken,
        username,
        reason: taken
          ? 'Already claimed! Try another username.'
          : 'Available! Claim it now.',
      });
    } catch (error) {
      console.error('[Username] Availability check failed:', error);

      res.status(500).json({
        available: false,
        reason: 'Unable to check username right now. Please try again.',
      });
    }
  });

  // ==========================================================
  // PUBLIC USER PROFILE
  // ==========================================================

  app.get('/api/user', async (req, res) => {
    try {
      const username = normalizeUsername(req.query.username);

      if (!USERNAME_REGEX.test(username)) {
        res.status(400).json({
          error: 'Invalid username format.',
        });

        return;
      }

      const { data, error } = await supabase!
        .from('users')
        .select('username, streak_count, created_at')
        .eq('username', username)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        res.status(404).json({
          error: 'This Unfiltered26 link has not been claimed yet.',
        });

        return;
      }

      res.json({
        username: data.username,
        streakCount: Number(data.streak_count ?? 0),
        createdAt: data.created_at,
      });
    } catch (error) {
      console.error('[User] Profile lookup failed:', error);

      res.status(500).json({
        error: 'Unable to load this profile.',
      });
    }
  });

  // ==========================================================
  // CLAIM USERNAME
  // ==========================================================

  app.post('/api/claim-username', async (req, res) => {
    try {
      const displayName =
        typeof req.body?.displayName === 'string'
          ? req.body.displayName.trim()
          : '';

      if (!displayName || displayName.length > 40) {
        res.status(400).json({
          error: 'Please enter a display name between 1 and 40 characters.',
        });
        return;
      }

      // Create a URL-safe base from the chosen display name.
      let baseHandle = displayName
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 14)
        .replace(/-+$/g, '');

      if (!baseHandle) baseHandle = 'user';
      if (!/^[a-z]/.test(baseHandle)) {
        baseHandle = `user-${baseHandle}`.slice(0, 14).replace(/-+$/g, '');
      }

      const secretToken = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      let insertedUser: any = null;
      let userError: any = null;
      let username = '';

      // The database unique constraint remains the final protection
      // against two accounts receiving the same generated link.
      for (let attempt = 0; attempt < 10; attempt++) {
        username = `${baseHandle}-${crypto.randomBytes(3).toString('hex')}`;

        const userRow = {
          id: crypto.randomUUID(),
          username,
          display_name: displayName,
          token_hash: hashValue(secretToken),
          streak_count: 1,
          last_active_date: todayDateString(),
          created_at: nowIso,
        };

        const result = await supabase!
          .from('users')
          .insert(userRow)
          .select('*')
          .single();

        insertedUser = result.data;
        userError = result.error;

        if (!userError) break;

        if (userError.code !== '23505') break;
      }

      if (userError || !insertedUser) {
        console.error('[Claim] User insert failed:', userError);

        res.status(500).json({
          error: 'Unable to create your account. Please try again.',
        });
        return;
      }

      const welcomeMessage = {
        id: crypto.randomUUID(),
        recipient_username: username,
        prompt_used: 'Welcome to Unfiltered26!',

        content:
          `Yo ${displayName}! Your 2026 anonymous inbox is live. ` +
          `Your personal link is @${username}. ` +
          'Share your 9:16 story card on WhatsApp Status, Instagram Stories, or TikTok to receive real confessions.',

        hint_device: 'Unfiltered26 Cloud Bot',
        hint_location: 'Unfiltered26 HQ',

        hint_time_streak:
          `Joined at ${formatLagosTime(new Date())} ? Message #1`,

        hint_ai_clue: null,
        unlocked_tier: 0,
        sender_ip_hash: 'system_bot',
        is_blocked: false,
        is_system_bot: true,
        created_at: nowIso,
      };

      const { error: messageError } = await supabase!
        .from('messages')
        .insert(welcomeMessage);

      if (messageError) {
        console.error('[Claim] Welcome message insert failed:', messageError);

        await supabase!
          .from('users')
          .delete()
          .eq('id', insertedUser.id);

        res.status(500).json({
          error: 'Your account could not be fully initialized. Please try again.',
        });
        return;
      }

      const user = mapUser(insertedUser);

      res.status(201).json({
        username: user.username,
        display_name: user.displayName,
        secret_token: secretToken,
        user: serializeUser(user),
      });
    } catch (error) {
      console.error('[Claim] Unexpected error:', error);

      res.status(500).json({
        error: 'Unable to create your account. Please try again.',
      });
    }
  });

  // INBOX
  // ==========================================================

  app.get('/api/inbox', async (req, res) => {
    try {
      const user = await requireAuthenticatedUser(
        req,
        res,
        req.query.username,
        supabase!
      );

      if (!user) return;

      const today = todayDateString();

      const daysSince = daysBetweenDates(
        user.lastActiveDate,
        today
      );

      // Update streak when the user returns the following day.
      if (daysSince === 1) {
        user.streakCount += 1;
        user.lastActiveDate = today;

        const { error: updateError } = await supabase!
          .from('users')
          .update({
            streak_count: user.streakCount,
            last_active_date: today,
          })
          .eq('id', user.id);

        if (updateError) throw updateError;
      }

      const { data: messageRows, error: messageError } =
        await supabase!
          .from('messages')
          .select('*')
          .eq('recipient_username', user.username)
          .eq('is_blocked', false)
          .order('created_at', { ascending: false });

      if (messageError) throw messageError;

      const { count: blockedCount, error: blockedError } =
        await supabase!
          .from('blocked_senders')
          .select('id', { count: 'exact', head: true })
          .eq('recipient_username', user.username);

      if (blockedError) throw blockedError;

      const userMessages = (messageRows || []).map(mapMessage);

      res.json({
        user: serializeUser(user),

        messages: userMessages.map(
          serializeMessageForOwner
        ),

        blockedCount: blockedCount ?? 0,
        totalReceived: userMessages.length,
        aiConfigured: isAiConfigured(),

        apkRewardRequired: Boolean(
          (process.env.APK_REWARD_SECRET || '').trim()
        ),
      });
    } catch (error) {
      console.error('[Inbox] Failed to load inbox:', error);

      res.status(500).json({
        error: 'Unable to load your inbox. Please try again.',
      });
    }
  });

  // ==========================================================
  // SEND ANONYMOUS MESSAGE
  // ==========================================================

  app.post('/api/send', async (req, res) => {
    try {
      const recipientUsername = normalizeUsername(
        req.body?.recipientUsername || req.body?.username
      );

      const content =
        typeof req.body?.content === 'string'
          ? req.body.content.trim()
          : '';

      const promptUsed =
        typeof req.body?.promptUsed === 'string' &&
        req.body.promptUsed.trim().length > 0
          ? req.body.promptUsed.trim().slice(0, 180)
          : 'Send me an anonymous message for 2026!';

      if (!USERNAME_REGEX.test(recipientUsername)) {
        res.status(400).json({
          error: 'Invalid recipient username.',
        });

        return;
      }

      const { data: recipient, error: recipientError } =
        await supabase!
          .from('users')
          .select('username')
          .eq('username', recipientUsername)
          .maybeSingle();

      if (recipientError) throw recipientError;

      if (!recipient) {
        res.status(404).json({
          error: 'Recipient inbox does not exist.',
        });

        return;
      }

      if (content.length < 1 || content.length > 500) {
        res.status(400).json({
          error: 'Write between 1 and 500 characters.',
        });

        return;
      }

      const safety = checkMessageSafety(content);

      if (!safety.ok) {
        res.status(400).json({
          error: safety.message,
          code: safety.code,
        });

        return;
      }

      const clientIp = getClientIp(req);
      const senderIpHash = hashValue(clientIp);

      const { data: blocked, error: blockedError } =
        await supabase!
          .from('blocked_senders')
          .select('id')
          .eq('recipient_username', recipientUsername)
          .eq('sender_ip_hash', senderIpHash)
          .limit(1)
          .maybeSingle();

      if (blockedError) throw blockedError;

      if (blocked) {
        res.status(403).json({
          error: 'You cannot send messages to this inbox.',
        });

        return;
      }

      if (!checkRateLimit(sendRateLimitMap, senderIpHash, 5)) {
        res.status(429).json({
          error: 'Slow down! Max 5 messages per minute.',
        });

        return;
      }

      const { count: priorCount, error: countError } =
        await supabase!
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('recipient_username', recipientUsername)
          .eq('sender_ip_hash', senderIpHash);

      if (countError) throw countError;

      const now = new Date();

      const device = parseUserAgentDevice(
        req.headers['user-agent']
      );

      const location = extractLocationHint(req);

      const timeStreak =
        `Sent at ${formatLagosTime(now)} • ` +
        `Message #${(priorCount ?? 0) + 1} from this person`;

      const messageRow = {
        id: crypto.randomUUID(),
        recipient_username: recipientUsername,
        prompt_used: promptUsed,
        content,
        hint_device: device,
        hint_location: location,
        hint_time_streak: timeStreak,
        hint_ai_clue: null,
        unlocked_tier: 0,
        sender_ip_hash: senderIpHash,
        is_blocked: false,
        is_system_bot: false,
        created_at: now.toISOString(),
      };

      const { data: insertedMessage, error: insertError } =
        await supabase!
          .from('messages')
          .insert(messageRow)
          .select('id')
          .single();

      if (insertError) throw insertError;

      res.status(201).json({
        ok: true,
        id: insertedMessage.id,
        recipientUsername,
      });
    } catch (error) {
      console.error('[Send] Message failed:', error);

      res.status(500).json({
        error: 'Unable to send your message. Please try again.',
      });
    }
  });

  // ==========================================================
  // UNLOCK MESSAGE HINT
  // ==========================================================

  app.post('/api/unlock-hint', async (req, res) => {
    try {
      const user = await requireAuthenticatedUser(
        req,
        res,
        req.body?.username,
        supabase!
      );

      if (!user) return;

      const messageId =
        typeof req.body?.messageId === 'string'
          ? req.body.messageId.trim()
          : '';

      const adVerificationToken =
        typeof req.body?.adVerificationToken === 'string'
          ? req.body.adVerificationToken.trim()
          : '';

      const requiredSecret = (
        process.env.APK_REWARD_SECRET || ''
      ).trim();

      if (!requiredSecret) {
        res.status(503).json({
          error:
            'Rewarded ad verification secret (APK_REWARD_SECRET) is not configured on this server yet.',
        });

        return;
      }

      if (!timingSafeEqualStr(adVerificationToken, requiredSecret)) {
        res.status(403).json({
          error:
            'Valid rewarded ad verification token from the Unfiltered26 Android APK is required.',
        });

        return;
      }

      const { data: messageRow, error: messageError } =
        await supabase!
          .from('messages')
          .select('*')
          .eq('id', messageId)
          .eq('recipient_username', user.username)
          .eq('is_blocked', false)
          .maybeSingle();

      if (messageError) throw messageError;

      if (!messageRow) {
        res.status(404).json({
          error: 'Message not found.',
        });

        return;
      }

      const msg = mapMessage(messageRow);

      const nextTier = Math.min(3, msg.unlockedTier + 1);

      let newAiClue = msg.hintAiClue;

      if (nextTier === 3 && !newAiClue) {
        try {
          newAiClue = await generateAiDetectiveClue(msg);

          if (!newAiClue) {
            res.status(503).json({
              error:
                'AI Detective engine is not configured yet. Set AI_API_KEY or GEMINI_API_KEY on the server.',
            });

            return;
          }
        } catch (error) {
          console.error('[Hints] AI generation failed:', error);

          res.status(502).json({
            error:
              'AI Detective provider failed to respond. Please retry shortly.',
          });

          return;
        }
      }

      const { data: updatedRow, error: updateError } =
        await supabase!
          .from('messages')
          .update({
            unlocked_tier: nextTier,
            hint_ai_clue: newAiClue,
          })
          .eq('id', msg.id)
          .eq('recipient_username', user.username)
          .select('*')
          .single();

      if (updateError) throw updateError;

      res.json({
        ok: true,
        message: serializeMessageForOwner(
          mapMessage(updatedRow)
        ),
      });
    } catch (error) {
      console.error('[Hints] Unlock failed:', error);

      res.status(500).json({
        error: 'Unable to unlock this hint. Please try again.',
      });
    }
  });

  // ==========================================================
  // REPAIR STREAK
  // ==========================================================

  app.post('/api/repair-streak', async (req, res) => {
    try {
      const user = await requireAuthenticatedUser(
        req,
        res,
        req.body?.username,
        supabase!
      );

      if (!user) return;

      const adVerificationToken =
        typeof req.body?.adVerificationToken === 'string'
          ? req.body.adVerificationToken.trim()
          : '';

      const requiredSecret = (
        process.env.APK_REWARD_SECRET || ''
      ).trim();

      if (!requiredSecret) {
        res.status(503).json({
          error: 'APK_REWARD_SECRET is not configured on this server yet.',
        });

        return;
      }

      if (!timingSafeEqualStr(adVerificationToken, requiredSecret)) {
        res.status(403).json({
          error:
            'Watch 2 rewarded ads in the Unfiltered26 Android APK to repair your streak.',
        });

        return;
      }

      const adsWatched = Number(req.body?.adsWatched ?? 0);

      if (!Number.isFinite(adsWatched) || adsWatched < 2) {
        res.status(400).json({
          error:
            'Complete both rewarded video ads to restore your streak.',
        });

        return;
      }

      user.lastActiveDate = todayDateString();
      user.streakCount = Math.max(1, user.streakCount);

      const { error: updateError } = await supabase!
        .from('users')
        .update({
          last_active_date: user.lastActiveDate,
          streak_count: user.streakCount,
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      res.json({
        ok: true,
        user: serializeUser(user),
      });
    } catch (error) {
      console.error('[Streak] Repair failed:', error);

      res.status(500).json({
        error: 'Unable to repair your streak. Please try again.',
      });
    }
  });

  // ==========================================================
  // BLOCK SENDER
  // ==========================================================

  app.post('/api/block-sender', async (req, res) => {
    try {
      const user = await requireAuthenticatedUser(
        req,
        res,
        req.body?.username,
        supabase!
      );

      if (!user) return;

      const messageId =
        typeof req.body?.messageId === 'string'
          ? req.body.messageId.trim()
          : '';

      const { data: messageRow, error: messageError } =
        await supabase!
          .from('messages')
          .select('*')
          .eq('id', messageId)
          .eq('recipient_username', user.username)
          .maybeSingle();

      if (messageError) throw messageError;

      if (!messageRow) {
        res.status(404).json({
          error: 'Message not found.',
        });

        return;
      }

      const msg = mapMessage(messageRow);

      // System messages can be hidden without blocking an IP.
      if (msg.isSystemBot) {
        const { error: hideError } = await supabase!
          .from('messages')
          .update({ is_blocked: true })
          .eq('id', msg.id)
          .eq('recipient_username', user.username);

        if (hideError) throw hideError;
      } else {
        const senderIpHash = msg.senderIpHash;

        if (!senderIpHash) {
          res.status(400).json({
            error: 'This message cannot be blocked.',
          });

          return;
        }

        const { data: already, error: alreadyError } =
          await supabase!
            .from('blocked_senders')
            .select('id')
            .eq('recipient_username', user.username)
            .eq('sender_ip_hash', senderIpHash)
            .limit(1)
            .maybeSingle();

        if (alreadyError) throw alreadyError;

        if (!already) {
          const { error: blockError } = await supabase!
            .from('blocked_senders')
            .insert({
              id: crypto.randomUUID(),
              recipient_username: user.username,
              sender_ip_hash: senderIpHash,
              created_at: new Date().toISOString(),
            });

          if (blockError) throw blockError;
        }

        const { error: messageUpdateError } = await supabase!
          .from('messages')
          .update({ is_blocked: true })
          .eq('recipient_username', user.username)
          .eq('sender_ip_hash', senderIpHash);

        if (messageUpdateError) throw messageUpdateError;
      }

      const { count, error: countError } = await supabase!
        .from('blocked_senders')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_username', user.username);

      if (countError) throw countError;

      res.json({
        ok: true,
        blockedCount: count ?? 0,
      });
    } catch (error) {
      console.error('[Block] Failed:', error);

      res.status(500).json({
        error: 'Unable to block this sender. Please try again.',
      });
    }
  });

  // ==========================================================
  // REPORT ABUSE
  // ==========================================================

  app.post('/api/report-abuse', async (req, res) => {
    try {
      const targetUsername = normalizeUsername(
        req.body?.targetUsername
      );

      const messageId =
        typeof req.body?.messageId === 'string' &&
        req.body.messageId.trim()
          ? req.body.messageId.trim()
          : null;

      const reason =
        typeof req.body?.reason === 'string'
          ? req.body.reason.trim().slice(0, 80)
          : '';

      const details =
        typeof req.body?.details === 'string' &&
        req.body.details.trim()
          ? req.body.details.trim().slice(0, 500)
          : null;

      if (!USERNAME_REGEX.test(targetUsername)) {
        res.status(400).json({
          error: 'Valid target username is required.',
        });

        return;
      }

      if (reason.length < 3) {
        res.status(400).json({
          error: 'Please select a reason for reporting.',
        });

        return;
      }

      const reporterIpHash = hashValue(getClientIp(req));

      if (!checkRateLimit(reportRateLimitMap, reporterIpHash, 5)) {
        res.status(429).json({
          error: 'Too many reports submitted. Try again in a minute.',
        });

        return;
      }

      const reportRow = {
        id: crypto.randomUUID(),
        target_username: targetUsername,
        message_id: messageId,
        reason,
        details,
        reporter_ip_hash: reporterIpHash,
        status: 'open',
        created_at: new Date().toISOString(),
      };

      const { data, error } = await supabase!
        .from('abuse_reports')
        .insert(reportRow)
        .select('id')
        .single();

      if (error) throw error;

      res.status(201).json({
        ok: true,
        id: data.id,
      });
    } catch (error) {
      console.error('[Report] Failed:', error);

      res.status(500).json({
        error: 'Unable to submit your report. Please try again.',
      });
    }
  });

  // ==========================================================
  // DYNAMIC OPEN GRAPH SVG
  // ==========================================================

  function escapeXml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&apos;');
  }

  app.get('/api/og/:username', (req, res) => {
    const username = normalizeUsername(req.params.username);

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).send('Invalid username');
      return;
    }

    const prompt =
      typeof req.query.prompt === 'string' &&
      req.query.prompt.trim().length > 0
        ? req.query.prompt.trim().slice(0, 88)
        : 'Send me an unfiltered anonymous message for 2026!';

    const displayHost = getSiteDisplayHost(getPublicSiteUrl());

    const safeUser = escapeXml(`@${username}`);
    const safePrompt = escapeXml(prompt);
    const safeHost = escapeXml(displayHost);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#58CC02"/>
  <rect x="60" y="60" width="1080" height="510" rx="44" fill="#FFFFFF" stroke="#58A700" stroke-width="10"/>
  <rect x="110" y="110" width="260" height="56" rx="28" fill="#FFC800"/>
  <text x="240" y="147" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="28" fill="#3C3C3C" text-anchor="middle">Unfiltered26</text>
  <text x="110" y="250" font-family="Nunito, Arial, sans-serif" font-weight="900" font-size="56" fill="#3C3C3C">${safeUser}</text>
  <text x="110" y="340" font-family="Nunito, Arial, sans-serif" font-weight="700" font-size="40" fill="#58A700">${safePrompt}</text>
  <rect x="110" y="420" width="440" height="86" rx="26" fill="#58CC02" stroke="#58A700" stroke-width="6"/>
  <text x="330" y="476" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="32" fill="#FFFFFF" text-anchor="middle">Send anonymously →</text>
  <text x="1090" y="476" font-family="Plus Jakarta Sans, Arial, sans-serif" font-weight="700" font-size="26" fill="#777777" text-anchor="end">${safeHost}</text>
</svg>`;

    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=300');

    res.send(svg);
  });

  // ==========================================================
  // VITE / PRODUCTION FRONTEND
  // ==========================================================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');

    app.use(express.static(distDir));

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

// ============================================================
// LOCAL DEVELOPMENT SERVER
// ============================================================

async function startServer() {
  const app = await createApp();
  const PORT = Number(process.env.PORT) || 3000;

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Unfiltered26] Server running on port ${PORT}`);
    console.log('[Unfiltered26] Supabase connected.');
  });
}

if (process.env.VERCEL !== '1') {
  startServer().catch((error) => {
    console.error('[Unfiltered26] Failed to start server:', error);
    process.exit(1);
  });
}