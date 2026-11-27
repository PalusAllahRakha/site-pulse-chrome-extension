import type { PageSnapshot, SeoAnalysis } from '@/types';
import { analyzePage } from '@/analysis';
import { isRestrictedUrl, isSameOrigin, normalizeUrl } from '@/utils/url';

export interface CrawlPageResult {
  url: string;
  ok: boolean;
  analysis?: SeoAnalysis;
  error?: string;
  inboundFrom: string[];
  outboundInternal: string[];
  score?: number;
  title?: string | null;
}

export interface CrawlReport {
  origin: string;
  startedAt: string;
  finishedAt: string;
  pages: CrawlPageResult[];
  orphans: string[];
  linkGraph: Array<{ from: string; to: string }>;
  note: string;
}

type CrawlExtract = {
  url: string;
  title: string | null;
  description: string | null;
  canonical: string | null;
  robots: string | null;
  viewport: string | null;
  charset: string | null;
  language: string | null;
  titleCount: number;
  canonicalCount: number;
  headings: PageSnapshot['headings'];
  links: string[];
  wordCount: number;
  sample: string;
  isHttps: boolean;
};

function emptyPerformance(): PageSnapshot['performance'] {
  return {
    lcpMs: null,
    cls: null,
    ttfbMs: null,
    fcpMs: null,
    source: 'unavailable',
    notes: ['Performance not collected during multi-page crawl.'],
  };
}

function toSnapshot(data: CrawlExtract): PageSnapshot {
  const noindex = /noindex/i.test(data.robots || '');
  const nofollow = /nofollow/i.test(data.robots || '');
  return {
    url: data.url,
    domain: new URL(data.url).hostname.replace(/^www\./, ''),
    analyzedAt: new Date().toISOString(),
    meta: {
      title: data.title,
      titleCount: data.titleCount,
      titleLength: data.title?.length ?? 0,
      description: data.description,
      descriptionLength: data.description?.length ?? 0,
      canonical: data.canonical,
      canonicalCount: data.canonicalCount,
      robots: data.robots,
      viewport: data.viewport,
      charset: data.charset,
      language: data.language,
      author: null,
      themeColor: null,
      refresh: null,
    },
    headings: data.headings,
    images: [],
    links: data.links.map((href) => ({
      href,
      text: '',
      isInternal: isSameOrigin(href, data.url),
      isExternal: !isSameOrigin(href, data.url),
      emptyText: true,
      emptyHref: false,
      targetBlank: false,
      rel: '',
      hasNoopener: false,
      nofollow: false,
      sponsored: false,
      ugc: false,
      hasFragment: href.includes('#'),
      issues: [],
    })),
    structuredData: [],
    social: {
      ogTitle: null,
      ogDescription: null,
      ogImage: null,
      ogUrl: null,
      ogType: null,
      twitterCard: null,
      twitterTitle: null,
      twitterDescription: null,
      twitterImage: null,
    },
    technical: {
      isHttps: data.isHttps,
      url: data.url,
      urlLength: data.url.length,
      hasQueryParams: new URL(data.url).search.length > 1,
      hasFragment: new URL(data.url).hash.length > 1,
      pathname: new URL(data.url).pathname,
      hostname: new URL(data.url).hostname,
    },
    indexability: {
      noindex,
      nofollow,
      noarchive: false,
      nosnippet: false,
      robotsDirectives: (data.robots || '')
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean),
      canonical: data.canonical,
      canonicalMismatch: false,
      multipleCanonicals: data.canonicalCount > 1,
      sitemapRefs: [],
      hreflang: [],
      httpStatus: null,
      httpStatusSource: 'unavailable',
      soft404Signals: [],
      notes: ['Crawl snapshot is a lightweight same-origin extract.'],
    },
    performance: emptyPerformance(),
    wordCount: data.wordCount,
    bodyTextSample: data.sample,
  };
}

async function extractInTab(tabId: number): Promise<CrawlExtract> {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const title = document.title || null;
      const description =
        document.querySelector('meta[name="description" i]')?.getAttribute('content') ?? null;
      const canonical =
        document.querySelector('link[rel="canonical" i]')?.getAttribute('href') ?? null;
      const robots = document.querySelector('meta[name="robots" i]')?.getAttribute('content') ?? null;
      const links = Array.from(document.querySelectorAll('a[href]'))
        .slice(0, 200)
        .map((a) => (a as HTMLAnchorElement).href)
        .filter(Boolean);
      const headings = Array.from(document.querySelectorAll('h1,h2,h3'))
        .slice(0, 40)
        .map((el, index) => {
          const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
          return {
            level: Number(el.tagName.substring(1)),
            text,
            empty: text.length === 0,
            index,
          };
        });
      const body = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
      const words = body.split(/\s+/).filter(Boolean);
      return {
        url: location.href,
        title,
        description,
        canonical,
        robots,
        viewport: document.querySelector('meta[name="viewport" i]')?.getAttribute('content') ?? null,
        charset: document.characterSet || null,
        language: document.documentElement.lang || null,
        titleCount: document.querySelectorAll('title').length,
        canonicalCount: document.querySelectorAll('link[rel="canonical" i]').length,
        headings,
        links,
        wordCount: words.length,
        sample: body.slice(0, 2000),
        isHttps: location.protocol === 'https:',
      };
    },
  });
  if (!result) throw new Error('No extract result');
  return result as CrawlExtract;
}

/**
 * Same-origin crawl of open tabs (optional `tabs` permission helps discovery).
 * Does not fetch remote URLs over the network.
 */
export async function crawlSameOriginFromOpenTabs(options?: {
  maxPages?: number;
  seedUrl?: string;
}): Promise<CrawlReport> {
  const maxPages = options?.maxPages ?? 25;
  const startedAt = new Date().toISOString();
  const tabs = await chrome.tabs.query({});
  const seed =
    options?.seedUrl ||
    tabs.find((t) => t.active && t.url)?.url ||
    tabs.find((t) => t.url && !isRestrictedUrl(t.url))?.url;

  if (!seed || isRestrictedUrl(seed)) {
    return {
      origin: '',
      startedAt,
      finishedAt: new Date().toISOString(),
      pages: [],
      orphans: [],
      linkGraph: [],
      note: 'No analyzable seed tab. Open same-origin pages, grant optional Tabs permission if needed, then run again.',
    };
  }

  const origin = new URL(seed).origin;
  const candidates = tabs
    .filter((t) => t.id !== undefined && t.url && isSameOrigin(t.url, seed) && !isRestrictedUrl(t.url))
    .slice(0, maxPages);

  const pages: CrawlPageResult[] = [];
  const linkGraph: Array<{ from: string; to: string }> = [];
  const inbound = new Map<string, Set<string>>();

  for (const tab of candidates) {
    const url = tab.url!;
    try {
      const data = await extractInTab(tab.id!);
      const snapshot = toSnapshot(data);
      const outbound = [...new Set(
        data.links
          .map((h) => {
            try {
              return normalizeUrl(h);
            } catch {
              return null;
            }
          })
          .filter((h): h is string => Boolean(h && isSameOrigin(h, seed))),
      )];
      for (const to of outbound) {
        linkGraph.push({ from: url, to });
        if (!inbound.has(to)) inbound.set(to, new Set());
        inbound.get(to)!.add(url);
      }
      const analysis = analyzePage(snapshot);
      pages.push({
        url,
        ok: true,
        analysis,
        score: analysis.score.total,
        title: snapshot.meta.title,
        inboundFrom: [],
        outboundInternal: outbound,
      });
    } catch (e) {
      pages.push({
        url,
        ok: false,
        error: e instanceof Error ? e.message : 'Extract failed',
        inboundFrom: [],
        outboundInternal: [],
      });
    }
  }

  for (const page of pages) {
    page.inboundFrom = [...(inbound.get(page.url) || [])];
  }

  const orphans = pages
    .filter((p) => p.ok && p.url !== seed && (inbound.get(p.url)?.size ?? 0) === 0)
    .map((p) => p.url);

  return {
    origin,
    startedAt,
    finishedAt: new Date().toISOString(),
    pages,
    orphans,
    linkGraph,
    note: 'Same-origin only from open tabs. Remote sitewide crawling needs a backend fetch layer.',
  };
}
