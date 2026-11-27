import type { ExtensionSettings } from '@/types';

export const DEFAULT_SETTINGS: ExtensionSettings = {
  theme: 'system',
  autoAnalyze: true,
  saveHistory: true,
  historyLimit: 25,
  onboardingComplete: false,
  aiConsent: false,
  preferredCms: 'generic',
  openSidePanelOnAction: false,
  backendBaseUrl: '',
};

export async function getSettings(): Promise<ExtensionSettings> {
  const result = await chrome.storage.local.get('settings');
  return { ...DEFAULT_SETTINGS, ...(result.settings as Partial<ExtensionSettings> | undefined) };
}

export async function saveSettings(settings: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next = { ...current, ...settings };
  await chrome.storage.local.set({ settings: next });
  return next;
}
