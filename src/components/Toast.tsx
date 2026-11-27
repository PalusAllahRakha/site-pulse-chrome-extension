import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { cn } from '@/utils/cn';

interface ToastItem {
  id: number;
  message: string;
  tone?: 'default' | 'success' | 'error';
}

const ToastCtx = createContext<{ push: (message: string, tone?: ToastItem['tone']) => void } | null>(
  null,
);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, tone: ToastItem['tone'] = 'default') => {
    const id = Date.now() + Math.random();
    setItems((prev) => {
      const duplicate = prev.some((t) => t.message === message && t.tone === tone);
      if (duplicate) return prev;
      return [...prev.slice(-4), { id, message, tone }];
    });
    window.setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 2400);
  }, []);
  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-3 left-1/2 z-[100] flex w-[90%] -translate-x-1/2 flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'rounded-lg border px-3 py-2 text-center text-xs font-medium shadow-lg',
              t.tone === 'error' && 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200',
              t.tone === 'success' &&
                'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200',
              (!t.tone || t.tone === 'default') &&
                'border-[var(--sp-border)] bg-[var(--sp-surface)] text-[var(--sp-text)]',
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast requires ToastProvider');
  return ctx;
}
