import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Eye,
  Flag,
  RefreshCw,
  Share2,
  Snowflake,
  LockOpen,
  LogOut,
  CheckCircle2,
  Download,
} from 'lucide-react';
import type { InboxMessage, InboxResponse, UserProfile } from '../lib/types';
import { clearStoredSession, type StoredSession } from '../lib/storage';
import { APP_ASSETS } from '../lib/assets';
import { HintUnlockModal } from '../components/HintUnlockModal';
import { StoryCardModal } from '../components/StoryCardModal';
import { ReportAbuseModal } from '../components/ReportAbuseModal';
import { QrTransferCard } from '../components/QrTransferCard';

interface InboxPageProps {
  session: StoredSession | null;
  siteUrl: string;
  apkUrl: string;
  onNavigate: (path: string) => void;
  onStreakUpdate: (streakCount: number, isFrozen: boolean) => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function InboxPage({
  session,
  siteUrl,
  apkUrl,
  onNavigate,
  onStreakUpdate,
  onLogout,
  onToast,
}: InboxPageProps) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [blockedCount, setBlockedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedHintMsg, setSelectedHintMsg] = useState<InboxMessage | null>(null);
  const [selectedReplyMsg, setSelectedReplyMsg] = useState<InboxMessage | null>(null);
  const [reportTargetMsg, setReportTargetMsg] = useState<InboxMessage | null>(null);
  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(
        `/api/inbox?username=${encodeURIComponent(session.username)}`,
        {
          headers: { Authorization: `Bearer ${session.secretToken}` },
        }
      );
      const data = (await res.json()) as InboxResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not load inbox.');
        return;
      }
      setUser(data.user);
      setMessages(data.messages);
      setBlockedCount(data.blockedCount);
      onStreakUpdate(data.user.streakCount, data.user.isFrozen);
    } catch {
      setError('Could not connect to server.');
    } finally {
      setLoading(false);
    }
  }, [session, onStreakUpdate]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="card-duo p-8 flex flex-col items-center gap-4">
          <img
            src={APP_ASSETS.owlMascot}
            alt="Unfiltered26 owl mascot"
            referrerPolicy="no-referrer"
            className="w-24 h-24 object-contain"
          />
          <h1 className="font-display font-black text-3xl text-[#3C3C3C]">
            Your private inbox
          </h1>
          <p className="text-sm font-medium text-[#777777] max-w-sm">
            Claim a username first. Your silent ownership token keeps your anonymous messages
            private to your browser and synced Android app.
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

  const humanMessageCount = messages.filter((m) => !m.isSystemBot).length;

  const handleBlock = async (messageId: string) => {
    try {
      const res = await fetch('/api/block-sender', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.secretToken}`,
        },
        body: JSON.stringify({ username: session.username, messageId }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
        setBlockedCount(data.blockedCount ?? blockedCount + 1);
        setConfirmBlockId(null);
        onToast('success', 'Sender blocked and hidden from your inbox.');
      } else {
        onToast('error', data.error || 'Could not block sender.');
      }
    } catch {
      onToast('error', 'Network error while blocking sender.');
    }
  };

  const handleSignOut = () => {
    clearStoredSession();
    onLogout();
    onNavigate('/');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-3xl text-[#3C3C3C]">
            @{session.username}&apos;s Inbox
          </h1>
          <p className="text-xs font-semibold text-[#777777] mt-0.5 tabular-nums">
            {humanMessageCount} anonymous {humanMessageCount === 1 ? 'note' : 'notes'} ·{' '}
            {blockedCount} blocked
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadInbox}
            className="btn-duo-white min-h-[44px] px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="btn-duo-white min-h-[44px] px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 text-[#777777] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Handle</span>
          </button>
        </div>
      </div>

      {/* Top Desktop Split: Streak Card + QR Transfer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 flex">
          {user?.isFrozen ? (
            <section className="w-full rounded-3xl border-2 border-[#1CB0F6] border-b-[5px] bg-[#EBF7FF] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#1CB0F6] flex items-center justify-center shrink-0">
                  <Snowflake className="w-6 h-6 text-[#1CB0F6]" />
                </div>
                <div>
                  <h2 className="font-display font-black text-xl text-[#3C3C3C]">
                    Streak Frozen! Watch 2 Video Ads to Repair
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#1899D6] mt-0.5">
                    Restore your {user.streakCount}-day streak inside the Unfiltered26 Android app.
                  </p>
                </div>
              </div>
              {apkUrl ? (
                <a
                  href={apkUrl}
                  download="Unfiltered26.apk"
                  className="btn-duo-gold min-h-[44px] px-5 py-2.5 rounded-2xl text-sm inline-flex items-center justify-center gap-2 self-start"
                >
                  <Download className="w-4 h-4" />
                  <span>Open Android APK to Repair</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/download')}
                  className="btn-duo-gold min-h-[44px] px-5 py-2.5 rounded-2xl text-sm inline-flex items-center justify-center gap-2 self-start cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>View APK Status</span>
                </button>
              )}
            </section>
          ) : (
            <section className="w-full card-duo p-5 flex items-center justify-between gap-4 bg-white">
              <div className="flex items-center gap-3.5">
                <img
                  src={APP_ASSETS.streakFlame}
                  alt="Streak flame badge"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div>
                  <p className="font-display font-black text-lg text-[#3C3C3C] tabular-nums">
                    {user?.streakCount ?? session.streakCount ?? 1}-day streak active
                  </p>
                  <p className="text-xs font-medium text-[#777777]">
                    Share a story card daily to keep your flame alive.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="btn-duo-green min-h-[44px] px-4 py-2 rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Share Card
              </button>
            </section>
          )}
        </div>

        <div className="lg:col-span-6">
          <QrTransferCard
            username={session.username}
            secretToken={session.secretToken}
            apkUrl={apkUrl}
            onNavigateDownload={() => onNavigate('/download')}
            compact
          />
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border-2 border-[#FFCCCC] bg-[#FFF1F1] p-4 text-sm font-bold text-[#D33131]">
          {error}
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && messages.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="card-duo p-6 space-y-3 animate-pulse">
              <div className="h-3 w-36 bg-[#E5E5E5] rounded-md" />
              <div className="h-4 w-56 bg-[#F0F0F0] rounded-md" />
              <div className="h-14 w-full bg-[#F0F0F0] rounded-xl" />
              <div className="flex gap-2">
                <div className="h-10 w-40 bg-[#E5E5E5] rounded-xl" />
                <div className="h-10 w-32 bg-[#F0F0F0] rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : messages.length === 0 ? (
        <div className="card-duo p-10 text-center space-y-4">
          <h2 className="font-display font-black text-2xl text-[#3C3C3C]">
            No messages yet
          </h2>
          <p className="text-sm font-medium text-[#777777] max-w-sm mx-auto">
            Post your 9:16 story card on WhatsApp Status, Instagram Stories, or TikTok to bring
            real anonymous confessions into your inbox.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="btn-duo-green min-h-[48px] px-6 py-3 rounded-2xl text-sm cursor-pointer"
          >
            Open Prompt Studio
          </button>
        </div>
      ) : (
        <>
          {/* Distinct Empty State Reminder when only the initial bot welcome message exists */}
          {humanMessageCount === 0 && (
            <div className="rounded-2xl border-2 border-[#E5E5E5] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-semibold text-[#555555]">
                Waiting for your first real anonymous confession! Share your Story Card link to
                start receiving messages below.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="btn-duo-green min-h-[44px] px-4 py-2 rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Create Story Card
              </button>
            </div>
          )}

          {/* Responsive 2-Column Message Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {messages.map((msg) => (
              <article key={msg.id} className="card-duo p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#777777]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={msg.isSystemBot ? 'text-[#58A700]' : 'text-[#A560E8]'}>
                        {msg.isSystemBot ? 'Unfiltered26 Bot' : 'Anonymous'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(msg.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{msg.unlockedTier}/3 clues</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {!msg.isSystemBot && (
                        <button
                          type="button"
                          onClick={() => setReportTargetMsg(msg)}
                          aria-label="Report message"
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#999999] hover:text-[#D33131] cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {confirmBlockId === msg.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleBlock(msg.id)}
                            className="text-[#D33131] font-extrabold hover:underline cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmBlockId(null)}
                            className="text-[#777777] hover:underline cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmBlockId(msg.id)}
                          className="min-h-[36px] inline-flex items-center gap-1 text-[#999999] hover:text-[#D33131] transition-colors cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>{msg.isSystemBot ? 'Dismiss' : 'Block'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-[#777777] italic">
                    Prompt: {msg.promptUsed}
                  </p>

                  <p className="font-display font-extrabold text-lg sm:text-xl text-[#3C3C3C] leading-snug">
                    {msg.content}
                  </p>

                  {msg.unlockedTier > 0 && (
                    <div className="rounded-2xl bg-[#F7FDF0] border-2 border-[#C8ED99] p-3.5 space-y-1.5 text-xs font-bold text-[#3C3C3C]">
                      {msg.hintDevice && (
                        <p className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#58CC02] shrink-0" />
                          <span>Device: {msg.hintDevice}</span>
                        </p>
                      )}
                      {msg.hintLocation && (
                        <p className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#A560E8] shrink-0" />
                          <span>
                            {msg.hintLocation} · {msg.hintTimeStreak}
                          </span>
                        </p>
                      )}
                      {msg.hintAiClue && (
                        <p className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-[#E5A400] shrink-0 mt-0.5" />
                          <span>Detective Owl: {msg.hintAiClue}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedHintMsg(msg)}
                    className="btn-duo-purple min-h-[44px] px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer flex-1 justify-center whitespace-nowrap"
                  >
                    {msg.unlockedTier >= 3 ? (
                      <>
                        <LockOpen className="w-3.5 h-3.5" />
                        <span>View Clues</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Unlock Hints</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedReplyMsg(msg)}
                    className="btn-duo-green min-h-[44px] px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer flex-1 justify-center whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Reply Card</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <HintUnlockModal
        open={Boolean(selectedHintMsg)}
        onClose={() => setSelectedHintMsg(null)}
        message={selectedHintMsg}
        username={session.username}
        secretToken={session.secretToken}
        apkUrl={apkUrl}
        onNavigateDownload={() => onNavigate('/download')}
      />

      <StoryCardModal
        open={Boolean(selectedReplyMsg)}
        onClose={() => setSelectedReplyMsg(null)}
        username={session.username}
        prompt={selectedReplyMsg?.promptUsed || ''}
        siteUrl={siteUrl}
        replyMessage={selectedReplyMsg?.content}
        onError={(m) => onToast('error', m)}
      />

      <ReportAbuseModal
        open={Boolean(reportTargetMsg)}
        onClose={() => setReportTargetMsg(null)}
        targetUsername={session.username}
        messageId={reportTargetMsg?.id}
        onSubmitted={() => onToast('success', 'Abuse report submitted. Thank you.')}
      />
    </div>
  );
}
