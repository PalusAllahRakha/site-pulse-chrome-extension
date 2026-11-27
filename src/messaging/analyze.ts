import type { PageSnapshot, SeoAnalysis } from '@/types';
import { analyzePage } from '@/analysis';
import { enrichIndexability } from '@/premium/indexability';
import { isRestrictedUrl } from '@/utils/url';
import { saveAudit } from '@/storage/history';

export class AnalysisError extends Error {
  code: 'restricted' | 'no_tab' | 'inject' | 'extract' | 'unknown';

  constructor(
    message: string,
    code: 'restricted' | 'no_tab' | 'inject' | 'extract' | 'unknown',
  ) {
    super(message);
    this.name = 'AnalysisError';
    this.code = code;
  }
}

async function ensureContentScript(tabId: number): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
  }
}

function tabHref(tab: chrome.tabs.Tab): string | undefined {
  return tab.url || tab.pendingUrl || undefined;
}

function urlsLooselyMatch(a: string, b: string): boolean {
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    return (
      ua.origin === ub.origin &&
      ua.pathname.replace(/\/$/, '') === ub.pathname.replace(/\/$/, '')
    );
  } catch {
    return a === b;
  }
}

function waitForTabLoad(tabId: number, timeoutMs = 25000): Promise<chrome.tabs.Tab> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const onUpdated = (id: number, info: { status?: string }, tab: chrome.tabs.Tab) => {
      if (id !== tabId) return;
      if (info.status === 'complete') finish(tab);
    };
    const cleanup = () => {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
    const finish = (tab: chrome.tabs.Tab) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(tab);
    };
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new AnalysisError(message, 'inject'));
    };
    const timer = setTimeout(() => {
      void chrome.tabs.get(tabId).then(
        (tab) => {
          if (tab.status === 'complete') finish(tab);
          else fail('Timed out waiting for the audited page to load.');
        },
        () => fail('The audited page tab was closed before it finished loading.'),
      );
    }, timeoutMs);
    chrome.tabs.onUpdated.addListener(onUpdated);
    void chrome.tabs.get(tabId).then((tab) => {
      if (tab.status === 'complete' && tabHref(tab) && !isRestrictedUrl(tabHref(tab))) finish(tab);
    });
  });
}

async function openPreferredTab(preferredUrl: string): Promise<chrome.tabs.Tab> {
  if (isRestrictedUrl(preferredUrl)) {
    throw new AnalysisError(
      'That URL cannot be opened for overlays (Chrome / extension pages are blocked).',
      'restricted',
    );
  }
  const created = await chrome.tabs.create({ url: preferredUrl, active: true });
  if (created.id === undefined) {
    throw new AnalysisError('Could not open the audited webpage.', 'no_tab');
  }
  return waitForTabLoad(created.id);
}

/**
 * Resolve the webpage tab to act on.
 * Workspace/report/options are chrome-extension pages — never treat those as the target.
 * When preferredUrl is set and no matching tab exists, open that URL.
 */
export async function getTargetTab(
  preferredUrl?: string,
  opts?: { openIfMissing?: boolean },
): Promise<chrome.tabs.Tab> {
  const openIfMissing = opts?.openIfMissing !== false;
  const all = await chrome.tabs.query({});
  const usable = all.filter((t) => {
    const href = tabHref(t);
    return t.id !== undefined && href && !isRestrictedUrl(href);
  });

  if (preferredUrl) {
    const exact = usable.find((t) => tabHref(t) === preferredUrl);
    if (exact) return exact;
    const loose = usable.find((t) => urlsLooselyMatch(tabHref(t)!, preferredUrl));
    if (loose) return loose;

    if (openIfMissing && !isRestrictedUrl(preferredUrl)) {
      return openPreferredTab(preferredUrl);
    }
  }

  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeHref = active ? tabHref(active) : undefined;
  if (active?.id && activeHref && !isRestrictedUrl(activeHref)) return active;

  const sorted = [...usable].sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (sorted[0]) return sorted[0];

  if (preferredUrl && openIfMissing && !isRestrictedUrl(preferredUrl)) {
    return openPreferredTab(preferredUrl);
  }

  throw new AnalysisError(
    preferredUrl
      ? 'Open the audited webpage in a tab, then try Review again.'
      : 'No analyzable webpage tab found. Open a normal http(s) page first.',
    'no_tab',
  );
}

export async function getActiveTab(): Promise<chrome.tabs.Tab> {
  return getTargetTab(undefined, { openIfMissing: false });
}

export async function analyzeActiveTab(): Promise<SeoAnalysis> {
  const tab = await getTargetTab(undefined, { openIfMissing: false });
  if (isRestrictedUrl(tabHref(tab))) {
    throw new AnalysisError(
      'This page cannot be analyzed. Chrome internal pages, the Web Store, and other restricted URLs are blocked by the browser.',
      'restricted',
    );
  }

  try {
    await ensureContentScript(tab.id!);
  } catch {
    throw new AnalysisError(
      'Could not access this page. Try refreshing the tab, then open SitePulse again.',
      'inject',
    );
  }

  let snapshot: PageSnapshot;
  try {
    const response = await chrome.tabs.sendMessage(tab.id!, { type: 'ANALYZE_PAGE' });
    if (!response || response.type === 'ANALYSIS_ERROR') {
      throw new Error(response?.payload?.message || 'Extraction failed');
    }
    snapshot = response.payload as PageSnapshot;
  } catch (e) {
    throw new AnalysisError(
      e instanceof Error ? e.message : 'Failed to extract page data.',
      'extract',
    );
  }

  const analysis = analyzePage(snapshot);
  const enriched = enrichIndexability(snapshot);
  analysis.snapshot.indexability = enriched.signals;
  const existingTitles = new Set(analysis.issues.map((i) => i.title));
  for (const issue of enriched.issues) {
    if (!existingTitles.has(issue.title)) analysis.issues.push(issue);
  }

  try {
    await saveAudit(analysis);
  } catch {
    /* ignore */
  }

  try {
    const { saveSnapshot } = await import('@/workflows/snapshots');
    await saveSnapshot(analysis, { label: 'Auto' });
  } catch {
    /* ignore */
  }

  return analysis;
}
