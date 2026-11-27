import type { IndexabilitySignals, PageSnapshot, SeoIssue } from '@/types';

/**
 * Advanced indexability intelligence using browser-available signals.
 * Server-side checks (X-Robots-Tag, robots.txt fetch, redirect chains, HTTP status)
 * require a secure backend — call enrichIndexabilityWithBackend when configured.
 */
export function enrichIndexability(snapshot: PageSnapshot): {
  signals: IndexabilitySignals;
  issues: SeoIssue[];
} {
  const signals: IndexabilitySignals = {
    ...snapshot.indexability,
    notes: [
      ...snapshot.indexability.notes,
      'Redirect chains/loops require server-side URL fetching with SSRF protections.',
      'Robots.txt and sitemap inclusion checks require a trusted backend fetch.',
      'X-Robots-Tag is an HTTP response header and is not readable from page DOM alone.',
    ],
  };

  const issues: SeoIssue[] = [];

  if (signals.soft404Signals.length > 0) {
    issues.push({
      id: 'soft404-signals',
      title: 'Potential soft 404 signals',
      severity: 'high',
      category: 'indexability',
      description: 'Page content resembles an error page while still returning a normal document.',
      evidence: signals.soft404Signals.join('; '),
      recommendation: 'Confirm the HTTP status is 404/410 for missing pages, or restore real content.',
      affectsScore: true,
      scoreDeduction: 12,
      source: 'inferred',
      confidence: 'medium',
      impact: 'May waste crawl budget or confuse search engines about page availability.',
      fixChecklist: [
        'Verify actual HTTP status in DevTools Network panel',
        'Ensure error pages return 404 or 410',
        'Avoid thin “not found” content on 200 responses',
      ],
    });
  }

  if (signals.hreflang.length > 0) {
    const langs = signals.hreflang.map((h) => h.lang.toLowerCase());
    const duplicates = langs.filter((l, i) => langs.indexOf(l) !== i);
    if (duplicates.length > 0) {
      issues.push({
        id: 'hreflang-duplicate',
        title: 'Duplicate hreflang values',
        severity: 'medium',
        category: 'indexability',
        description: 'Repeated hreflang language codes were detected.',
        evidence: `Duplicates: ${[...new Set(duplicates)].join(', ')}`,
        recommendation: 'Each language/region code should map to a single URL.',
        affectsScore: true,
        scoreDeduction: 6,
        source: 'browser',
        confidence: 'high',
        impact: 'Conflicting hreflang signals can reduce correct regional targeting.',
        fixChecklist: [
          'Audit all rel=alternate hreflang links',
          'Ensure bidirectional annotations where applicable',
          'Include x-default when appropriate',
        ],
      });
    }

    const missingSelf = !signals.hreflang.some((h) => {
      try {
        return new URL(h.href, snapshot.url).href.replace(/\/$/, '') === snapshot.url.replace(/\/$/, '');
      } catch {
        return false;
      }
    });
    if (missingSelf) {
      issues.push({
        id: 'hreflang-self',
        title: 'Hreflang may be missing self-reference',
        severity: 'low',
        category: 'indexability',
        description: 'No hreflang entry clearly matching the current URL was found.',
        evidence: `${signals.hreflang.length} hreflang entries present`,
        recommendation: 'Include a self-referencing hreflang annotation for the current page.',
        affectsScore: false,
        scoreDeduction: 0,
        source: 'inferred',
        confidence: 'medium',
        fixChecklist: ['Add self-referencing hreflang', 'Validate language codes (ISO formats)'],
      });
    }
  }

  if (signals.noindex) {
    issues.push({
      id: 'idx-noindex-detail',
      title: 'Indexing restricted by noindex',
      severity: 'critical',
      category: 'indexability',
      description: 'A robots directive requests that this page not be indexed.',
      evidence: signals.robotsDirectives.join(', ') || 'noindex',
      recommendation: 'Remove noindex if the page should be discoverable in search.',
      affectsScore: false, // already scored in core engine
      scoreDeduction: 0,
      source: 'browser',
      confidence: 'high',
      impact: 'Page is unlikely to appear in search results while noindex remains.',
      fixChecklist: [
        'Confirm intent (staging vs production)',
        'Remove meta robots noindex',
        'Check for X-Robots-Tag via server response (requires header inspection)',
        'Request indexing after fix if needed (Search Console)',
      ],
    });
  }

  return { signals, issues };
}

/** When a backend is configured, merge HTTP/robots signals into indexability. */
export async function enrichIndexabilityWithBackend(snapshot: PageSnapshot): Promise<{
  signals: IndexabilitySignals;
  issues: SeoIssue[];
}> {
  const base = enrichIndexability(snapshot);
  try {
    const { getBackendConfig, isBackendConfigured, backendFetchUrl } = await import('@/backend/client');
    const config = await getBackendConfig();
    if (!isBackendConfigured(config)) return base;

    const result = await backendFetchUrl({ url: snapshot.url, followRedirects: true });
    if (!result.ok) {
      return {
        signals: {
          ...base.signals,
          notes: [...base.signals.notes, result.error || 'Backend fetch failed'],
        },
        issues: base.issues,
      };
    }

    const xRobots = result.headers?.['x-robots-tag'] || result.headers?.['X-Robots-Tag'];
    const signals: IndexabilitySignals = {
      ...base.signals,
      httpStatus: result.status ?? null,
      httpStatusSource: 'server',
      notes: [
        ...base.signals.notes.filter((n) => !n.includes('require')),
        result.finalUrl ? `Final URL: ${result.finalUrl}` : '',
        result.redirectChain?.length ? `Redirects: ${result.redirectChain.join(' → ')}` : '',
        xRobots ? `X-Robots-Tag: ${xRobots}` : '',
        result.robotsTxt ? 'robots.txt excerpt retrieved via backend.' : '',
      ].filter(Boolean),
    };

    const issues = [...base.issues];
    if (result.status && result.status >= 400) {
      issues.push({
        id: 'http-status-backend',
        title: `HTTP status ${result.status}`,
        severity: 'critical',
        category: 'indexability',
        description: 'Backend fetch reported a non-success HTTP status for this URL.',
        evidence: `Status ${result.status}${result.finalUrl ? ` → ${result.finalUrl}` : ''}`,
        recommendation: 'Fix the server response or redirect to a healthy URL before expecting indexation.',
        affectsScore: true,
        scoreDeduction: 20,
        source: 'server',
        confidence: 'high',
      });
    }
    if (xRobots && /noindex/i.test(xRobots)) {
      issues.push({
        id: 'x-robots-noindex',
        title: 'X-Robots-Tag includes noindex',
        severity: 'critical',
        category: 'indexability',
        description: 'HTTP header asks crawlers not to index this URL.',
        evidence: xRobots,
        recommendation: 'Remove noindex from X-Robots-Tag if this page should appear in search.',
        affectsScore: true,
        scoreDeduction: 25,
        source: 'server',
        confidence: 'high',
      });
    }

    return { signals, issues };
  } catch {
    return base;
  }
}
