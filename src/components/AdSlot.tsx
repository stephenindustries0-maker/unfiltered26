import React, { useEffect, useRef, useState } from 'react';

interface LiveAdProps {
  scriptUrl: string;
  className?: string;
}

/**
 * Dynamically injects an external HTTPS ad network script without breaking SPA navigation.
 * Cleanly collapses (renders nothing) when no script URL is configured or if an ad blocker blocks it.
 */
function useExternalAdScript(
  containerRef: React.RefObject<HTMLDivElement | null>,
  scriptUrl: string
): boolean {
  const [visible, setVisible] = useState(Boolean(scriptUrl));

  useEffect(() => {
    if (!scriptUrl) {
      setVisible(false);
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(scriptUrl);
      if (parsed.protocol !== 'https:') {
        setVisible(false);
        return;
      }
    } catch {
      setVisible(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    setVisible(true);
    container.innerHTML = '';

    const script = document.createElement('script');
    script.src = parsed.toString();
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onerror = () => {
      setVisible(false);
    };
    container.appendChild(script);

    // Detect ad-blocker collapsing if nothing populated after delay
    const checkTimer = window.setTimeout(() => {
      if (container && container.offsetHeight === 0 && container.childElementCount <= 1) {
        setVisible(false);
      }
    }, 3500);

    return () => {
      window.clearTimeout(checkTimer);
      if (container) container.innerHTML = '';
    };
  }, [containerRef, scriptUrl]);

  return visible;
}

export function AdBanner320x50({ scriptUrl, className = '' }: LiveAdProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const visible = useExternalAdScript(ref, scriptUrl);

  if (!scriptUrl || !visible) return null;

  return (
    <div
      id="ad-top-banner"
      aria-label="Advertisement"
      className={`mx-auto w-full max-w-[320px] min-h-[50px] max-h-[60px] overflow-hidden rounded-xl flex items-center justify-center bg-white border border-[#E5E5E5] ${className}`}
    >
      <div ref={ref} className="w-full h-full flex items-center justify-center overflow-hidden" />
    </div>
  );
}

export function AdBox300x250({ scriptUrl, className = '' }: LiveAdProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const visible = useExternalAdScript(ref, scriptUrl);

  if (!scriptUrl || !visible) return null;

  return (
    <div
      id="ad-sent-box"
      aria-label="Advertisement"
      className={`mx-auto w-full max-w-[300px] min-h-[250px] overflow-hidden rounded-2xl flex items-center justify-center bg-white border border-[#E5E5E5] ${className}`}
    >
      <div ref={ref} className="w-full h-full flex items-center justify-center overflow-hidden" />
    </div>
  );
}
