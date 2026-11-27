import type { SerpPreview as SerpPreviewData } from '@/workflows/pageIntelligence';
import { cn } from '@/utils/cn';

export function SerpPreview({ data }: { data: SerpPreviewData }) {
  return (
    <div className="sp-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-[family-name:var(--font-display)] text-xs font-bold">SERP snippet preview</h3>
        <span className="text-[10px] text-[var(--sp-muted)]">Approximate · not live Google</span>
      </div>
      <div
        className="rounded-xl p-3 shadow-[var(--sp-shadow-sm)] ring-1 ring-[var(--sp-border)]"
        style={{ background: 'var(--sp-serp-bg)' }}
      >
        <div className="truncate text-[13px] leading-snug" style={{ color: 'var(--sp-serp-title)' }}>
          {data.title}
        </div>
        <div className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--sp-serp-url)' }}>
          {data.urlDisplay}
        </div>
        <div
          className="mt-1 line-clamp-2 text-[12px] leading-relaxed"
          style={{ color: 'var(--sp-serp-desc)' }}
        >
          {data.description}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
        <Meter label="Title length" value={data.titleLength} max={60} warn={data.titleLikelyTruncated} />
        <Meter
          label="Description length"
          value={data.descriptionLength}
          max={160}
          warn={data.descriptionLikelyTruncated}
        />
      </div>
    </div>
  );
}

function Meter({
  label,
  value,
  max,
  warn,
}: {
  label: string;
  value: number;
  max: number;
  warn: boolean;
}) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div>
      <div className="mb-1 flex justify-between text-[var(--sp-muted)]">
        <span>{label}</span>
        <span
          className={cn('font-semibold', warn ? 'text-[var(--sp-warning)]' : 'text-[var(--sp-text)]')}
        >
          {value}/{max}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--sp-ring-track)]">
        <div
          className={cn('h-full rounded-full', warn ? 'bg-[var(--sp-warning)]' : 'bg-[var(--sp-accent)]')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
