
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

type SharePlatform =
  | 'whatsapp'
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'x'
  | 'telegram';

function BrandLogo({ platform }: { platform: SharePlatform }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': true as const,
  };

  switch (platform) {
    case 'whatsapp':
      return (
        <svg {...common}>
          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.08 0C5.5 0 .15 5.35.15 11.93c0 2.1.55 4.15 1.6 5.96L0 24l6.27-1.64a11.9 11.9 0 0 0 5.8 1.48h.01c6.57 0 11.92-5.35 11.92-11.93 0-3.19-1.24-6.18-3.48-8.43ZM12.08 21.8a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.72.97.99-3.63-.24-.37a9.85 9.85 0 1 1 8.38 4.62Zm5.41-7.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.5 1.7.64.72.23 1.37.2 1.88.12.57-.08 1.75-.72 2-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z" />
        </svg>
      );

    case 'instagram':
      return (
        <svg {...common}>
          <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.5-3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5Z" />
        </svg>
      );

    case 'tiktok':
      return (
        <svg {...common}>
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.55v13.67a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6.05.9.14V9.28a6.5 6.5 0 1 0 5.55 6.43V8.76a8.3 8.3 0 0 0 4.84 1.55V6.77c-.36 0-.72-.03-1.07-.08Z" />
        </svg>
      );

    case 'facebook':
      return (
        <svg {...common}>
          <path d="M13.5 22v-8.2h2.76l.41-3.2H13.5V8.56c0-.93.26-1.56 1.6-1.56h1.7V4.14A22.5 22.5 0 0 0 14.32 4c-2.46 0-4.15 1.5-4.15 4.26v2.34H7.38v3.2h2.79V22h3.33Z" />
        </svg>
      );

    case 'x':
      return (
        <svg {...common}>
          <path d="M18.9 2H22l-6.78 7.75L23.2 22h-6.25l-4.9-7.62L5.38 22H2.25l7.25-8.29L1.8 2h6.4l4.43 6.96L18.9 2Zm-1.1 18h1.73L7.28 3.9H5.43L17.8 20Z" />
        </svg>
      );

    case 'telegram':
      return (
        <svg {...common}>
          <path d="M22.5 2.2 19.1 21c-.25 1.33-.96 1.66-1.94 1.03l-5.36-3.95-2.59 2.5c-.29.29-.53.53-1.09.53l.38-5.45 9.92-8.96c.43-.38-.1-.6-.67-.22L5.49 14.3.2 12.65c-1.15-.36-1.17-1.15.24-1.71L21.1 2.98c.96-.35 1.8.23 1.4-.78Z" />
        </svg>
      );
  }
}

const SHARE_PLATFORMS: {
  id: SharePlatform;
  label: string;
  className: string;
}[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    className: 'bg-[#25D366] text-white hover:bg-[#1DA851]',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    className: 'bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#FCAF45] text-white',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    className: 'bg-[#111111] text-white hover:bg-black',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    className: 'bg-[#1877F2] text-white hover:bg-[#1264CF]',
  },
  {
    id: 'x',
    label: 'X',
    className: 'bg-[#111111] text-white hover:bg-black',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    className: 'bg-[#229ED9] text-white hover:bg-[#168CC5]',
  },
];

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
  const [sharingPlatform, setSharingPlatform] = useState<SharePlatform | null>(null);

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

  const shareMessage = `Send me an unfiltered message for 2026!\n\n${shareUrlWithPrompt}`;

  const downloadStoryCard = () => {
    if (!canvasRef.current) return;

    const link = document.createElement('a');
    link.download = `unfiltered26-${session.username}-${theme.id}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const getStoryCardFile = async () => {
    if (!canvasRef.current) {
      throw new Error('Story card is not ready.');
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvasRef.current!.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Could not create story card image.'));
      }, 'image/png');
    });

    return new File(
      [blob],
      `unfiltered26-${session.username}-${theme.id}.png`,
      { type: 'image/png' }
    );
  };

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

  const openShareUrl = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handlePlatformShare = async (platform: SharePlatform) => {
    if (!canvasRef.current || sharingPlatform) return;

    setSharingPlatform(platform);

    try {
      if (platform === 'whatsapp') {
        downloadStoryCard();
        openShareUrl(
          `https://wa.me/?text=${encodeURIComponent(shareMessage)}`
        );
        onToast(
          'success',
          'Your Story Card is downloading. WhatsApp is opening with your link.'
        );
        return;
      }

      if (platform === 'facebook') {
        openShareUrl(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
            shareUrlWithPrompt
          )}`
        );
        onToast('success', 'Facebook sharing page opened.');
        return;
      }

      if (platform === 'x') {
        openShareUrl(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(
            'Send me an unfiltered message for 2026!'
          )}&url=${encodeURIComponent(shareUrlWithPrompt)}`
        );
        onToast('success', 'X post composer opened.');
        return;
      }

      if (platform === 'telegram') {
        openShareUrl(
          `https://t.me/share/url?url=${encodeURIComponent(
            shareUrlWithPrompt
          )}&text=${encodeURIComponent(
            'Send me an unfiltered message for 2026!'
          )}`
        );
        onToast('success', 'Telegram sharing opened.');
        return;
      }

      // Instagram and TikTok: share the actual image through the
      // device's native share sheet when file sharing is supported.
      const file = await getStoryCardFile();

      const shareData: ShareData = {
        files: [file],
        title: 'My Unfiltered26 Story Card',
        text: shareMessage,
      };

      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share(shareData);
        onToast(
          'success',
          'Choose Instagram or TikTok from your device share menu.'
        );
      } else {
        downloadStoryCard();

        if (platform === 'instagram') {
          openShareUrl('https://www.instagram.com/');
        } else {
          openShareUrl('https://www.tiktok.com/upload');
        }

        onToast(
          'info',
          `Your Story Card is downloading. Upload it in ${platform === 'instagram' ? 'Instagram' : 'TikTok'}.`
        );
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return;
      }

      onToast(
        'error',
        'Sharing could not start. Try downloading the Story Card instead.'
      );
    } finally {
      setSharingPlatform(null);
    }
  };

  const handleExportCard = async () => {
    if (!canvasRef.current || exporting) return;

    setExporting(true);

    try {
      const outcome = await shareOrDownloadStoryCard(
        canvasRef.current,
        `unfiltered26-${session.username}-${theme.id}.png`,
        shareMessage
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
                disabled={exporting || !!sharingPlatform}
                className="btn-duo-green w-full min-h-[48px] py-3 rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Share2 className="w-4 h-4" />
                <span>
                  {exporting ? 'Rendering...' : 'Share / Download Card'}
                </span>
              </button>

              <button
                type="button"
                onClick={downloadStoryCard}
                disabled={exporting || !!sharingPlatform}
                className="btn-duo-white w-full min-h-[44px] py-2.5 rounded-2xl text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>Save 1080×1920 PNG</span>
              </button>
            </div>

            {/* Social Sharing */}
            <div className="border-t-2 border-[#F0F0F0] pt-4 space-y-3">
              <div>
                <h3 className="font-display font-black text-base text-[#3C3C3C]">
                  Share Unfiltered26
                </h3>
                <p className="text-xs text-[#777777] font-medium mt-1">
                  Take your Story Card to your favourite platform.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SHARE_PLATFORMS.map((platform) => (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => handlePlatformShare(platform.id)}
                    disabled={!!sharingPlatform || exporting}
                    className={`min-h-[46px] px-3 py-2 rounded-xl flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer transition-all disabled:opacity-50 disabled:cursor-wait ${platform.className}`}
                  >
                    <BrandLogo platform={platform.id} />
                    <span>
                      {sharingPlatform === platform.id
                        ? 'Opening...'
                        : platform.label}
                    </span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={handleCopy}
                  className="col-span-2 min-h-[46px] px-3 py-2 rounded-xl flex items-center justify-center gap-2 text-xs font-extrabold border-2 border-[#E5E5E5] bg-white text-[#3C3C3C] hover:bg-[#F7F7F7] cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
                </button>
              </div>

              <p className="text-[10px] leading-relaxed text-[#999999] text-center">
                Some platforms require you to finish uploading or publishing
                inside their app. Instagram and TikTok use your device's
                sharing options when available.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
