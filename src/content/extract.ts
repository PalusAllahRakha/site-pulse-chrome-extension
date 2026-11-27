import type {
  HeadingNode,
  HreflangEntry,
  ImageFinding,
  IndexabilitySignals,
  LinkFinding,
  MetaData,
  PageSnapshot,
  PerformanceSignals,
  SocialMeta,
  StructuredDataItem,
  TechnicalSignals,
} from '@/types';
import { normalizeUrl } from '@/utils/url';

const MAX_IMAGES = 200;
const MAX_LINKS = 300;
const MAX_HEADINGS = 150;
const MAX_BODY_SAMPLE = 8000;

function metaContent(name: string): string | null {
  const el =
    document.querySelector(`meta[name="${name}" i]`) ||
    document.querySelector(`meta[property="${name}" i]`);
  const content = el?.getAttribute('content');
  return content !== null && content !== undefined ? content : null;
}

function extractMeta(): MetaData {
  const titles = Array.from(document.querySelectorAll('title'));
  const title = titles[0]?.textContent?.trim() ?? null;
  const descriptionEl = document.querySelector('meta[name="description" i]');
  const description = descriptionEl?.getAttribute('content') ?? null;
  const canonicals = Array.from(document.querySelectorAll('link[rel="canonical" i]'));
  const canonical = canonicals[0]?.getAttribute('href') ?? null;
  const charset =
    document.characterSet ||
    document.querySelector('meta[charset]')?.getAttribute('charset') ||
    metaContent('charset');

  return {
    title,
    titleCount: titles.length,
    titleLength: title?.length ?? 0,
    description,
    descriptionLength: description?.length ?? 0,
    canonical,
    canonicalCount: canonicals.length,
    robots: metaContent('robots'),
    viewport: metaContent('viewport'),
    charset: charset || null,
    language: document.documentElement.lang || null,
    author: metaContent('author'),
    themeColor: metaContent('theme-color'),
    refresh: metaContent('refresh'),
  };
}

function extractHeadings(): HeadingNode[] {
  const nodes = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).slice(0, MAX_HEADINGS);
  return nodes.map((el, index) => {
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      level: Number(el.tagName.substring(1)),
      text,
      empty: text.length === 0,
      index,
    };
  });
}

function extractImages(): ImageFinding[] {
  const imgs = Array.from(document.querySelectorAll('img')).slice(0, MAX_IMAGES);
  return imgs.map((img) => {
    const hasAltAttr = img.hasAttribute('alt');
    const alt = hasAltAttr ? img.getAttribute('alt') : null;
    const width = img.width || Number(img.getAttribute('width')) || null;
    const height = img.height || Number(img.getAttribute('height')) || null;
    const naturalWidth = img.naturalWidth || null;
    const naturalHeight = img.naturalHeight || null;
    const potentiallyOversized =
      (naturalWidth !== null && naturalWidth > 2500) ||
      (naturalHeight !== null && naturalHeight > 2500) ||
      (width !== null && width > 2000);

    return {
      src: img.currentSrc || img.src || img.getAttribute('src') || '',
      alt,
      hasAltAttr,
      emptyAlt: hasAltAttr && (alt ?? '').trim() === '',
      width,
      height,
      loading: img.getAttribute('loading'),
      naturalWidth,
      naturalHeight,
      potentiallyOversized,
    };
  });
}

function extractLinks(pageUrl: string): LinkFinding[] {
  let origin = '';
  try {
    origin = new URL(pageUrl).origin;
  } catch {
    origin = location.origin;
  }

  const anchors = Array.from(document.querySelectorAll('a')).slice(0, MAX_LINKS);
  return anchors.map((a) => {
    const hrefAttr = a.getAttribute('href');
    const href = a.href || hrefAttr || '';
    const text = (a.textContent || '').replace(/\s+/g, ' ').trim() || a.getAttribute('aria-label') || '';
    const rel = (a.getAttribute('rel') || '').toLowerCase();
    const relParts = rel.split(/\s+/).filter(Boolean);
    let isInternal = false;
    let isExternal = false;
    try {
      const u = new URL(href, pageUrl);
      isInternal = u.origin === origin;
      isExternal = !isInternal && (u.protocol === 'http:' || u.protocol === 'https:');
    } catch {
      isInternal = false;
      isExternal = false;
    }

    const emptyHref = !hrefAttr || hrefAttr.trim() === '' || hrefAttr.trim() === '#';
    const emptyText = text.trim() === '' && !a.querySelector('img[alt]');
    const targetBlank = a.target === '_blank';
    const hasNoopener = relParts.includes('noopener') || relParts.includes('noreferrer');
    const issues: string[] = [];
    if (emptyText) issues.push('missing text');
    if (emptyHref) issues.push('empty href');
    if (targetBlank && !hasNoopener) issues.push('target=_blank without noopener');

    return {
      href,
      text,
      isInternal,
      isExternal,
      emptyText,
      emptyHref,
      targetBlank,
      rel,
      hasNoopener,
      nofollow: relParts.includes('nofollow'),
      sponsored: relParts.includes('sponsored'),
      ugc: relParts.includes('ugc'),
      hasFragment: href.includes('#'),
      issues,
    };
  });
}

function extractStructuredData(): StructuredDataItem[] {
  const items: StructuredDataItem[] = [];

  document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
    const raw = script.textContent || '';
    let parsed: unknown = null;
    let parseError: string | null = null;
    const schemaTypes: string[] = [];
    try {
      parsed = JSON.parse(raw);
      const collect = (node: unknown) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(collect);
          return;
        }
        const obj = node as Record<string, unknown>;
        if (typeof obj['@type'] === 'string') schemaTypes.push(obj['@type']);
        if (Array.isArray(obj['@type'])) {
          obj['@type'].forEach((t) => typeof t === 'string' && schemaTypes.push(t));
        }
        if (obj['@graph']) collect(obj['@graph']);
      };
      collect(parsed);
    } catch (e) {
      parseError = e instanceof Error ? e.message : 'Invalid JSON';
    }
    items.push({ type: 'json-ld', raw: raw.slice(0, 5000), parsed, parseError, schemaTypes });
  });

  const microdata = document.querySelectorAll('[itemscope]');
  if (microdata.length > 0) {
    const types = Array.from(microdata)
      .map((el) => el.getAttribute('itemtype') || 'Item')
      .slice(0, 20);
    items.push({
      type: 'microdata',
      raw: `${microdata.length} itemscope element(s)`,
      parsed: { count: microdata.length, types },
      parseError: null,
      schemaTypes: types,
    });
  }

  return items;
}

function extractSocial(): SocialMeta {
  return {
    ogTitle: metaContent('og:title'),
    ogDescription: metaContent('og:description'),
    ogImage: metaContent('og:image'),
    ogUrl: metaContent('og:url'),
    ogType: metaContent('og:type'),
    twitterCard: metaContent('twitter:card'),
    twitterTitle: metaContent('twitter:title'),
    twitterDescription: metaContent('twitter:description'),
    twitterImage: metaContent('twitter:image') || metaContent('twitter:image:src'),
  };
}

function extractTechnical(url: string): TechnicalSignals {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    parsed = new URL(location.href);
  }
  return {
    isHttps: parsed.protocol === 'https:',
    url,
    urlLength: url.length,
    hasQueryParams: parsed.search.length > 1,
    hasFragment: parsed.hash.length > 1,
    pathname: parsed.pathname,
    hostname: parsed.hostname,
  };
}

function parseRobots(robots: string | null): {
  directives: string[];
  noindex: boolean;
  nofollow: boolean;
  noarchive: boolean;
  nosnippet: boolean;
} {
  const directives = (robots || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  return {
    directives,
    noindex: directives.includes('noindex'),
    nofollow: directives.includes('nofollow'),
    noarchive: directives.includes('noarchive'),
    nosnippet: directives.includes('nosnippet'),
  };
}

function extractHreflang(): HreflangEntry[] {
  return Array.from(document.querySelectorAll('link[rel="alternate" i][hreflang]'))
    .map((el) => ({
      lang: el.getAttribute('hreflang') || '',
      href: el.getAttribute('href') || '',
    }))
    .filter((e) => e.lang && e.href)
    .slice(0, 50);
}

function extractIndexability(meta: MetaData, url: string): IndexabilitySignals {
  const robots = parseRobots(meta.robots);
  const googlebot = parseRobots(metaContent('googlebot'));
  const allDirectives = [...new Set([...robots.directives, ...googlebot.directives])];

  const sitemapRefs = Array.from(document.querySelectorAll('a[href*="sitemap"]'))
    .map((a) => (a as HTMLAnchorElement).href)
    .filter((h) => /sitemap/i.test(h))
    .slice(0, 5);

  let canonicalMismatch = false;
  if (meta.canonical) {
    try {
      canonicalMismatch = normalizeUrl(meta.canonical) !== normalizeUrl(url);
    } catch {
      canonicalMismatch = meta.canonical !== url;
    }
  }

  const soft404Signals: string[] = [];
  const title = (meta.title || '').toLowerCase();
  if (/404|not found|page not found/.test(title)) soft404Signals.push('Title suggests 404');
  const h1 = document.querySelector('h1')?.textContent?.toLowerCase() || '';
  if (/404|not found|page not found/.test(h1)) soft404Signals.push('H1 suggests 404');

  return {
    noindex: robots.noindex || googlebot.noindex,
    nofollow: robots.nofollow || googlebot.nofollow,
    noarchive: robots.noarchive || googlebot.noarchive,
    nosnippet: robots.nosnippet || googlebot.nosnippet,
    robotsDirectives: allDirectives,
    canonical: meta.canonical,
    canonicalMismatch,
    multipleCanonicals: meta.canonicalCount > 1,
    sitemapRefs: [...new Set(sitemapRefs)],
    hreflang: extractHreflang(),
    httpStatus: null,
    httpStatusSource: 'unavailable',
    soft404Signals,
    notes: [
      'HTTP status, X-Robots-Tag, robots.txt and sitemap inclusion require server-side checks.',
      'Google indexation status cannot be determined from the page alone.',
    ],
  };
}

function extractBodyText(): { wordCount: number; sample: string } {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script,style,noscript,svg,iframe').forEach((el) => el.remove());
  const text = (clone.textContent || '').replace(/\s+/g, ' ').trim();
  const words = text.split(/\s+/).filter(Boolean);
  return {
    wordCount: words.length,
    sample: text.slice(0, MAX_BODY_SAMPLE),
  };
}

function extractPerformance(): PerformanceSignals {
  const notes: string[] = [
    'Collected at analysis time from the live page. Not a Lighthouse lab report.',
  ];
  let lcpMs: number | null = null;
  let cls: number | null = null;
  let ttfbMs: number | null = null;
  let fcpMs: number | null = null;
  let source: PerformanceSignals['source'] = 'unavailable';

  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav) {
      ttfbMs = Math.round(nav.responseStart);
      source = 'navigation-timing';
    }
    const paints = performance.getEntriesByType('paint') as PerformanceEntry[];
    const fcp = paints.find((p) => p.name === 'first-contentful-paint');
    if (fcp) fcpMs = Math.round(fcp.startTime);

    const lcpEntries = performance.getEntriesByType('largest-contentful-paint') as PerformanceEntry[];
    if (lcpEntries.length) {
      lcpMs = Math.round(lcpEntries[lcpEntries.length - 1]!.startTime);
      source = 'performance-observer';
    }

    const shiftEntries = performance.getEntriesByType('layout-shift') as Array<
      PerformanceEntry & { value?: number; hadRecentInput?: boolean }
    >;
    if (shiftEntries.length) {
      cls = Number(
        shiftEntries
          .filter((e) => !e.hadRecentInput)
          .reduce((sum, e) => sum + (e.value || 0), 0)
          .toFixed(3),
      );
      source = 'performance-observer';
    }

    if (lcpMs === null && cls === null) {
      notes.push('LCP/CLS may be incomplete when analysis runs before metrics settle; refresh and re-analyze.');
    }
  } catch {
    notes.push('Performance API unavailable in this context.');
  }

  return { lcpMs, cls, ttfbMs, fcpMs, source, notes };
}

export function extractPageSnapshot(): PageSnapshot {
  const url = location.href;
  const meta = extractMeta();
  const { wordCount, sample } = extractBodyText();

  return {
    url,
    domain: location.hostname.replace(/^www\./, ''),
    analyzedAt: new Date().toISOString(),
    meta,
    headings: extractHeadings(),
    images: extractImages(),
    links: extractLinks(url),
    structuredData: extractStructuredData(),
    social: extractSocial(),
    technical: extractTechnical(url),
    indexability: extractIndexability(meta, url),
    performance: extractPerformance(),
    wordCount,
    bodyTextSample: sample,
  };
}
