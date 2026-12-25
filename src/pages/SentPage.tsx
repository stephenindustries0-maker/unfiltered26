import React, { useEffect } from 'react';
import { ArrowDown, CheckCircle2, RotateCcw } from 'lucide-react';
import { AdBox300x250 } from '../components/AdSlot';
import { getLastSentRecipient } from '../lib/storage';
import { fireCelebrationConfetti } from '../lib/confetti';

interface SentPageProps {
  recipientUsername: string;
  adBoxScriptUrl: string;
  onNavigate: (path: string) => void;
}

export function SentPage({
  recipientUsername,
  adBoxScriptUrl,
  onNavigate,
}: SentPageProps) {
  const targetUser = recipientUsername || getLastSentRecipient();

  useEffect(() => {
    fireCelebrationConfetti();
  }, []);

  return (
    <div className="min-h-[calc(100dvh-10rem)] max-w-lg mx-auto px-4 py-8 sm:py-12 flex flex-col justify-center text-center gap-6">
      <div className="card-duo p-7 flex flex-col items-center gap-3">
        <div className="w-16 h-16 rounded-full bg-[#EEFAD9] border-2 border-[#58CC02] flex items-center justify-center">
          <CheckCircle2 className="w-9 h-9 text-[#58CC02]" strokeWidth={2.5} />
        </div>
        <h1 className="font-display font-black text-3xl text-[#3C3C3C]">
          Sent anonymously!
        </h1>
        <p className="text-sm font-semibold text-[#777777] max-w-xs">
          {targetUser
            ? `Your unfiltered note just landed in @${targetUser}'s inbox.`
            : 'Your unfiltered note just landed safely.'}
        </p>

        {targetUser && (
          <button
            type="button"
            onClick={() => onNavigate(`/u/${encodeURIComponent(targetUser)}`)}
            className="min-h-[44px] text-xs font-extrabold text-[#1899D6] hover:underline inline-flex items-center gap-1 cursor-pointer mt-1 px-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Send another message to @{targetUser}</span>
          </button>
        )}
      </div>

      {/* Live 300x250 Display Ad Unit (collapses cleanly when unset or ad-blocked) */}
      <AdBox300x250 scriptUrl={adBoxScriptUrl} />

      <div className="space-y-2.5">
        <div className="flex items-center justify-center text-xs font-extrabold text-[#777777] gap-1">
          <ArrowDown className="w-4 h-4 animate-bounce text-[#58CC02]" />
          <span>Your turn for 2026</span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="btn-duo-green w-full min-h-[52px] py-4 px-6 rounded-2xl text-base animate-pulse cursor-pointer"
        >
          GET YOUR OWN 2026 LINK
        </button>
      </div>
    </div>
  );
}
