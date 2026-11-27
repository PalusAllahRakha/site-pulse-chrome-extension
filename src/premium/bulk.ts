import { validatePublicHttpUrl } from '@/utils/url';

export type BulkJobStatus = 'idle' | 'running' | 'paused' | 'canceled' | 'completed';

export interface BulkUrlResult {
  url: string;
  status: 'pending' | 'success' | 'error' | 'skipped';
  error?: string;
  score?: number;
}

export interface BulkJob {
  id: string;
  urls: BulkUrlResult[];
  status: BulkJobStatus;
  createdAt: string;
  updatedAt: string;
  maxUrls: number;
}

export function createBulkJob(rawUrls: string[], maxUrls: number): BulkJob {
  const cleaned = [...new Set(rawUrls.map((u) => u.trim()).filter(Boolean))].slice(0, maxUrls);
  const urls: BulkUrlResult[] = cleaned.map((url) => {
    const v = validatePublicHttpUrl(url);
    if (!v.ok) return { url, status: 'skipped', error: v.error };
    return { url, status: 'pending' };
  });

  const now = new Date().toISOString();
  return {
    id: `bulk_${Date.now()}`,
    urls,
    status: 'idle',
    createdAt: now,
    updatedAt: now,
    maxUrls,
  };
}

export function parseCsvUrls(csvText: string): string[] {
  return csvText
    .split(/\r?\n/)
    .flatMap((line) => line.split(','))
    .map((cell) => cell.trim().replace(/^"|"$/g, ''))
    .filter((cell) => /^https?:\/\//i.test(cell));
}

/**
 * Bulk analysis of arbitrary remote URLs requires a rate-limited backend.
 * This client workflow tracks jobs and validates URLs; live multi-URL fetching
 * is intentionally not performed from the extension to avoid SSRF/abuse risks.
 */
export function getBulkLimitationMessage(): string {
  return 'Bulk remote auditing requires a secure backend with URL validation, SSRF protection, and rate limits. Local job setup, CSV import, progress UI, and export scaffolding are available now.';
}
