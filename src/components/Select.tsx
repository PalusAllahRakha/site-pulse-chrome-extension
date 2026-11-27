import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
};

export function Select<T extends string>({
  value,
  onChange,
  options,
  'aria-label': ariaLabel,
  className,
  placeholder,
  size = 'md',
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<SelectOption<T>>;
  'aria-label'?: string;
  className?: string;
  placeholder?: string;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value);
  const label = current?.label ?? placeholder ?? 'Select…';

  const placeMenu = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const menuWidth = Math.min(Math.max(rect.width, 160), Math.min(320, window.innerWidth - 16));
    let left = rect.left;
    if (left + menuWidth > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - menuWidth - 8);
    }
    if (left < 8) left = 8;

    const estimatedHeight = Math.min(240, options.length * 34 + 12);
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    setMenuStyle({
      position: 'fixed',
      left,
      width: menuWidth,
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      maxHeight: Math.min(240, openUp ? spaceAbove : spaceBelow),
      zIndex: 10000,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    placeMenu();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onReposition = () => placeMenu();
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, options.length]);

  const menu = open
    ? createPortal(
        <ul
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          style={menuStyle}
          className="sp-select-menu overflow-auto rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface)] py-1.5 shadow-[var(--sp-shadow)]"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-[12px] font-medium transition',
                    selected
                      ? 'bg-[var(--sp-accent-soft)] text-[var(--sp-accent)]'
                      : 'text-[var(--sp-text)] hover:bg-[var(--sp-surface-2)]',
                  )}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span
                    className={cn(
                      'flex size-4 shrink-0 items-center justify-center rounded-full',
                      selected ? 'bg-[var(--sp-accent)] text-white' : 'bg-transparent',
                    )}
                  >
                    {selected && <Check className="size-2.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                </button>
              </li>
            );
          })}
        </ul>,
        document.body,
      )
    : null;

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={btnRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--sp-border)] bg-[var(--sp-input-bg)] text-[var(--sp-text)] shadow-[var(--sp-shadow-sm)] transition hover:border-[var(--sp-border-strong)] hover:bg-[var(--sp-surface-2)]',
          size === 'sm' ? 'h-8 px-2.5 text-[11px] font-semibold' : 'h-10 px-3 text-sm font-medium',
          open && 'border-[var(--sp-accent)] ring-2 ring-[var(--sp-accent-glow)]',
        )}
      >
        <span className={cn('truncate', !current && 'text-[var(--sp-muted)]')}>{label}</span>
        <ChevronDown
          className={cn('size-3.5 shrink-0 text-[var(--sp-faint)] transition', open && 'rotate-180')}
        />
      </button>
      {menu}
    </div>
  );
}
