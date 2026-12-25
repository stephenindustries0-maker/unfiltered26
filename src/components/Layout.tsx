import React from 'react';
import { Flame, Home, Inbox, LayoutGrid, Download } from 'lucide-react';
import { getSiteDisplayHost } from '../../lib/env';
import type { StoredSession } from '../lib/storage';

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  session: StoredSession | null;
  siteUrl: string;
  streakCount: number;
  streakFrozen?: boolean;
  children: React.ReactNode;
  hideChrome?: boolean;
}

export function Layout({
  currentPath,
  onNavigate,
  session,
  siteUrl,
  streakCount,
  streakFrozen = false,
  children,
  hideChrome = false,
}: LayoutProps) {
  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
    { path: '/inbox', label: 'Inbox', icon: Inbox },
    { path: '/download', label: 'Android App', icon: Download },
  ];

  const isActive = (target: string) =>
    target === '/' ? currentPath === '/' : currentPath.startsWith(target);

  const displayHost = getSiteDisplayHost(siteUrl);

  return (
    <div className="min-h-dvh overflow-x-hidden flex flex-col bg-[#F7F7F7] text-[#3C3C3C]">
      {!hideChrome && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b-2 border-[#E5E5E5]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[44px] font-display font-black text-xl tracking-tight text-[#58CC02] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#58CC02] rounded-lg flex items-center"
            >
              Unfiltered26
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-7 text-sm font-bold text-[#777777]"
            >
              {navItems.map((item) => {
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => onNavigate(item.path)}
                    className={`min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer px-1 transition-colors border-b-2 flex items-center ${
                      active
                        ? 'text-[#3C3C3C] border-[#58CC02]'
                        : 'border-transparent hover:text-[#3C3C3C]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {session ? (
                <button
                  type="button"
                  onClick={() => onNavigate('/inbox')}
                  aria-label={`${streakCount} day streak`}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-sm font-display font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:translate-y-0.5 tabular-nums ${
                    streakFrozen
                      ? 'bg-[#EBF7FF] border-[#1CB0F6] text-[#1899D6]'
                      : 'bg-[#FFF8DF] border-[#FFC800] text-[#3C3C3C]'
                  }`}
                >
                  <Flame
                    className={`w-4 h-4 shrink-0 ${
                      streakFrozen ? 'text-[#1CB0F6]' : 'text-[#FF9600]'
                    }`}
                    fill="currentColor"
                  />
                  <span>{streakCount}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="btn-duo-green min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Claim Link
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      <main className={`flex-1 w-full overflow-x-hidden ${!hideChrome ? 'pb-20 md:pb-8' : 'pb-8'}`}>
        {children}
      </main>

      <footer className="border-t-2 border-[#E5E5E5] bg-white pb-20 md:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold text-[#777777]">
          <div className="flex items-center gap-2">
            <span className="font-display font-extrabold text-[#3C3C3C]">Unfiltered26</span>
            <span aria-hidden="true">·</span>
            <span>{displayHost}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => onNavigate('/download')}
              className="min-h-[44px] px-1 hover:text-[#3C3C3C] transition-colors cursor-pointer"
            >
              Android APK
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy-policy')}
              className="min-h-[44px] px-1 hover:text-[#3C3C3C] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="min-h-[44px] px-1 hover:text-[#3C3C3C] transition-colors cursor-pointer"
            >
              Terms
            </button>
            <a
              href="/app-ads.txt"
              className="min-h-[44px] px-1 flex items-center hover:text-[#3C3C3C] transition-colors"
            >
              app-ads.txt
            </a>
          </div>
        </div>
      </footer>

      {!hideChrome && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t-2 border-[#E5E5E5] grid grid-cols-4 h-16"
        >
          {[
            { path: '/', label: 'Home', icon: Home },
            { path: '/dashboard', label: 'Prompts', icon: LayoutGrid },
            { path: '/inbox', label: 'Inbox', icon: Inbox },
            { path: '/download', label: 'APK', icon: Download },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.path);
            return (
              <button
                key={tab.path}
                type="button"
                onClick={() => onNavigate(tab.path)}
                className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
                  active ? 'text-[#58CC02]' : 'text-[#777777]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.6 : 2} />
                <span className="text-[11px] font-bold mt-0.5 leading-none">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
