import type { AuditRecord, SeoAnalysis } from '@/types';
import { getSettings } from './settings';

const KEY = 'auditHistory';
const LAST_KEY = 'lastAnalysis';

export async function getHistory(): Promise<AuditRecord[]> {
  const result = await chrome.storage.local.get(KEY);
  return (result[KEY] as AuditRecord[] | undefined) ?? [];
}

export async function saveAudit(analysis: SeoAnalysis): Promise<void> {
  const settings = await getSettings();
  await chrome.storage.local.set({ [LAST_KEY]: analysis });

  if (!settings.saveHistory) return;

  const history = await getHistory();
  const record: AuditRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    url: analysis.snapshot.url,
    domain: analysis.snapshot.domain,
    analyzedAt: analysis.snapshot.analyzedAt,
    score: analysis.score.total,
    label: analysis.score.label,
    errors: analysis.score.errors,
    warnings: analysis.score.warnings,
    summary: {
      title: analysis.snapshot.meta.title,
      description: analysis.snapshot.meta.description,
    },
  };

  const filtered = history.filter((h) => h.url !== record.url);
  const next = [record, ...filtered].slice(0, settings.historyLimit);
  await chrome.storage.local.set({ [KEY]: next });
}

export async function getLastAnalysis(): Promise<SeoAnalysis | null> {
  const result = await chrome.storage.local.get(LAST_KEY);
  return (result[LAST_KEY] as SeoAnalysis | undefined) ?? null;
}

export async function deleteAudit(id: string): Promise<void> {
  const history = await getHistory();
  await chrome.storage.local.set({ [KEY]: history.filter((h) => h.id !== id) });
}

export async function clearHistory(): Promise<void> {
  await chrome.storage.local.set({ [KEY]: [] });
}
