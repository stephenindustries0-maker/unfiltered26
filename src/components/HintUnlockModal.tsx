import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Download,
  Lock,
  MapPin,
  Smartphone,
  Sparkles,
  X,
  CheckCircle2,
} from 'lucide-react';
import type { InboxMessage } from '../lib/types';
import { buildDeepLinkUrl } from '../../lib/env';
import { APP_ASSETS } from '../lib/assets';

interface HintUnlockModalProps {
  open: boolean;
  onClose: () => void;
  message: InboxMessage | null;
  username: string;
  secretToken: string;
  apkUrl: string;
  onNavigateDownload: () => void;
}

export function HintUnlockModal({
  open,
  onClose,
  message,
  username,
  secretToken,
  apkUrl,
  onNavigateDownload,
}: HintUnlockModalProps) {
  if (!open || !message) return null;

  const deepLinkUrl = buildDeepLinkUrl(username, secretToken);

  const tiers = [
    {
      tier: 1,
      title: 'Phone Model',
      desc: 'iPhone, Samsung Galaxy, Tecno, Infinix, Redmi & more',
      value: message.hintDevice,
      icon: Smartphone,
      accent: '#58CC02',
      accentBg: 'bg-[#EEFAD9]',
    },
    {
      tier: 2,
      title: 'City & Message Streak',
      desc: 'Edge city header, Africa/Lagos time & repeat count',
      value:
        message.hintLocation || message.hintTimeStreak
          ? `${message.hintLocation || 'Location unavailable'} · ${message.hintTimeStreak || ''}`
          : null,
      icon: MapPin,
      accent: '#A560E8',
      accentBg: 'bg-[#F6ECFF]',
    },
    {
      tier: 3,
      title: 'AI Detective Clue',
      desc: '2-sentence personality & vibe guess from Detective Owl',
      value: message.hintAiClue,
      icon: Sparkles,
      accent: '#E5A400',
      accentBg: 'bg-[#FFF8DF]',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Sender Hints"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl border-2 border-[#E5E5E5] w-full max-w-lg max-h-[92dvh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-black text-2xl text-[#3C3C3C]">
              3 Mystery Hint Chests
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-[#777777] mt-0.5">
              Unlock 100% free by watching rewarded video ads inside the Unfiltered26 Android app.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#E5E5E5] flex items-center justify-center text-[#777777] hover:text-[#3C3C3C] hover:bg-[#F7F7F7] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F7F7F7] border-2 border-[#E5E5E5] overflow-hidden p-2 flex items-center justify-center">
          <img
            src={APP_ASSETS.hintChests}
            alt="Three illustrated mystery treasure chests"
            referrerPolicy="no-referrer"
            className="w-full max-h-36 object-contain rounded-xl bg-white"
          />
        </div>

        <div className="flex flex-col gap-3">
          {tiers.map((item) => {
            const unlocked = message.unlockedTier >= item.tier;
            const isNext = message.unlockedTier + 1 === item.tier;
            const Icon = item.icon;
            return (
              <div
                key={item.tier}
                className={`rounded-2xl border-2 p-4 flex items-start gap-3 min-h-[68px] ${
                  unlocked ? 'border-[#58CC02] bg-[#F7FDF0]' : 'border-[#E5E5E5] bg-white'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.accentBg}`}
                  style={{ color: item.accent }}
                >
                  {unlocked ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-extrabold text-sm text-[#3C3C3C]">
                      Chest {item.tier}/3 · {item.title}
                    </span>
                    {!unlocked && (
                      <span className="text-xs font-bold text-[#999999] flex items-center gap-1 shrink-0">
                        <Lock className="w-3.5 h-3.5" />
                        {isNext ? 'Next' : 'Locked'}
                      </span>
                    )}
                  </div>
                  {unlocked && item.value ? (
                    <p className="text-sm font-bold text-[#3C3C3C] mt-1 leading-snug">
                      {item.value}
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-[#777777] mt-0.5">{item.desc}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Scannable QR Code Transfer */}
        <div className="hidden md:flex items-center gap-4 rounded-2xl bg-[#F7F7F7] border-2 border-[#E5E5E5] p-3.5">
          <div className="bg-white p-2 rounded-xl border border-[#E5E5E5] shrink-0">
            <QRCodeSVG
              value={deepLinkUrl}
              size={84}
              level="M"
              fgColor="#3C3C3C"
              bgColor="#FFFFFF"
            />
          </div>
          <div className="space-y-1">
            <p className="font-display font-extrabold text-sm text-[#3C3C3C]">
              Scan to open this inbox on Android
            </p>
            <p className="text-xs font-medium text-[#777777] leading-snug">
              Transfers your ownership token securely to the Unfiltered26 app so you can watch
              short rewarded video ads and open each chest.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          {apkUrl ? (
            <a
              href={apkUrl}
              download="Unfiltered26.apk"
              className="btn-duo-green w-full min-h-[48px] py-3.5 px-5 rounded-2xl text-sm flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" strokeWidth={2.6} />
              <span>Download Android APK to Unlock</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateDownload();
              }}
              className="btn-duo-green w-full min-h-[48px] py-3.5 px-5 rounded-2xl text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" strokeWidth={2.6} />
              <span>Android APK Status &amp; Guide</span>
            </button>
          )}

          <a
            href={deepLinkUrl}
            className="btn-duo-white w-full min-h-[44px] py-3 px-4 rounded-2xl text-xs text-center flex items-center justify-center"
          >
            Already Installed? Open in Unfiltered26 App
          </a>
        </div>
      </div>
    </div>
  );
}
