export interface PromptCategory {
  id: string;
  name: string;
  shortName: string;
  color: string;
  darkColor: string;
  emoji: string;
  prompts: string[];
}

export interface PromptsCatalog {
  version: string;
  targetTotal: number;
  categories: PromptCategory[];
}

export interface PublicAppConfig {
  siteUrl: string;
  apkUrl: string;
  adTopScriptUrl: string;
  adBoxScriptUrl: string;
  aiConfigured: boolean;
  apkRewardRequired: boolean;
  envReady: boolean;
}

export interface UserProfile {
  username: string;
  streakCount: number;
  lastActiveDate: string;
  createdAt: string;
  isFrozen: boolean;
  daysSinceActive: number;
}

export interface InboxMessage {
  id: string;
  recipientUsername: string;
  promptUsed: string;
  content: string;
  hintDevice: string | null;
  hintLocation: string | null;
  hintTimeStreak: string | null;
  hintAiClue: string | null;
  unlockedTier: number;
  isSystemBot: boolean;
  createdAt: string;
}

export interface InboxResponse {
  user: UserProfile;
  messages: InboxMessage[];
  blockedCount: number;
  totalReceived: number;
  aiConfigured: boolean;
  apkRewardRequired: boolean;
}
