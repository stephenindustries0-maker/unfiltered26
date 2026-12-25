import React, { useEffect, useRef, useState } from 'react';
import { Download, Share2, X, Check } from 'lucide-react';
import {
  STORY_CARD_THEMES,
  renderStoryCardCanvas,
  shareOrDownloadStoryCard,
  type StoryCardTheme,
} from '../lib/storyCard';
import { buildPublicShareUrl } from '../../lib/env';
import { fireCelebrationConfetti } from '../lib/confetti';

interface StoryCardModalProps {
  open: boolean;
  onClose: () => void;
  username: string;
  prompt: string;
  siteUrl: string;
  replyMessage?: string;
  categoryLabel?: string;
  onError?: (msg: string) => void;
}

export function StoryCardModal({
  open,
  onClose,
  username,
  prompt,
  siteUrl,
  replyMessage,
  categoryLabel,
  onError,
}: StoryCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<StoryCardTheme>(STORY_CARD_THEMES[0]);
  const [status, setStatus] = useState<'idle' | 'working' | 'done'>('idle');
  const [statusLabel, setStatusLabel] = useState('');

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderStoryCardCanvas({
      canvas: canvasRef.current,
      username,
      prompt,
      siteUrl,
      replyMessage,
      categoryLabel,
      theme,
    });
  }, [open, username, prompt, siteUrl, replyMessage, categoryLabel, theme]);

  if (!open) return null;

  const shareUrl = buildPublicShareUrl(siteUrl, username, prompt);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    setStatus('working');
    try {
      const outcome = await shareOrDownloadStoryCard(
        canvasRef.current,
        `unfiltered26-${username}-${theme.id}.png`,
        replyMessage
          ? `Answering this anonymous note on Unfiltered26! Send yours: ${shareUrl}`
          : `Send me an unfiltered message for 2026: ${shareUrl}`
      );
      fireCelebrationConfetti();
      setStatus('done');
      setStatusLabel(outcome === 'shared' ? 'Shared to stories!' : 'Saved 1080×1920 PNG!');
      setTimeout(() => setStatus('idle'), 2400);
    } catch {
      setStatus('idle');
      onError?.('Could not export story card image.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="9:16 Story Card Generator"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl border-2 border-[#E5E5E5] w-full max-w-md max-h-[92dvh] overflow-y-auto p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-black text-xl text-[#3C3C3C]">
              {replyMessage ? 'Reply & Share Card' : '9:16 Story Card'}
            </h2>
            <p className="text-xs font-semibold text-[#777777]">
              1080×1920 PNG for WhatsApp Status, Instagram &amp; TikTok
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#E5E5E5] flex items-center justify-center text-[#777777] hover:text-[#3C3C3C] hover:bg-[#F7F7F7] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mx-auto w-full max-w-[260px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-[#E5E5E5] bg-[#F7F7F7]">
          <canvas ref={canvasRef} className="w-full h-full block object-contain" />
        </div>

        <div className="flex items-center justify-center gap-2 flex-wrap">
          {STORY_CARD_THEMES.map((item) => {
            const active = item.id === theme.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-extrabold cursor-pointer transition-transform active:scale-95 flex items-center gap-1.5 ${
                  active
                    ? 'border-[#3C3C3C] bg-[#F7F7F7] text-[#3C3C3C]'
                    : 'border-[#E5E5E5] bg-white text-[#777777] hover:text-[#3C3C3C]'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full inline-block border border-black/10"
                  style={{ backgroundColor: item.bgTop }}
                />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            disabled={status === 'working'}
            className="btn-duo-green w-full min-h-[48px] py-3.5 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {status === 'done' ? (
              <>
                <Check className="w-5 h-5" strokeWidth={3} />
                <span>{statusLabel}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" strokeWidth={2.5} />
                <span>{status === 'working' ? 'Rendering Card...' : 'Share / Download Story Card'}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={status === 'working'}
            className="btn-duo-white w-full min-h-[44px] py-2.5 px-4 rounded-2xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Save 1080×1920 PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
