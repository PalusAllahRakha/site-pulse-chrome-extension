import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';

type Side = 'top' | 'bottom';
type Align = 'center' | 'start' | 'end';

export function Tooltip({
  content,
  children,
  className,
  side = 'bottom',
  align = 'center',
  wide = false,
  title,
}: {
  content: string;
  children: React.ReactNode;
  className?: string;
  side?: Side;
  align?: Align;
  /** Wider left-aligned panel for longer copy (methodology, help text). */
  wide?: boolean;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placed: Side;
    align: Align;
  } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const id = useId();

  const place = () => {
    const trigger = triggerRef.current;
    const tip = tipRef.current;
    if (!trigger || !tip) return;

    const rect = trigger.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const gap = 10;
    const pad = 8;

    let placed: Side = side;
    const spaceBelow = window.innerHeight - rect.bottom - pad;
    const spaceAbove = rect.top - pad;
    if (side === 'top' && spaceAbove < tipRect.height + gap && spaceBelow > spaceAbove) {
      placed = 'bottom';
    } else if (side === 'bottom' && spaceBelow < tipRect.height + gap && spaceAbove > spaceBelow) {
      placed = 'top';
    }

    let top =
      placed === 'bottom' ? rect.bottom + gap : rect.top - tipRect.height - gap;

    let left =
      align === 'start'
        ? rect.left
        : align === 'end'
          ? rect.right - tipRect.width
          : rect.left + rect.width / 2 - tipRect.width / 2;

    left = Math.min(Math.max(pad, left), window.innerWidth - tipRect.width - pad);
    top = Math.min(Math.max(pad, top), window.innerHeight - tipRect.height - pad);

    let finalAlign = align;
    if (align === 'center') {
      const center = rect.left + rect.width / 2;
      if (Math.abs(left + tipRect.width / 2 - center) > 12) {
        finalAlign = left + tipRect.width / 2 < center ? 'start' : 'end';
      }
    }

    setCoords({ top, left, placed, align: finalAlign });
  };

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    place();
  }, [open, content, side, align, wide]);

  useEffect(() => {
    if (!open) return;
    const onReposition = () => place();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, content, side, align, wide]);

  const caretSide = coords?.placed ?? side;

  return (
    <span
      ref={triggerRef}
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span aria-describedby={open ? id : undefined} className="inline-flex">
        {children}
      </span>
      {open &&
        createPortal(
          <span
            ref={tipRef}
            id={id}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords?.top ?? -9999,
              left: coords?.left ?? -9999,
              visibility: coords ? 'visible' : 'hidden',
              zIndex: 10050,
            }}
            className={cn(
              'pointer-events-none rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface)] text-[var(--sp-text)] shadow-[var(--sp-shadow)]',
              wide
                ? 'max-w-[280px] px-3 py-2.5 text-left text-[11px] leading-relaxed font-medium'
                : 'max-w-[200px] px-2.5 py-1.5 text-center text-[10px] leading-snug font-semibold',
            )}
          >
            {title && (
              <span className="mb-1 block text-[10px] font-bold tracking-wide text-[var(--sp-accent)] uppercase">
                {title}
              </span>
            )}
            <span className="whitespace-pre-wrap">{content}</span>
            <span
              aria-hidden
              className={cn(
                'absolute size-2 rotate-45 border-[var(--sp-border)] bg-[var(--sp-surface)]',
                caretSide === 'bottom' &&
                  '-top-1 border-t border-l border-r-0 border-b-0',
                caretSide === 'top' &&
                  '-bottom-1 border-b border-r border-t-0 border-l-0',
                (coords?.align ?? align) === 'start' && 'left-3',
                (coords?.align ?? align) === 'end' && 'right-3',
                (coords?.align ?? align) === 'center' && 'left-1/2 -translate-x-1/2',
              )}
            />
          </span>,
          document.body,
        )}
    </span>
  );
}
