const RESTRICTED_PROTOCOLS = ['chrome:', 'chrome-extension:', 'edge:', 'about:', 'devtools:', 'view-source:'];
const RESTRICTED_HOSTS = ['chrome.google.com', 'chromewebstore.google.com'];

export function isRestrictedUrl(url: string | undefined | null): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    if (RESTRICTED_PROTOCOLS.some((p) => url.startsWith(p))) return true;
    if (parsed.protocol === 'file:') return false;
    if (RESTRICTED_HOSTS.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`))) {
      return parsed.pathname.includes('/webstore') || parsed.hostname.includes('chromewebstore');
    }
    return false;
  } catch {
    return true;
  }
}

export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function shortenUrl(url: string, max = 48): string {
  try {
    const u = new URL(url);
    const display = `${u.hostname}${u.pathname}${u.search}`;
    return display.length > max ? `${display.slice(0, max - 1)}…` : display;
  } catch {
    return url.length > max ? `${url.slice(0, max - 1)}…` : url;
  }
}

export function isSameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = '';
    let path = u.pathname;
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    u.pathname = path;
    return u.toString();
  } catch {
    return url;
  }
}

export function isPrivateOrLocalUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') return true;
    if (hostname.endsWith('.local') || hostname.endsWith('.internal')) return true;
    if (/^10\./.test(hostname)) return true;
    if (/^192\.168\./.test(hostname)) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname)) return true;
    if (/^169\.254\./.test(hostname)) return true;
    return false;
  } catch {
    return true;
  }
}

export function validatePublicHttpUrl(url: string): { ok: boolean; error?: string } {
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol)) {
      return { ok: false, error: 'Only http and https URLs are allowed.' };
    }
    if (isPrivateOrLocalUrl(url)) {
      return { ok: false, error: 'Private and local network URLs are blocked.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Invalid URL.' };
  }
}
