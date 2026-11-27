/**
 * Secure backend client scaffolding.
 * Never embed API secrets in the extension. All privileged fetches go through your API.
 */

export interface BackendConfig {
  baseUrl: string;
  /** Opaque session token from your auth flow — stored only after user sign-in. */
  sessionToken?: string;
}

export interface FetchUrlRequest {
  url: string;
  followRedirects?: boolean;
}

export interface FetchUrlResult {
  ok: boolean;
  url: string;
  finalUrl?: string;
  status?: number;
  headers?: Record<string, string>;
  redirectChain?: string[];
  robotsTxt?: string;
  error?: string;
  source: 'backend';
}

export interface GscAuthStatus {
  connected: boolean;
  email?: string;
  siteUrl?: string;
  message: string;
}

export interface BillingStatus {
  plan: 'free' | 'pro' | 'agency';
  status: 'none' | 'active' | 'past_due' | 'canceled';
  portalUrl?: string;
  message: string;
}

export interface CloudAiRequest {
  promptSummary: string;
  consent: boolean;
}

export interface CloudAiResult {
  ok: boolean;
  text?: string;
  error?: string;
  source: 'backend-ai';
}

const STORAGE_KEY = 'backendConfig';

export async function getBackendConfig(): Promise<BackendConfig | null> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return (result[STORAGE_KEY] as BackendConfig | undefined) ?? null;
}

export async function saveBackendConfig(config: BackendConfig | null): Promise<void> {
  if (!config) {
    await chrome.storage.local.remove(STORAGE_KEY);
    return;
  }
  await chrome.storage.local.set({ [STORAGE_KEY]: config });
}

export function isBackendConfigured(config: BackendConfig | null | undefined): boolean {
  return Boolean(config?.baseUrl?.startsWith('https://'));
}

async function apiFetch<T>(
  path: string,
  init?: RequestInit & { config?: BackendConfig | null },
): Promise<T> {
  const config = init?.config ?? (await getBackendConfig());
  if (!isBackendConfigured(config)) {
    throw new Error('Backend not configured. Set an https API base URL in Settings.');
  }
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (config?.sessionToken) headers.Authorization = `Bearer ${config.sessionToken}`;

  const res = await fetch(`${config!.baseUrl.replace(/\/$/, '')}${path}`, {
    ...init,
    headers,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Backend ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

/** GET robots.txt / headers / redirects via trusted backend (SSRF-safe). */
export async function backendFetchUrl(req: FetchUrlRequest): Promise<FetchUrlResult> {
  try {
    return await apiFetch<FetchUrlResult>('/api/seo/fetch', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  } catch (e) {
    return {
      ok: false,
      url: req.url,
      error: e instanceof Error ? e.message : 'Backend fetch failed',
      source: 'backend',
    };
  }
}

export async function getGscStatus(): Promise<GscAuthStatus> {
  try {
    return await apiFetch<GscAuthStatus>('/api/gsc/status');
  } catch {
    return {
      connected: false,
      message: 'Connect Google Search Console via a secure backend OAuth flow (not embedded in the extension).',
    };
  }
}

export async function getBillingStatus(): Promise<BillingStatus> {
  try {
    return await apiFetch<BillingStatus>('/api/billing/status');
  } catch {
    return {
      plan: 'free',
      status: 'none',
      message: 'Subscription billing requires a backend (Stripe Customer Portal, etc.). Local builds can use Settings → Dev plan override.',
    };
  }
}

export async function requestCloudAi(req: CloudAiRequest): Promise<CloudAiResult> {
  if (!req.consent) {
    return { ok: false, error: 'Cloud AI requires explicit consent.', source: 'backend-ai' };
  }
  try {
    return await apiFetch<CloudAiResult>('/api/ai/seo-advice', {
      method: 'POST',
      body: JSON.stringify(req),
    });
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Cloud AI unavailable',
      source: 'backend-ai',
    };
  }
}

export const BACKEND_ENDPOINTS_DOC = `
Suggested backend routes (implement server-side with auth, SSRF protection, rate limits):
POST /api/seo/fetch          → status, redirects, X-Robots-Tag, robots.txt excerpt
GET  /api/gsc/status         → OAuth connection status
GET  /api/gsc/performance    → impressions/clicks/queries for a site/url
GET  /api/billing/status     → plan + portal URL
POST /api/billing/checkout   → Stripe Checkout session
POST /api/ai/seo-advice      → paid LLM with server-held keys
POST /api/reports/share      → optional public report links
`.trim();
