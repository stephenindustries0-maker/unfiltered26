
import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  LockOpen,
  Share2,
  XCircle,
  Loader2,
  Smartphone,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { APP_ASSETS } from '../lib/assets';
import { getSiteDisplayHost } from '../../lib/env';
import { saveStoredSession, type StoredSession } from '../lib/storage';
import { PROMPT_CATEGORIES } from '../lib/prompts';
import { fireCelebrationConfetti } from '../lib/confetti';

interface HomePageProps {
  session: StoredSession | null;
  siteUrl: string;
  onSessionChange: (session: StoredSession) => void;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PREVIEW_THEMES = [
  { label: 'Green', bg: 'bg-[#58CC02]', border: 'border-[#58A700]' },
  { label: 'Violet', bg: 'bg-[#CE82FF]', border: 'border-[#A560E8]' },
  { label: 'Roast', bg: 'bg-[#FF4B4B]', border: 'border-[#D33131]' },
];

export function HomePage({
  session,
  siteUrl,
  onSessionChange,
  onNavigate,
  onToast,
}: HomePageProps) {
  const [username, setUsername] = useState('');
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<{
    available: boolean;
    reason: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [previewThemeIdx, setPreviewThemeIdx] = useState(0);

  const cleaned = username.trim().toLowerCase().replace(/^@+/, '');
  const displayHost = getSiteDisplayHost(siteUrl);
  const activePreviewTheme = PREVIEW_THEMES[previewThemeIdx];
  const samplePrompt = PROMPT_CATEGORIES[0].prompts[1];

  useEffect(() => {
    setSubmitError('');

    if (!cleaned) {
      setAvailability(null);
      return;
    }

    if (!/^[a-z][a-z0-9_]{2,19}$/.test(cleaned)) {
      setAvailability({
        available: false,
        reason:
          'Use 3-20 characters. Start with a letter; use letters, numbers, or underscores only.',
      });
      return;
    }

    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setChecking(true);

      try {
        const res = await fetch(
          `/api/check-username?username=${encodeURIComponent(cleaned)}`,
          { signal: controller.signal }
        );

        const data = await res.json();

        setAvailability({
          available: Boolean(data.available),
          reason: data.reason || '',
        });
      } catch {
        // Ignore aborted requests.
      } finally {
        setChecking(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cleaned]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!/^[a-z][a-z0-9_]{2,19}$/.test(cleaned) || !availability?.available) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      const res = await fetch('/api/claim-username', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleaned }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || 'Could not claim username.';
        setSubmitError(msg);
        onToast('error', msg);
        return;
      }

      const nextSession: StoredSession = {
        username: data.username,
        secretToken: data.secret_token,
        streakCount: data.user?.streakCount ?? 1,
      };

      saveStoredSession(nextSession);
      onSessionChange(nextSession);
      fireCelebrationConfetti();

      onToast(
        'success',
        `Claimed @${data.username}! Share your first story card.`
      );
      onNavigate('/dashboard');
    } catch {
      const msg = 'Network error. Please try again.';
      setSubmitError(msg);
      onToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 sm:pt-10 lg:pt-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex items-center gap-3.5">
            <img
              src={APP_ASSETS.owlMascot}
              alt="Unfiltered26 green owl mascot"
              referrerPolicy="no-referrer"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border-2 border-[#E5E5E5] p-1 object-contain shrink-0"
            />

            <h1 className="font-display font-black text-3xl sm:text-5xl text-[#3C3C3C] leading-[1.06] tracking-tight text-balance">
              Get unfiltered anonymous confessions for 2026.
            </h1>
          </div>

          <p className="text-sm sm:text-lg font-medium text-[#777777] max-w-xl leading-relaxed">
            Zero emails, zero passwords. Claim your username, post a 9:16 story
            card on WhatsApp Status, Instagram, or TikTok, and receive anonymous
            confessions directly in your inbox.
          </p>

          {session ? (
            <div className="card-duo p-5 sm:p-6 flex flex-col gap-4 max-w-xl">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#777777]">
                    Active inbox handle
                  </p>
                  <p className="font-display font-black text-2xl text-[#3C3C3C] truncate">
                    @{session.username}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-sm font-display font-extrabold text-[#E5A400] tabular-nums shrink-0">
                  <Flame
                    className="w-5 h-5 text-[#FF9600]"
                    fill="currentColor"
                  />
                  <span>{session.streakCount ?? 1}d</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="btn-duo-green min-h-[48px] py-3 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Open Prompt Studio</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={3} />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/inbox')}
                  className="btn-duo-purple min-h-[48px] py-3 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Read My Inbox</span>
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleClaim}
              className="card-duo p-5 sm:p-6 flex flex-col gap-4 max-w-xl"
            >
              <label
                htmlFor="claim-username"
                className="font-display font-extrabold text-sm text-[#3C3C3C]"
              >
                Choose your unique link handle
              </label>

              <div className="flex items-center rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] px-3 sm:px-4 min-h-[52px] focus-within:border-[#58CC02] focus-within:bg-white transition-colors overflow-hidden">
                <span className="font-bold text-[#777777] text-xs sm:text-sm select-none whitespace-nowrap shrink-0">
                  {displayHost}/u/
                </span>

                <input
                  id="claim-username"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={20}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="yourname"
                  className="w-full min-w-0 bg-transparent font-display font-extrabold text-base text-[#3C3C3C] placeholder:text-[#B0B0B0] focus:outline-none py-2.5"
                />

                {checking && (
                  <Loader2 className="w-4 h-4 text-[#777777] animate-spin shrink-0 ml-2" />
                )}

                {!checking && availability?.available && (
                  <CheckCircle2 className="w-5 h-5 text-[#58CC02] shrink-0 ml-2" />
                )}

                {!checking && availability && !availability.available && (
                  <XCircle className="w-5 h-5 text-[#FF4B4B] shrink-0 ml-2" />
                )}
              </div>

              {availability && (
                <p
                  className={`text-xs font-bold -mt-2 ${
                    availability.available
                      ? 'text-[#58A700]'
                      : 'text-[#D33131]'
                  }`}
                >
                  {availability.reason}
                </p>
              )}

              {submitError && (
                <p className="text-xs font-bold text-[#D33131] bg-[#FFF1F1] border-2 border-[#FFCCCC] rounded-xl px-3 py-2">
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  !availability?.available ||
                  submitting ||
                  !/^[a-z][a-z0-9_]{2,19}$/.test(cleaned)
                }
                className="btn-duo-green w-full min-h-[52px] py-3.5 px-6 rounded-2xl text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>
                  {submitting ? 'Claiming Link...' : 'CLAIM MY 2026 LINK'}
                </span>
                <ArrowRight className="w-5 h-5" strokeWidth={3} />
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#777777]">
                <span>Protected by silent ownership token</span>
              </div>
            </form>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="card-duo p-4 sm:p-5 bg-white space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#777777]">
                Story Card Preview
              </span>

              <div className="flex items-center gap-1.5">
                {PREVIEW_THEMES.map((item, idx) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => setPreviewThemeIdx(idx)}
                    className={`min-h-[36px] px-2.5 rounded-xl border-2 text-xs font-bold cursor-pointer transition-colors ${
                      previewThemeIdx === idx
                        ? 'border-[#3C3C3C] bg-[#F7F7F7] text-[#3C3C3C]'
                        : 'border-[#E5E5E5] bg-white text-[#777777]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`rounded-3xl p-6 text-center border-2 border-b-[5px] transition-colors ${activePreviewTheme.bg} ${activePreviewTheme.border}`}
            >
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-white/90">
                Unfiltered26 Â· 2026 Recap
              </p>

              <div className="mt-3 bg-white rounded-2xl border-2 border-[#E5E5E5] p-5 text-[#3C3C3C]">
                <p className="font-display font-black text-lg sm:text-xl leading-snug">
                  {samplePrompt}
                </p>
              </div>

              <p className="mt-3 text-xs font-bold text-white/90">
                {displayHost}/u/{cleaned || session?.username || 'you'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                {
                  label: 'Device',
                  icon: Smartphone,
                  color: 'text-[#58A700]',
                  bg: 'bg-[#EEFAD9]',
                },
                {
                  label: 'City & Time',
                  icon: MapPin,
                  color: 'text-[#A560E8]',
                  bg: 'bg-[#F6ECFF]',
                },
                {
                  label: 'AI Clue',
                  icon: Sparkles,
                  color: 'text-[#E5A400]',
                  bg: 'bg-[#FFF8DF]',
                },
              ].map((chest) => {
                const Icon = chest.icon;

                return (
                  <div
                    key={chest.label}
                    className={`rounded-2xl p-3 text-center flex flex-col items-center gap-1 border border-[#E5E5E5] ${chest.bg}`}
                  >
                    <Icon className={`w-4 h-4 ${chest.color}`} />
                    <span className="font-display font-extrabold text-[11px] text-[#3C3C3C]">
                      {chest.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            step: '1',
            title: 'Pick a viral prompt',
            body: 'Swipe through 8 categories â€” 2026 Recap, Campus, Crush, Brutal Roasts, Secrets, Vibes, Squad Check, and Trends â€” or write your own.',
            color: '#58CC02',
            bg: 'bg-[#EEFAD9]',
            icon: Share2,
          },
          {
            step: '2',
            title: 'Share your 9:16 card',
            body: 'Download or share a crisp 1080Ã—1920 image card straight to WhatsApp Status, Instagram Stories, and TikTok.',
            color: '#A560E8',
            bg: 'bg-[#F6ECFF]',
            icon: Flame,
          },
          {
            step: '3',
            title: 'Discover the clues',
            body: 'Explore mystery sender clues, including device details, city information, message streaks, and Detective Owl AI insights.',
            color: '#E5A400',
            bg: 'bg-[#FFF8DF]',
            icon: LockOpen,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.step}
              className="card-duo p-6 flex flex-col gap-3"
            >
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center ${item.bg}`}
                style={{ color: item.color }}
              >
                <Icon className="w-5 h-5" strokeWidth={2.6} />
              </div>

              <h2 className="font-display font-black text-xl text-[#3C3C3C]">
                {item.step}. {item.title}
              </h2>

              <p className="text-sm font-medium text-[#777777] leading-relaxed">
                {item.body}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}


