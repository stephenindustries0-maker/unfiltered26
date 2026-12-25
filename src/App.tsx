import React, { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { Toast, type ToastMessage } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { DashboardPage } from './pages/DashboardPage';
import { SendPage } from './pages/SendPage';
import { SentPage } from './pages/SentPage';
import { InboxPage } from './pages/InboxPage';
import { DownloadPage } from './pages/DownloadPage';
import { LegalPage } from './pages/LegalPage';
import { DEFAULT_SITE_URL } from '../lib/env';
import type { PublicAppConfig } from './lib/types';
import { getStoredSession, saveStoredSession, type StoredSession } from './lib/storage';

function parseLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

const DEFAULT_CONFIG: PublicAppConfig = {
  siteUrl: DEFAULT_SITE_URL,
  apkUrl: '',
  adTopScriptUrl: '',
  adBoxScriptUrl: '',
  aiConfigured: false,
  apkRewardRequired: true,
  envReady: false,
};

export default function App() {
  const [loc, setLoc] = useState(parseLocation);
  const [session, setSession] = useState<StoredSession | null>(() => getStoredSession());
  const [config, setConfig] = useState<PublicAppConfig>(DEFAULT_CONFIG);
  const [streakCount, setStreakCount] = useState<number>(
    () => getStoredSession()?.streakCount ?? 1
  );
  const [streakFrozen, setStreakFrozen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    setLoc(parseLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicAppConfig | null) => {
        if (data && typeof data.siteUrl === 'string') {
          setConfig(data);
        }
      })
      .catch(() => {
        // Keep safe defaults
      });
  }, []);

  useEffect(() => {
    const onPop = () => setLoc(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Optional deep-link claim query support (?claim_u=...&claim_t=...)
  useEffect(() => {
    const params = new URLSearchParams(loc.search);
    const cu = params.get('claim_u');
    const ct = params.get('claim_t');
    if (cu && ct) {
      const next: StoredSession = {
        username: cu.toLowerCase(),
        secretToken: ct,
        streakCount: 1,
      };
      saveStoredSession(next);
      setSession(next);
      showToast('success', `Synced @${next.username} inbox.`);
      navigate('/inbox');
    }
  }, [loc.search, navigate, showToast]);

  const handleStreakUpdate = useCallback((count: number, frozen: boolean) => {
    setStreakCount(count);
    setStreakFrozen(frozen);
    setSession((prev) => {
      if (!prev) return prev;
      if (prev.streakCount === count) return prev;
      const updated = { ...prev, streakCount: count };
      saveStoredSession(updated);
      return updated;
    });
  }, []);

  const handleSessionChange = useCallback((next: StoredSession) => {
    setSession(next);
    setStreakCount(next.streakCount ?? 1);
    setStreakFrozen(false);
  }, []);

  const handleLogout = useCallback(() => {
    setSession(null);
    setStreakCount(1);
    setStreakFrozen(false);
  }, []);

  const { pathname, search } = loc;
  const searchParams = new URLSearchParams(search);

  const sendMatch = pathname.match(/^\/u\/([^/]+)\/?$/);
  const isSendRoute = Boolean(sendMatch);
  const isSentRoute = pathname === '/sent';

  let content: React.ReactNode;
  if (isSendRoute && sendMatch) {
    content = (
      <SendPage
        username={decodeURIComponent(sendMatch[1]).toLowerCase()}
        initialPrompt={searchParams.get('prompt') || ''}
        adTopScriptUrl={config.adTopScriptUrl}
        onNavigate={navigate}
        onToast={showToast}
      />
    );
  } else if (isSentRoute) {
    content = (
      <SentPage
        recipientUsername={searchParams.get('to') || ''}
        adBoxScriptUrl={config.adBoxScriptUrl}
        onNavigate={navigate}
      />
    );
  } else if (pathname.startsWith('/dashboard')) {
    content = (
      <DashboardPage
        session={session}
        siteUrl={config.siteUrl}
        apkUrl={config.apkUrl}
        streakCount={streakCount}
        onNavigate={navigate}
        onToast={showToast}
      />
    );
  } else if (pathname.startsWith('/inbox')) {
    content = (
      <InboxPage
        session={session}
        siteUrl={config.siteUrl}
        apkUrl={config.apkUrl}
        onNavigate={navigate}
        onStreakUpdate={handleStreakUpdate}
        onLogout={handleLogout}
        onToast={showToast}
      />
    );
  } else if (pathname.startsWith('/download')) {
    content = (
      <DownloadPage
        session={session}
        apkUrl={config.apkUrl}
        onToast={showToast}
      />
    );
  } else if (pathname === '/privacy-policy') {
    content = <LegalPage mode="privacy" onNavigate={navigate} />;
  } else if (pathname === '/terms') {
    content = <LegalPage mode="terms" onNavigate={navigate} />;
  } else {
    content = (
      <HomePage
        session={session}
        siteUrl={config.siteUrl}
        onSessionChange={handleSessionChange}
        onNavigate={navigate}
        onToast={showToast}
      />
    );
  }

  return (
    <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <Layout
        currentPath={pathname}
        onNavigate={navigate}
        session={session}
        siteUrl={config.siteUrl}
        streakCount={streakCount}
        streakFrozen={streakFrozen}
        hideChrome={isSendRoute}
      >
        {content}
      </Layout>
    </>
  );
}
