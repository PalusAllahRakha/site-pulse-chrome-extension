import { useState } from 'react';
import { KeyRound, Send, Sparkles, X } from 'lucide-react';
import { sendPremiumOtp, unlockPremium } from '@/premium/accessCode';

export function PremiumUnlock({
  feature,
  onUnlocked,
  onClose,
}: {
  feature: string;
  onUnlocked: () => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const result = await unlockPremium(code);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onUnlocked();
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = async () => {
    setSending(true);
    setError(null);
    setInfo(null);
    try {
      const result = await sendPremiumOtp();
      setSent(true);
      setInfo(result.message);
      setTimeout(() => setSent(false), 4000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send OTP.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="premium-unlock-title"
        className="sp-card w-full max-w-[340px] animate-rise p-4 shadow-[var(--sp-shadow)]"
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-[var(--sp-accent-soft)] text-[var(--sp-accent)]">
              <Sparkles className="size-4" />
            </div>
            <div>
              <h2 id="premium-unlock-title" className="text-sm font-bold">
                Enter OTP
              </h2>
              <p className="text-[11px] text-[var(--sp-muted)]">{feature}</p>
            </div>
          </div>
          <button type="button" aria-label="Close" className="icon-btn" onClick={onClose}>
            <X className="size-3.5" />
          </button>
        </div>

        <p className="mb-3 text-[11px] leading-relaxed text-[var(--sp-muted)]">
          Tap Send OTP, then enter the code to unlock Full Report, Workspace, and Visual Debug. The
          static rebuild code also works (printed in the terminal).
        </p>

        <label className="mb-1 block text-[10px] font-bold tracking-wide text-[var(--sp-faint)] uppercase">
          OTP access code
        </label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-[var(--sp-faint)]" />
          <input
            autoFocus
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\s+/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit();
            }}
            placeholder="Enter OTP"
            spellCheck={false}
            autoComplete="one-time-code"
            className="h-9 w-full rounded-xl border border-[var(--sp-border)] bg-[var(--sp-input-bg)] pr-3 pl-8 text-xs font-semibold tracking-[0.18em] outline-none"
          />
        </div>

        <button
          type="button"
          disabled={sending || sent}
          onClick={() => void sendOtp()}
          className="cta-secondary mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold disabled:opacity-60"
        >
          <Send className="size-3.5" />
          {sending ? 'Sending…' : sent ? 'OTP sent' : 'Send OTP'}
        </button>

        {info && <p className="mt-2 text-[11px] font-medium text-[var(--sp-accent)]">{info}</p>}
        {error && <p className="mt-2 text-[11px] font-medium text-[var(--sp-danger)]">{error}</p>}

        <div className="mt-3.5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cta-secondary flex-1 cursor-pointer rounded-xl py-2 text-[11px] font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit()}
            className="cta-primary flex-1 cursor-pointer rounded-xl py-2 text-[11px] font-bold disabled:opacity-60"
          >
            {busy ? 'Checking…' : 'Unlock'}
          </button>
        </div>
      </div>
    </div>
  );
}
