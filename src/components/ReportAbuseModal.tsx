import React, { useState } from 'react';
import { Flag, X, CheckCircle2 } from 'lucide-react';

interface ReportAbuseModalProps {
  open: boolean;
  onClose: () => void;
  targetUsername: string;
  messageId?: string;
  onSubmitted?: () => void;
}

const REPORT_REASONS = [
  'Harassment or bullying',
  'Hate speech or threats',
  'Self-harm concern',
  'Spam or scam',
  'Inappropriate content',
];

export function ReportAbuseModal({
  open,
  onClose,
  targetUsername,
  messageId,
  onSubmitted,
}: ReportAbuseModalProps) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/report-abuse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUsername,
          messageId: messageId || undefined,
          reason,
          details: details.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit report.');
        return;
      }
      setDone(true);
      onSubmitted?.();
      setTimeout(() => {
        setDone(false);
        setDetails('');
        onClose();
      }, 1500);
    } catch {
      setError('Network error while submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report Abuse"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl border-2 border-[#E5E5E5] w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFF1F1] text-[#D33131] flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl text-[#3C3C3C]">Report Abuse</h2>
              <p className="text-xs font-semibold text-[#777777]">@{targetUsername}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#E5E5E5] flex items-center justify-center text-[#777777] hover:bg-[#F7F7F7] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-[#58CC02] mx-auto" />
            <p className="font-display font-extrabold text-lg text-[#3C3C3C]">
              Report received
            </p>
            <p className="text-xs font-medium text-[#777777]">
              Thank you for helping keep Unfiltered26 safe.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#3C3C3C]">Select reason</p>
              <div className="grid grid-cols-1 gap-2">
                {REPORT_REASONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setReason(item)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border-2 text-left text-xs font-bold cursor-pointer transition-colors ${
                      reason === item
                        ? 'border-[#FF4B4B] bg-[#FFF1F1] text-[#9E1C1C]'
                        : 'border-[#E5E5E5] bg-white text-[#555555] hover:bg-[#F7F7F7]'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={3}
              maxLength={400}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Optional extra context (never shared publicly)"
              className="w-full rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] p-3 text-sm font-medium text-[#3C3C3C] focus:outline-none focus:border-[#FF4B4B] focus:bg-white resize-none"
            />

            {error && (
              <p className="text-xs font-bold text-[#D33131] bg-[#FFF1F1] border-2 border-[#FFCCCC] rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-duo-red w-full min-h-[48px] py-3 rounded-2xl text-sm cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
