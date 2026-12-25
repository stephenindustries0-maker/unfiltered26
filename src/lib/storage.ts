const SESSION_KEY = 'unfiltered26_session';
const SEEN_PROMPTS_KEY = 'unfiltered26_seen_prompts';
const ACTIVE_PROMPT_KEY = 'unfiltered26_active_prompt';
const LAST_SENT_KEY = 'unfiltered26_last_sent_user';

export interface StoredSession {
  username: string;
  displayName?: string;
  secretToken: string;
  streakCount?: number;
}

export function getStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.username === 'string' && typeof parsed.secretToken === 'string') {
      return {
        username: parsed.username,
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : parsed.username,
        secretToken: parsed.secretToken,
        streakCount: typeof parsed.streakCount === 'number' ? parsed.streakCount : 1,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: StoredSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSeenPromptsStorageKey(): string {
  return SEEN_PROMPTS_KEY;
}

export function saveActivePrompt(prompt: string): void {
  try {
    localStorage.setItem(ACTIVE_PROMPT_KEY, prompt);
  } catch {
    // Ignore storage errors
  }
}

export function getActivePrompt(fallback: string): string {
  try {
    return localStorage.getItem(ACTIVE_PROMPT_KEY) || fallback;
  } catch {
    return fallback;
  }
}

export function saveLastSentRecipient(username: string): void {
  try {
    sessionStorage.setItem(LAST_SENT_KEY, username);
  } catch {
    // Ignore
  }
}

export function getLastSentRecipient(): string {
  try {
    return sessionStorage.getItem(LAST_SENT_KEY) || '';
  } catch {
    return '';
  }
}
