import React, { useEffect, useState } from 'react';
import { Flag, Flame, Lock, ShieldCheck } from 'lucide-react';
import { AdBanner320x50 } from '../components/AdSlot';
import { ReportAbuseModal } from '../components/ReportAbuseModal';
import { APP_ASSETS } from '../lib/assets';
import { saveLastSentRecipient } from '../lib/storage';
import { fireCelebrationConfetti } from '../lib/confetti';

interface SendPageProps {
  username: string;
  initialPrompt: string;
  adTopScriptUrl: string;
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const QUICK_STARTERS = [
  'Honest truth:',
  'Nobody knows this, but',
  'My 2026 rating for you:',
  'Unpopular opinion:',
];

export function SendPage({
  username,
  initialPrompt,
  adTopScriptUrl,
  onNavigate,
  onToast,
}: SendPageProps) {
  const [exists, setExists] = useState<boolean | null>(null);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  const promptText =
    initialPrompt.trim() || 'Send me an unfiltered anonymous message for 2026!';

  useEffect(() => {
    let active = true;
    fetch(`/api/user?username=${encodeURIComponent(username)}`)
      .then((res) => {
        if (!active) return;
        setExists(res.ok);
      })
      .catch(() => {
        if (active) setExists(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setError('Type your anonymous message first!');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientUsername: username,
          promptUsed: promptText,
          content: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not send message.';
        setError(msg);
        onToast('error', msg);
        return;
      }
      saveLastSentRecipient(username);
      fireCelebrationConfetti();
      onNavigate(`/sent?to=${encodeURIComponent(username)}`);
    } catch {
      const msg = 'Network error while sending. Try again.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh w-full flex flex-col justify-center max-w-lg mx-auto px-4 py-6 sm:py-10 gap-5">
      {/* Live 320x50 Top Ad Script (collapses automatically if unset or blocked) */}
      <AdBanner320x50 scriptUrl={adTopScriptUrl} />

      {exists === null ? (
        <div className="card-duo p-6 space-y-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#E5E5E5]" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-32 bg-[#E5E5E5] rounded-lg" />
              <div className="h-3 w-48 bg-[#F0F0F0] rounded-lg" />
            </div>
          </div>
          <div className="h-6 w-4/5 bg-[#E5E5E5] rounded-lg" />
          <div className="h-32 w-full bg-[#F0F0F0] rounded-2xl" />
        </div>
      ) : exists === false ? (
        <div className="card-duo p-8 text-center flex flex-col items-center gap-4">
          <img
            src={APP_ASSETS.owlMascot}
            alt="Unfiltered26 mascot"
            referrerPolicy="no-referrer"
            className="w-24 h-24 object-contain"
          />
          <h1 className="font-display font-black text-2xl text-[#3C3C3C]">
            @{username} isn&apos;t claimed yet
          </h1>
          <p className="text-sm font-medium text-[#777777]">
            Want this handle for yourself? Claim it in seconds before someone else does.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="btn-duo-green min-h-[48px] px-6 py-3 rounded-2xl text-sm cursor-pointer"
          >
            Claim @{username} Now
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="card-duo overflow-hidden">
            <div className="bg-[#58CC02] px-5 py-4 flex items-center gap-3.5 border-b-2 border-[#58A700]">
              <img
                src={APP_ASSETS.owlMascot}
                alt={`@${username}`}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full bg-white p-1 border-2 border-[#58A700] object-contain shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display font-black text-lg text-white leading-tight truncate">
                  @{username}
                </p>
                <p className="text-xs font-bold text-white/90">send me anonymous messages!</p>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <p className="font-display font-extrabold text-xl text-[#3C3C3C] leading-snug">
                {promptText}
              </p>

              <div className="relative">
                <textarea
                  rows={4}
                  maxLength={500}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Write something unfiltered, kind, or hilariously honest..."
                  className="w-full rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] p-4 pb-8 text-base font-semibold text-[#3C3C3C] placeholder:text-[#A5A5A5] focus:outline-none focus:border-[#58CC02] focus:bg-white resize-none"
                />
                <span className="absolute bottom-3 right-3.5 text-xs font-bold text-[#999999] tabular-nums">
                  {content.length}/500
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => setContent((prev) => (prev ? prev : `${starter} `))}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl border-2 border-[#E5E5E5] bg-white hover:bg-[#F7F7F7] text-xs font-bold text-[#555555] cursor-pointer"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs font-bold text-[#D33131] bg-[#FFF1F1] border-2 border-[#FFCCCC] rounded-2xl px-4 py-3 leading-relaxed">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-duo-green w-full min-h-[52px] py-3.5 px-6 rounded-2xl text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Flame className="w-5 h-5" fill="currentColor" />
            <span>{submitting ? 'Sending...' : 'SEND UNFILTERED'}</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-semibold text-[#777777]">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              100% anonymous
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Safety filtered
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1 text-[#999999] hover:text-[#D33131] font-bold cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Report Abuse</span>
            </button>
          </div>
        </form>
      )}

      <ReportAbuseModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetUsername={username}
        onSubmitted={() => onToast('success', 'Abuse report submitted. Thank you.')}
      />
    </div>
  );
}
