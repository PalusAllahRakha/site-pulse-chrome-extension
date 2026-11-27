import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '@/types';
import { cn } from '@/utils/cn';

const OPTIONS: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
  { id: 'light', label: 'Light', icon: <Sun className="size-3.5" /> },
  { id: 'dark', label: 'Dark', icon: <Moon className="size-3.5" /> },
  { id: 'system', label: 'Auto', icon: <Monitor className="size-3.5" /> },
];

export function ThemeToggle({
  theme,
  onChange,
  compact = false,
}: {
  theme: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}) {
  if (compact) {
    const current = OPTIONS.find((o) => o.id === theme) || OPTIONS[0];
    const next = OPTIONS[(OPTIONS.findIndex((o) => o.id === theme) + 1) % OPTIONS.length];
    return (
      <button
        type="button"
        className="icon-btn"
        aria-label={`Theme: ${current.label}. Click for ${next.label}`}
        title={`Theme: ${current.label}`}
        onClick={() => onChange(next.id)}
      >
        {current.icon}
      </button>
    );
  }

  return (
    <div className="theme-seg" role="group" aria-label="Theme">
      {OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          aria-pressed={theme === opt.id}
          onClick={() => onChange(opt.id)}
          className={cn('inline-flex items-center gap-1.5')}
        >
          {opt.icon}
          {opt.label}
        </button>
      ))}
    </div>
  );
}
