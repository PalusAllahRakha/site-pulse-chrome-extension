import { getTargetTab, AnalysisError } from './analyze';
import { isRestrictedUrl } from '@/utils/url';

async function ensureScript(tabId: number) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  }
}

async function ensureHostAccess(url: string) {
  try {
    const origin = new URL(url).origin + '/*';
    const has = await chrome.permissions.contains({ origins: [origin] });
    if (has) return;
    const granted = await chrome.permissions.request({ origins: ['http://*/*', 'https://*/*'] });
    if (!granted) {
      throw new AnalysisError(
        'Permission needed to highlight issues on web pages. Allow access when Chrome prompts you.',
        'inject',
      );
    }
  } catch (e) {
    if (e instanceof AnalysisError) throw e;
  }
}

export async function sendOverlayMessage(
  type: string,
  payload?: unknown,
  opts?: { pageUrl?: string; focusTab?: boolean },
) {
  const tab = await getTargetTab(opts?.pageUrl, { openIfMissing: Boolean(opts?.pageUrl) });
  const href = tab.url || tab.pendingUrl;
  if (!href || isRestrictedUrl(href)) {
    throw new AnalysisError(
      'Open the audited webpage in a browser tab first. Overlays cannot run on extension or Chrome pages.',
      'restricted',
    );
  }

  await ensureHostAccess(href);

  try {
    await ensureScript(tab.id!);
  } catch {
    throw new AnalysisError(
      'Could not inject into the page. Refresh that tab, keep it open, then try again.',
      'inject',
    );
  }

  if (opts?.focusTab !== false) {
    try {
      await chrome.tabs.update(tab.id!, { active: true });
      if (tab.windowId !== undefined) {
        await chrome.windows.update(tab.windowId, { focused: true });
      }
    } catch {
      /* best-effort focus */
    }
  }

  return chrome.tabs.sendMessage(tab.id!, { type, payload });
}

export async function reviewIssueOnPage(input: {
  kind: 'issue' | 'checklist';
  key: string;
  label?: string;
  pageUrl?: string;
}) {
  const { pageUrl, ...payload } = input;
  return sendOverlayMessage('REVIEW_ON_PAGE', payload, { pageUrl, focusTab: true }) as Promise<{
    ok: boolean;
    found: boolean;
    note?: string;
  }>;
}
