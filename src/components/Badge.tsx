import type { Severity } from '@/types';
import { cn } from '@/utils/cn';

const severityStyles: Record<Severity, string> = {
  critical: 'bg-[var(--sp-danger-soft)] text-[var(--sp-danger)]',
  high: 'bg-[var(--sp-warning-soft)] text-[var(--sp-warning)]',
  medium: 'bg-[var(--sp-warning-soft)] text-[var(--sp-warning)]',
  low: 'bg-[var(--sp-info-soft)] text-[var(--sp-info)]',
  info: 'bg-[var(--sp-surface-2)] text-[var(--sp-muted)]',
};

export function Badge({
  children,
  severity,
  className,
}: {
  children: React.ReactNode;
  severity?: Severity;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        severity ? severityStyles[severity] : 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)]',
        className,
      )}
    >
      {children}
    </span>
  );
}
