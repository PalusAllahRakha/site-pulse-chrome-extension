import type { HealthLabel } from '@/types';
import { cn } from '@/utils/cn';

function tone(score: number) {
  if (score >= 90) {
    return {
      stroke: 'var(--sp-accent)',
      soft: 'var(--sp-accent-soft)',
      label: 'text-[var(--sp-success)]',
    };
  }
  if (score >= 75) {
    return {
      stroke: 'var(--sp-accent)',
      soft: 'var(--sp-success-soft)',
      label: 'text-[var(--sp-success)]',
    };
  }
  if (score >= 50) {
    return {
      stroke: 'var(--sp-warning)',
      soft: 'var(--sp-warning-soft)',
      label: 'text-[var(--sp-warning)]',
    };
  }
  return {
    stroke: 'var(--sp-danger)',
    soft: 'var(--sp-danger-soft)',
    label: 'text-[var(--sp-danger)]',
  };
}

export function ScoreRing({
  score,
  label,
  size = 112,
}: {
  score: number;
  label: HealthLabel;
  size?: number;
}) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, score));
  const offset = c - (clamped / 100) * c;
  const colors = tone(score);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <div
        className="absolute inset-[16%] rounded-full"
        style={{ background: `radial-gradient(circle, ${colors.soft} 0%, transparent 70%)` }}
      />
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--sp-ring-track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        <span className="font-[family-name:var(--font-display)] text-[26px] font-bold leading-none tracking-tight text-[var(--sp-text)]">
          {score}
        </span>
        <span className={cn('mt-1 max-w-[88px] text-[9px] leading-tight font-semibold tracking-wide uppercase', colors.label)}>
          {label}
        </span>
      </div>
    </div>
  );
}
