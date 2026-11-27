import { useEffect, useState } from 'react';
import type { ThemeMode } from '@/types';
import { getSettings, saveSettings } from '@/storage/settings';

function resolveDark(mode: ThemeMode) {
  return (
    mode === 'dark' ||
    (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  );
}

function applyTheme(mode: ThemeMode) {
  const dark = resolveDark(mode);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.dataset.theme = mode;
  root.style.colorScheme = dark ? 'dark' : 'light';
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>('system');
  const [ready, setReady] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    void getSettings().then((s) => {
      setThemeState(s.theme);
      applyTheme(s.theme);
      setIsDark(resolveDark(s.theme));
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      applyTheme(theme);
      setIsDark(resolveDark(theme));
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme, ready]);

  const setTheme = async (mode: ThemeMode) => {
    setThemeState(mode);
    applyTheme(mode);
    setIsDark(resolveDark(mode));
    await saveSettings({ theme: mode });
  };

  /** Cycles light → dark → system */
  const cycle = async () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    await setTheme(next);
  };

  const toggle = async () => {
    await setTheme(isDark ? 'light' : 'dark');
  };

  return { theme, setTheme, toggle, cycle, ready, isDark };
}
