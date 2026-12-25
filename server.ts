
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import {
  getSiteDisplayHost,
  normalizeSiteUrl,
  validateServerEnv,
} from './lib/env.ts';

// ---------- Types ----------
interface UserRecord {
  id: string;
  username: string;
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

interface DatabaseShape {
  meta: {
    salt: string;
  };
  users: UserRecord[];
  messages: MessageRecord[];
  blockedSenders: BlockedSenderRecord[];
  abuseReports: AbuseReportRecord[];
}

// ---------- Persistent Store ----------
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'runtime-db.json');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadDb(): DatabaseShape {
  ensureDir(DATA_DIR);

  if (fs.existsSync(DB_PATH)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(DB_PATH, 'utf8')
      ) as Partial<DatabaseShape>;

      return {
        meta: {
          salt: parsed.meta?.salt || crypto.randomBytes(24).toString('hex'),
        },
        users: Array.isArray(parsed.users) ? parsed.users : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        blockedSenders: Array.isArray(parsed.blockedSenders)
          ? parsed.blockedSenders
          : [],
        abuseReports: Array.isArray(parsed.abuseReports)
          ? parsed.abuseReports
          : [],
      };
    } catch {
      // Recover cleanly with empty state if JSON cannot be parsed
    }
  }

  const initial: DatabaseShape = {
    meta: { salt: crypto.randomBytes(24).toString('hex') },
    users: [],
    messages: [],
    blockedSenders: [],
    abuseReports: [],
  };

  saveDb(initial);
  return initial;
}

function saveDb(next: DatabaseShape) {
  ensureDir(DATA_DIR);

  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

const db: DatabaseShape = loadDb();

// Sliding-window rate limiters
const sendRateLimitMap = new Map<string, number[]>();
const reportRateLimitMap = new Map<string, number[]>();

// ---------- Public Config Helper ----------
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
  const hasOpenAiCompat = Boolean((process.env.AI_API_KEY || '').trim());
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  const hasGemini = Boolean(
    geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'
  );

  return hasOpenAiCompat || hasGemini;
}

// ---------- Security & Helpers ----------
const USERNAME_REGEX = /^[a-z]{3,20}$/;

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

function hashValue(value: string): string {
  const salt = process.env.IP_HASH_SALT || db.meta.salt;

  return crypto
    .createHash('sha256')
    .update(`${salt}:${value}`)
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

function requireAuthenticatedUser(
  req: Request,
  res: Response,
  usernameRaw: unknown
): UserRecord | null {
  const username = normalizeUsername(usernameRaw);
  const token = getBearerToken(req);

  if (!username || !USERNAME_REGEX.test(username) || !token) {
    res.status(401).json({
      error: 'Missing valid username or ownership token.',
    });
    return null;
  }

  const user = db.users.find((u) => u.username === username);

  if (!user) {
    res.status(404).json({ error: 'Username not found.' });
    return null;
  }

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

  const city =
    typeof rawCity === 'string'
      ? decodeURIComponent(rawCity).trim()
      : '';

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
  return new Date().toISOString().slice(0, 10);
}

function daysBetweenDates(dateStr: string, refStr: string): number {
  const d1 = new Date(`${dateStr}T00:00:00Z`).getTime();
  const d2 = new Date(`${refStr}T00:00:00Z`).getTime();

  return Math.max(
    0,
    Math.floor((d2 - d1) / (1000 * 60 * 60 * 24))
  );
}

function serializeUser(user: UserRecord) {
  const today = todayDateString();
  const daysSinceActive = daysBetweenDates(user.lastActiveDate, today);

  return {
    username: user.username,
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

// ---------- Content Safety Filter ----------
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
): { ok: true } | {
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
          'If you or someone you know is struggling, please reach out to a trusted friend or crisis helpline (988 in US/Canada, 116 123 in UK, or local emergency services).',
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

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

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

  // 1. Primary swappable OpenAI-compatible engine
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
    const timeout = setTimeout(() => controller.abort(), 9000);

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
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  // 2. Server-side Gemini fallback
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    const ai = new GoogleGenAI({ apiKey: geminiKey });

    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `${systemPrompt}\n\n${userPrompt}`,
    });

    const text = res.text?.trim();

    if (text) return text;
  }

  return null;
}

function checkRateLimit(
  map: Map<string, number[]>,
  key: string,
  maxPerMin: number
): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;

  const existing = (map.get(key) || []).filter(
    (ts) => ts > windowStart
  );

  if (existing.length >= maxPerMin) {
    map.set(key, existing);
    return false;
  }

  existing.push(now);
  map.set(key, existing);

  return true;
}

// ---------- Express App ----------
async function startServer() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const envReport = validateServerEnv(process.env);

  if (!envReport.isComplete) {
    console.info(
      `[Unfiltered26] Optional production env keys not set in this environment: ${envReport.missing.join(', ')}`
    );
  }

  // Public runtime configuration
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

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'unfiltered26',
      users: db.users.length,
      aiConfigured: isAiConfigured(),
      envReady: envReport.isComplete,
    });
  });

  // Username availability check
  app.get('/api/check-username', (req, res) => {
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
          'Use 3-20 letters only. No numbers, spaces, or special characters.',
      });
      return;
    }

    const taken = db.users.some(
      (u) => u.username === username
    );

    res.json({
      available: !taken,
      username,
      reason: taken
        ? 'Already claimed! Try another username.'
        : 'Available! Claim it now.',
    });
  });

  // Public profile lookup
  app.get('/api/user', (req, res) => {
    const username = normalizeUsername(req.query.username);

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error: 'Invalid username format.',
      });
      return;
    }

    const user = db.users.find(
      (u) => u.username === username
    );

    if (!user) {
      res.status(404).json({
        error: 'This Unfiltered26 link has not been claimed yet.',
      });
      return;
    }

    res.json({
      username: user.username,
      streakCount: user.streakCount,
      createdAt: user.createdAt,
    });
  });

  // Claim username
  app.post('/api/claim-username', (req, res) => {
    const username = normalizeUsername(req.body?.username);

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({
        error:
          'Username must contain 3-20 letters only. No numbers, spaces, or special characters.',
      });
      return;
    }

    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({
        error: `@${username} is already taken! Pick another handle.`,
      });
      return;
    }

    const secretToken = crypto.randomUUID();
    const today = todayDateString();
    const nowIso = new Date().toISOString();

    const user: UserRecord = {
      id: crypto.randomUUID(),
      username,
      tokenHash: hashValue(secretToken),
      streakCount: 1,
      lastActiveDate: today,
      createdAt: nowIso,
    };

    const welcomeMsg: MessageRecord = {
      id: crypto.randomUUID(),
      recipientUsername: username,
      promptUsed: 'Welcome to Unfiltered26!',
      content:
        `Yo @${username}! Your 2026 anonymous inbox is live. ` +
        'Share your 9:16 story card on WhatsApp Status, Instagram Stories, or TikTok to receive real confessions.',
      hintDevice: 'Unfiltered26 Cloud Bot',
      hintLocation: 'Unfiltered26 HQ',
      hintTimeStreak:
        `Joined at ${formatLagosTime(new Date())} • Message #1`,
      hintAiClue: null,
      unlockedTier: 0,
      senderIpHash: 'system_bot',
      isBlocked: false,
      isSystemBot: true,
      createdAt: nowIso,
    };

    db.users.push(user);
    db.messages.push(welcomeMsg);

    saveDb(db);

    res.status(201).json({
      username: user.username,
      secret_token: secretToken,
      user: serializeUser(user),
    });
  });

  // Inbox
  app.get('/api/inbox', (req, res) => {
    const user = requireAuthenticatedUser(
      req,
      res,
      req.query.username
    );

    if (!user) return;

    const today = todayDateString();
    const daysSince = daysBetweenDates(
      user.lastActiveDate,
      today
    );

    if (daysSince === 1) {
      user.streakCount += 1;
      user.lastActiveDate = today;
      saveDb(db);
    }

    const userMessages = db.messages
      .filter(
        (m) =>
          m.recipientUsername === user.username &&
          !m.isBlocked
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

    const blockedCount = db.blockedSenders.filter(
      (b) => b.recipientUsername === user.username
    ).length;

    res.json({
      user: serializeUser(user),
      messages: userMessages.map(serializeMessageForOwner),
      blockedCount,
      totalReceived: userMessages.length,
      aiConfigured: isAiConfigured(),
      apkRewardRequired: Boolean(
        (process.env.APK_REWARD_SECRET || '').trim()
      ),
    });
  });

  // Send anonymous message
  app.post('/api/send', (req, res) => {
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

    const recipient = db.users.find(
      (u) => u.username === recipientUsername
    );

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

    const isBlocked = db.blockedSenders.some(
      (b) =>
        b.recipientUsername === recipientUsername &&
        b.senderIpHash === senderIpHash
    );

    if (isBlocked) {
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

    const priorCount = db.messages.filter(
      (m) =>
        m.recipientUsername === recipientUsername &&
        m.senderIpHash === senderIpHash
    ).length;

    const now = new Date();
    const device = parseUserAgentDevice(
      req.headers['user-agent']
    );
    const location = extractLocationHint(req);

    const timeStreak =
      `Sent at ${formatLagosTime(now)} • ` +
      `Message #${priorCount + 1} from this person`;

    const message: MessageRecord = {
      id: crypto.randomUUID(),
      recipientUsername,
      promptUsed,
      content,
      hintDevice: device,
      hintLocation: location,
      hintTimeStreak: timeStreak,
      hintAiClue: null,
      unlockedTier: 0,
      senderIpHash,
      isBlocked: false,
      isSystemBot: false,
      createdAt: now.toISOString(),
    };

    db.messages.push(message);
    saveDb(db);

    res.status(201).json({
      ok: true,
      id: message.id,
      recipientUsername,
    });
  });

  // Unlock message hint
  app.post('/api/unlock-hint', async (req, res) => {
    const user = requireAuthenticatedUser(
      req,
      res,
      req.body?.username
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

    const msg = db.messages.find(
      (m) =>
        m.id === messageId &&
        m.recipientUsername === user.username &&
        !m.isBlocked
    );

    if (!msg) {
      res.status(404).json({
        error: 'Message not found.',
      });
      return;
    }

    const nextTier = Math.min(3, msg.unlockedTier + 1);
    msg.unlockedTier = nextTier;

    if (nextTier === 3 && !msg.hintAiClue) {
      try {
        const clue = await generateAiDetectiveClue(msg);

        if (!clue) {
          res.status(503).json({
            error:
              'AI Detective engine is not configured yet. Set AI_API_KEY (Groq/DeepSeek) or GEMINI_API_KEY on the server.',
          });
          return;
        }

        msg.hintAiClue = clue;
      } catch {
        res.status(502).json({
          error:
            'AI Detective provider failed to respond. Please retry shortly.',
        });
        return;
      }
    }

    saveDb(db);

    res.json({
      ok: true,
      message: serializeMessageForOwner(msg),
    });
  });

  // Repair streak
  app.post('/api/repair-streak', (req, res) => {
    const user = requireAuthenticatedUser(
      req,
      res,
      req.body?.username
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

    if (adsWatched < 2) {
      res.status(400).json({
        error:
          'Complete both rewarded video ads to restore your streak.',
      });
      return;
    }

    user.lastActiveDate = todayDateString();
    user.streakCount = Math.max(1, user.streakCount);

    saveDb(db);

    res.json({
      ok: true,
      user: serializeUser(user),
    });
  });

  // Block sender
  app.post('/api/block-sender', (req, res) => {
    const user = requireAuthenticatedUser(
      req,
      res,
      req.body?.username
    );

    if (!user) return;

    const messageId =
      typeof req.body?.messageId === 'string'
        ? req.body.messageId.trim()
        : '';

    const msg = db.messages.find(
      (m) =>
        m.id === messageId &&
        m.recipientUsername === user.username
    );

    if (!msg) {
      res.status(404).json({
        error: 'Message not found.',
      });
      return;
    }

    if (msg.isSystemBot) {
      msg.isBlocked = true;
      saveDb(db);

      res.json({
        ok: true,
        blockedCount: db.blockedSenders.filter(
          (b) => b.recipientUsername === user.username
        ).length,
      });

      return;
    }

    const already = db.blockedSenders.some(
      (b) =>
        b.recipientUsername === user.username &&
        b.senderIpHash === msg.senderIpHash
    );

    if (!already) {
      db.blockedSenders.push({
        id: crypto.randomUUID(),
        recipientUsername: user.username,
        senderIpHash: msg.senderIpHash,
        createdAt: new Date().toISOString(),
      });
    }

    for (const item of db.messages) {
      if (
        item.recipientUsername === user.username &&
        item.senderIpHash === msg.senderIpHash
      ) {
        item.isBlocked = true;
      }
    }

    saveDb(db);

    res.json({
      ok: true,
      blockedCount: db.blockedSenders.filter(
        (b) => b.recipientUsername === user.username
      ).length,
    });
  });

  // Report abuse
  app.post('/api/report-abuse', (req, res) => {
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

    const report: AbuseReportRecord = {
      id: crypto.randomUUID(),
      targetUsername,
      messageId,
      reason,
      details,
      reporterIpHash,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    db.abuseReports.push(report);
    saveDb(db);

    res.status(201).json({
      ok: true,
      id: report.id,
    });
  });

  // Dynamic OG SVG preview image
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

  // Mount Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  const PORT = Number(process.env.PORT) || 3000;

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Unfiltered26 server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
