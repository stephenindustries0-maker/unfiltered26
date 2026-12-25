
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  Download,
  ExternalLink,
  Flame,
  Inbox,
  PencilLine,
  Share2,
} from 'lucide-react';

import {
  ALL_PROMPTS_COUNT,
  PROMPT_CATEGORIES,
  getNextUnseenPrompt,
} from '../lib/prompts';

import { buildPublicShareUrl } from '../../lib/env';

import {
  getActivePrompt,
  getSeenPromptsStorageKey,
  saveActivePrompt,
  type StoredSession,
} from '../lib/storage';

import {
  STORY_CARD_THEMES,
  renderStoryCardCanvas,
  shareOrDownloadStoryCard,
  type StoryCardTheme,
} from '../lib/storyCard';

import { fireCelebrationConfetti } from '../lib/confetti';

interface DashboardPageProps {
  session: StoredSession | null;
  siteUrl: string;
  streakCount: number;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function DashboardPage({
  session,
  siteUrl,
  streakCount,
  onNavigate,
  onToast,
}: DashboardPageProps) {
  const [selectedCatId, setSelectedCatId] = useState(PROMPT_CATEGORIES[0].id);

  const [activePrompt, setActivePrompt] = useState(() =>
    getActivePrompt(PROMPT_CATEGORIES[0].prompts[0])
  );

  const [customPrompt, setCustomPrompt] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [theme, setTheme] = useState<StoryCardTheme>(STORY_CARD_THEMES[0]);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedCategory = useMemo(
    () =>
      PROMPT_CATEGORIES.find((c) => c.id === selectedCatId) ||
      PROMPT_CATEGORIES[0],
    [selectedCatId]
  );

  useEffect(() => {
    if (!session || !canvasRef.current) return;

    renderStoryCardCanvas({
      canvas: canvasRef.current,
      username: session.username,
      prompt: activePrompt,
      siteUrl,
      categoryLabel: selectedCategory.name,
      theme,
    });
  }, [session, activePrompt, siteUrl, selectedCategory.name, theme]);

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="card-duo p-8 flex flex-col items-center gap-4">
          <h1 className="font-display font-black text-3xl text-[#3C3C3C]">
            Claim your link first
          </h1>

          <p className="text-sm font-medium text-[#777777] max-w-sm">
            Pick a username on the home page to unlock the 8-category Prompt
            Studio and live 9:16 Story Card Generator.
          </p>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="btn-duo-green min-h-[48px] px-6 py-3 rounded-2xl text-sm cursor-pointer"
          >
            Claim My 2026 Link
          </button>
        </div>
      </div>
    );
  }

  const shareUrlDisplay = buildPublicShareUrl(siteUrl, session.username);

  const shareUrlWithPrompt = buildPublicShareUrl(
    siteUrl,
    session.username,
    activePrompt
  );

  const previewPath = `/u/${encodeURIComponent(
    session.username
  )}?prompt=${encodeURIComponent(activePrompt)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrlWithPrompt);
    } catch {
      const el = document.createElement('textarea');

      el.value = shareUrlWithPrompt;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      el.remove();
    }

    setCopied(true);
    fireCelebrationConfetti();

    onToast('success', 'Link copied with your active prompt!');

    setTimeout(() => setCopied(false), 2000);
  };

  const handleSelectPrompt = (text: string) => {
    setActivePrompt(text);
    saveActivePrompt(text);
    setShowCustomInput(false);
  };

  const handleShuffle = () => {
    const next = getNextUnseenPrompt(
      selectedCategory,
      getSeenPromptsStorageKey()
    );

    setActivePrompt(next);
    saveActivePrompt(next);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = customPrompt.trim();

    if (!trimmed) return;

    handleSelectPrompt(trimmed.slice(0, 160));

    setCustomPrompt('');

    onToast('info', 'Custom prompt applied to your Story Card.');
  };

  const handleExportCard = async () => {
    if (!canvasRef.current) return;

    setExporting(true);

    try {
      const outcome = await shareOrDownloadStoryCard(
        canvasRef.current,
        `unfiltered26-${session.username}-${theme.id}.png`,
        `Send me an unfiltered message for 2026: ${shareUrlWithPrompt}`
      );

      fireCelebrationConfetti();

      onToast(
        'success',
        outcome === 'shared'
          ? 'Story card shared!'
          : 'Saved 1080×1920 Story Card PNG.'
      );
    } catch {
      onToast('error', 'Could not render story card PNG.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">

      {/* Anonymous Link */}
      <section className="card-duo p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#777777]">
            Your live anonymous link
          </p>

          <h1 className="font-display font-black text-xl sm:text-2xl text-[#3C3C3C] break-all">
            {shareUrlDisplay}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-duo-green min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4" strokeWidth={3} />
            ) : (
              <Copy className="w-4 h-4" />
            )}

            <span>{copied ? 'Copied!' : 'Copy Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(previewPath)}
            className="btn-duo-white min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open Send Page</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/inbox')}
            className="btn-duo-white min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Inbox className="w-4 h-4" />
            <span>Inbox</span>
          </button>
        </div>
      </section>

      {/* Dashboard Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Prompt Studio */}
        <section className="lg:col-span-7 xl:col-span-8 card-duo p-5 sm:p-6 space-y-5">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-black text-2xl text-[#3C3C3C]">
                Prompt Studio
              </h2>

              <p className="text-xs font-semibold text-[#777777]">
                8 categories · {ALL_PROMPTS_COUNT} ready-to-share prompts
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShuffle}
                className="btn-duo-gold min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>Shuffle Dice</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCustomInput((v) => !v)}
                className="btn-duo-white min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <PencilLine className="w-4 h-4" />
                <span>Custom</span>
              </button>
            </div>
          </div>

          {/* Custom Prompt */}
          {showCustomInput && (
            <form
              onSubmit={handleSaveCustom}
              className="rounded-2xl bg-[#F7F7F7] border-2 border-[#E5E5E5] p-3.5 flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                maxLength={160}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Write your own question for 2026..."
                className="flex-1 min-h-[44px] rounded-xl border-2 border-[#E5E5E5] bg-white px-4 py-2 text-sm font-semibold text-[#3C3C3C] focus:outline-none focus:border-[#58CC02]"
              />

              <button
                type="submit"
                className="btn-duo-green min-h-[44px] px-5 py-2 rounded-xl text-sm whitespace-nowrap cursor-pointer"
              >
                Use Prompt
              </button>
            </form>
          )}

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {PROMPT_CATEGORIES.map((cat) => {
              const active = cat.id === selectedCategory.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-2xl border-2 text-xs sm:text-sm font-display font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-white border-b-4'
                      : 'bg-[#F7F7F7] text-[#555555] border-[#E5E5E5] hover:bg-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: cat.color,
                          borderColor: cat.darkColor,
                        }
                      : undefined
                  }
                >
                  <span className="mr-1.5" aria-hidden="true">
                    {cat.emoji}
                  </span>

                  <span>{cat.shortName}</span>
                </button>
              );
            })}
          </div>

          {/* Prompt Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[620px] overflow-y-auto pr-1">
            {selectedCategory.prompts.map((prompt) => {
              const isSelected = prompt === activePrompt;

              return (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSelectPrompt(prompt)}
                  className={`min-h-[72px] text-left rounded-2xl border-2 p-4 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-[#58CC02] bg-[#F7FDF0] border-b-4'
                      : 'border-[#E5E5E5] bg-white hover:bg-[#F7F7F7]'
                  }`}
                >
                  <span className="font-display font-bold text-sm text-[#3C3C3C] leading-snug">
                    {prompt}
                  </span>

                  <span
                    className={`text-xs font-extrabold ${
                      isSelected ? 'text-[#58A700]' : 'text-[#999999]'
                    }`}
                  >
                    {isSelected ? 'Active on card' : 'Tap to preview'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Story Card Generator */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-20">

          <div className="card-duo p-5 space-y-4">

            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-black text-lg text-[#3C3C3C]">
                Live 9:16 Story Card
              </h2>

              <span className="text-xs font-extrabold text-[#E5A400] inline-flex items-center gap-1 tabular-nums">
                <Flame
                  className="w-4 h-4 text-[#FF9600]"
                  fill="currentColor"
                />
                {streakCount}d streak
              </span>
            </div>

            {/* Story Card Canvas */}
            <div className="mx-auto w-full max-w-[240px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#E5E5E5] bg-[#F7F7F7]">
              <canvas
                ref={canvasRef}
                className="w-full h-full block object-contain"
              />
            </div>

            {/* Themes */}
            <div className="grid grid-cols-2 gap-2">
              {STORY_CARD_THEMES.map((item) => {
                const active = item.id === theme.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border-2 text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 ${
                      active
                        ? 'border-[#3C3C3C] bg-[#F7F7F7] text-[#3C3C3C]'
                        : 'border-[#E5E5E5] bg-white text-[#777777] hover:text-[#3C3C3C]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full inline-block border border-black/10 shrink-0"
                      style={{ backgroundColor: item.bgTop }}
                    />

                    <span className="truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Export Buttons */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleExportCard}
                disabled={exporting}
                className="btn-duo-green w-full min-h-[48px] py-3 rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Share2 className="w-4 h-4" />

                <span>
                  {exporting ? 'Rendering...' : 'Share / Download Card'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportCard}
                disabled={exporting}
                className="btn-duo-white w-full min-h-[44px] py-2.5 rounded-2xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>Save 1080×1920 PNG</span>
              </button>
            </div>
          </div>

        </aside>
      </div>
    </div>
  );
}
