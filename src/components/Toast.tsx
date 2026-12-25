import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const styles =
    toast.type === 'success'
      ? 'bg-[#EEFAD9] border-[#58CC02] text-[#2F5E00]'
      : toast.type === 'error'
        ? 'bg-[#FFF1F1] border-[#FF4B4B] text-[#9E1C1C]'
        : 'bg-[#EBF7FF] border-[#1CB0F6] text-[#115E87]';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
        ? AlertCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md pointer-events-none"
    >
      <div
        className={`pointer-events-auto rounded-2xl border-2 border-b-4 px-4 py-3 flex items-center gap-2.5 shadow-lg ${styles}`}
      >
        <Icon className="w-5 h-5 shrink-0" />
        <p className="text-xs sm:text-sm font-bold flex-1 leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl hover:bg-black/5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
