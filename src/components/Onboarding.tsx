import { Logo } from './Logo';
import { ShieldCheck, Sparkles, FileDown, EyeOff } from 'lucide-react';

const POINTS = [
  { icon: Sparkles, text: 'Instant SEO health score for the page you’re on' },
  { icon: EyeOff, text: 'Runs locally — no account, no page uploads by default' },
  { icon: ShieldCheck, text: 'Issues, metadata, images, links & indexability' },
  { icon: FileDown, text: 'Export CSV/JSON or open a full printable report' },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  return (
    <div className="animate-rise flex h-full flex-col justify-between gap-5 p-5">
      <div className="pt-4 text-center">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-[var(--sp-surface)] shadow-[var(--sp-shadow)] ring-1 ring-[var(--sp-border)]">
          <Logo size={40} />
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight">
          SitePulse
        </h1>
        <p className="mt-1 text-xs text-[var(--sp-muted)]">Understand your page. Improve your SEO.</p>
      </div>

      <ul className="space-y-2">
        {POINTS.map(({ icon: Icon, text }) => (
          <li key={text} className="sp-card flex items-start gap-3 p-3 text-left">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
              <Icon className="size-3.5" />
            </span>
            <span className="text-[11px] leading-relaxed text-[var(--sp-muted)]">{text}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onDone}
        className="cta-primary w-full rounded-xl py-3 text-sm font-bold"
      >
        Analyze this page
      </button>
    </div>
  );
}
