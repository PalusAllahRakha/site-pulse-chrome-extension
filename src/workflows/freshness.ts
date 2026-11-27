import type { FreshnessMonitorItem } from '@/types/workflows';
import { diffSnapshots, listSnapshots } from './snapshots';

const KEY = 'freshnessMonitors';

export async function listMonitors(): Promise<FreshnessMonitorItem[]> {
  const result = await chrome.storage.local.get(KEY);
  return (result[KEY] as FreshnessMonitorItem[] | undefined) ?? [];
}

export async function saveMonitor(item: FreshnessMonitorItem): Promise<void> {
  const all = await listMonitors();
  const idx = all.findIndex((m) => m.id === item.id || m.url === item.url);
  if (idx >= 0) all[idx] = item;
  else all.unshift(item);
  await chrome.storage.local.set({ [KEY]: all.slice(0, 100) });
}

export async function deleteMonitor(id: string): Promise<void> {
  const all = await listMonitors();
  await chrome.storage.local.set({ [KEY]: all.filter((m) => m.id !== id) });
}

export async function getFreshnessChanges(url: string) {
  const snaps = (await listSnapshots())
    .filter((s) => s.url === url)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (snaps.length < 2) {
    return {
      available: false as const,
      message: 'Need at least two saved snapshots for this URL to detect freshness changes.',
      reminders: [] as string[],
    };
  }
  const before = snaps[snaps.length - 2];
  const after = snaps[snaps.length - 1];
  const diff = diffSnapshots(before, after);
  return {
    available: true as const,
    before,
    after,
    diff,
    reminders: [
      'Content changes alone do not prove ranking or traffic impact.',
      'If Search Console is connected later, compare clicks/impressions alongside this history without implying causation.',
    ],
  };
}

export function dueReviews(monitors: FreshnessMonitorItem[], now = new Date()): FreshnessMonitorItem[] {
  return monitors.filter((m) => m.reviewBy && new Date(m.reviewBy).getTime() <= now.getTime());
}
