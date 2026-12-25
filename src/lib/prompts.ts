import catalogData from '../../data/prompts.json';
import type { PromptCategory, PromptsCatalog } from './types';

export const PROMPTS_CATALOG = catalogData as PromptsCatalog;

export const PROMPT_CATEGORIES: PromptCategory[] = PROMPTS_CATALOG.categories;

export const ALL_PROMPTS_COUNT = PROMPT_CATEGORIES.reduce(
  (sum, cat) => sum + cat.prompts.length,
  0
);

export function getNextUnseenPrompt(
  category: PromptCategory,
  seenKey: string
): string {
  let seen: string[] = [];
  try {
    const raw = localStorage.getItem(seenKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) seen = parsed;
    }
  } catch {
    seen = [];
  }

  let available = category.prompts.filter((p) => !seen.includes(p));
  if (available.length === 0) {
    // Reset seen list for this category once exhausted
    seen = seen.filter((p) => !category.prompts.includes(p));
    available = [...category.prompts];
  }

  const pick = available[Math.floor(Math.random() * available.length)];
  try {
    localStorage.setItem(seenKey, JSON.stringify([...seen, pick]));
  } catch {
    // Ignore storage quota errors
  }
  return pick;
}
