/**
 * Unfiltered26 — Production Environment Validation & Dynamic Domain Helpers
 *
 * Server-only secrets are validated via validateServerEnv() in server.ts / API routes.
 * Client-safe public config is fetched dynamically from GET /api/config.
 */

export const DEFAULT_SITE_URL = 'https://unfiltered26.vercel.app';

export const REQUIRED_SERVER_ENV_KEYS = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'IP_HASH_SALT',
  'APK_REWARD_SECRET',
  'AI_BASE_URL',
  'AI_API_KEY',
  'AI_MODEL',
] as const;

export type RequiredServerEnvKey = (typeof REQUIRED_SERVER_ENV_KEYS)[number];

export interface EnvValidationReport {
  isComplete: boolean;
  missing: string[];
  configured: string[];
}

export function normalizeSiteUrl(raw?: string | null): string {
  const candidate = (raw || '').trim().replace(/\/+$/, '');
  if (!candidate) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_SITE_URL;
    }
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return DEFAULT_SITE_URL;
    }
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function validateServerEnv(
  env: Record<string, string | undefined>
): EnvValidationReport {
  const missing: string[] = [];
  const configured: string[] = [];

  for (const key of REQUIRED_SERVER_ENV_KEYS) {
    const val =
      key === 'NEXT_PUBLIC_SUPABASE_URL'
        ? env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL
        : env[key];

    if (typeof val === 'string' && val.trim().length > 0) {
      configured.push(key);
    } else {
      missing.push(key);
    }
  }

  return {
    isComplete: missing.length === 0,
    missing,
    configured,
  };
}

export function getSiteDisplayHost(siteUrl: string): string {
  try {
    return new URL(siteUrl).host;
  } catch {
    return 'unfiltered26.vercel.app';
  }
}

export function buildDeepLinkUrl(username: string, secretToken: string): string {
  return `unfiltered26://claim?u=${encodeURIComponent(username)}&t=${encodeURIComponent(secretToken)}`;
}

export function buildPublicShareUrl(siteUrl: string, username: string, prompt?: string): string {
  const base = `${normalizeSiteUrl(siteUrl)}/u/${encodeURIComponent(username)}`;
  if (prompt && prompt.trim()) {
    return `${base}?prompt=${encodeURIComponent(prompt.trim())}`;
  }
  return base;
}
