import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone, Download } from 'lucide-react';
import { buildDeepLinkUrl } from '../../lib/env';

interface QrTransferCardProps {
  username: string;
  secretToken: string;
  apkUrl: string;
  onNavigateDownload?: () => void;
  compact?: boolean;
}

/**
 * Renders a one-tap deep link button on mobile browsers and a scannable QR code on laptops/desktops
 * so users can seamlessly transfer their inbox and streak into the Android APK.
 */
export function QrTransferCard({
  username,
  secretToken,
  apkUrl,
  onNavigateDownload,
  compact = false,
}: QrTransferCardProps) {
  const deepLink = buildDeepLinkUrl(username, secretToken);

  return (
    <div className={`card-duo ${compact ? 'p-4' : 'p-5'} bg-white space-y-3`}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#EEFAD9] text-[#58A700] flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-display font-extrabold text-sm sm:text-base text-[#3C3C3C]">
            Transfer to Android App
          </h3>
          <p className="text-xs font-medium text-[#777777] mt-0.5 leading-snug">
            Sync <span className="font-bold text-[#3C3C3C]">@{username}</span> &amp; your streak
            to unlock the 3 Mystery Hint Chests.
          </p>
        </div>
      </div>

      {/* Desktop/Laptop Scannable QR Code */}
      <div className="hidden md:flex items-center gap-4 rounded-2xl bg-[#F7F7F7] border-2 border-[#E5E5E5] p-3.5">
        <div className="bg-white p-2 rounded-xl border border-[#E5E5E5] shrink-0">
          <QRCodeSVG
            value={deepLink}
            size={compact ? 84 : 96}
            level="M"
            fgColor="#3C3C3C"
            bgColor="#FFFFFF"
          />
        </div>
        <div className="space-y-1.5 min-w-0">
          <p className="font-display font-extrabold text-xs text-[#3C3C3C]">
            Scan with your Android phone
          </p>
          <p className="text-xs font-medium text-[#777777] leading-snug">
            Opens Unfiltered26 and signs your inbox in automatically with zero passwords.
          </p>
          {apkUrl ? (
            <a
              href={apkUrl}
              download="Unfiltered26.apk"
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#58A700] hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Need the APK? Download here</span>
            </a>
          ) : (
            onNavigateDownload && (
              <button
                type="button"
                onClick={onNavigateDownload}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1899D6] hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>View APK status</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Mobile One-Tap Deep Link */}
      <div className="md:hidden flex flex-col gap-2">
        <a
          href={deepLink}
          className="btn-duo-green w-full min-h-[44px] py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2"
        >
          <Smartphone className="w-4 h-4" />
          <span>Open in Android App</span>
        </a>
        {onNavigateDownload && (
          <button
            type="button"
            onClick={onNavigateDownload}
            className="btn-duo-white w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{apkUrl ? 'Download APK' : 'APK Status'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
