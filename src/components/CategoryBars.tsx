import type { CategoryScore } from '@/types';
import { cn } from '@/utils/cn';

function barColor(score: number) {
  if (score >= 90) return 'bg-[var(--sp-accent)]';
  if (score >= 75) return 'bg-emerald-500';
  if (score >= 50) return 'bg-[var(--sp-warning)]';
  return 'bg-[var(--sp-danger)]';
}

function statusDot(score: number) {
  if (score >= 90) return 'bg-[var(--sp-accent)]';
  if (score >= 75) return 'bg-emerald-500';
  if (score >= 50) return 'bg-[var(--sp-warning)]';
  return 'bg-[var(--sp-danger)]';
}

const LABELS: Record<string, string> = {
  metadata: 'Metadata',
  content: 'Content',
  images: 'Images',
  links: 'Links',
  indexability: 'Indexability',
  technical: 'Technical',
  social: 'Social',
};

export function CategoryBars({ categories }: { categories: CategoryScore[] }) {
  return (
    <div>
      {categories.map((c) => (
        <div key={c.category} className="cat-row">
          <span className="flex items-center gap-2 text-[12px] font-medium text-[var(--sp-text)]">
            <span className={cn('size-1.5 shrink-0 rounded-full', statusDot(c.score))} />
            {LABELS[c.category] ?? c.category}
          </span>
          <span className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[13px] font-bold text-[var(--sp-text)]">{c.score}</span>
            <span className="rounded bg-[var(--sp-surface-2)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--sp-faint)]">
              {c.weight}%
            </span>
          </span>
          <div className="cat-track">
            <div className={cn('cat-fill', barColor(c.score))} style={{ width: `${c.score}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
