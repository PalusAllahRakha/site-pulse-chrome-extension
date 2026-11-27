import type { PageSnapshot, SeoAnalysis } from '@/types';

export type PageType =
  | 'homepage'
  | 'article'
  | 'product'
  | 'category'
  | 'landing'
  | 'docs'
  | 'unknown';

export interface SerpPreview {
  title: string;
  urlDisplay: string;
  description: string;
  titleLength: number;
  descriptionLength: number;
  titleLikelyTruncated: boolean;
  descriptionLikelyTruncated: boolean;
}

export interface PriorityAction {
  id: string;
  title: string;
  why: string;
  impact: 'critical' | 'high' | 'medium' | 'low';
  effort: 'quick' | 'moderate' | 'deeper';
  category: string;
}

export interface PageIntelligence {
  pageType: PageType;
  pageTypeConfidence: number;
  pageTypeEvidence: string[];
  serp: SerpPreview;
  priorityActions: PriorityAction[];
  schemaSummary: {
    types: string[];
    hasProduct: boolean;
    hasArticle: boolean;
    hasFaq: boolean;
    hasOrg: boolean;
    parseErrors: number;
  };
  contentSignals: {
    wordCount: number;
    headingCount: number;
    h1Count: number;
    internalLinks: number;
    externalLinks: number;
    imagesMissingAlt: number;
  };
  shareSummary: string;
}

function classifyPage(snapshot: PageSnapshot): { type: PageType; confidence: number; evidence: string[] } {
  const path = snapshot.technical.pathname.toLowerCase();
  const title = (snapshot.meta.title || '').toLowerCase();
  const types = snapshot.structuredData.flatMap((s) => s.schemaTypes.map((t) => t.toLowerCase()));
  const evidence: string[] = [];

  if (path === '/' || path === '') {
    evidence.push('Root path');
    return { type: 'homepage', confidence: 0.85, evidence };
  }
  if (types.some((t) => t.includes('product')) || /\/product|\/p\/|\/item/.test(path)) {
    evidence.push('Product schema or product-like URL');
    return { type: 'product', confidence: 0.8, evidence };
  }
  if (types.some((t) => t.includes('article') || t.includes('blogposting')) || /\/blog|\/article|\/news/.test(path)) {
    evidence.push('Article schema or content URL pattern');
    return { type: 'article', confidence: 0.8, evidence };
  }
  if (/\/category|\/collection|\/tag|\/topics/.test(path) || title.includes('category')) {
    evidence.push('Category/collection URL pattern');
    return { type: 'category', confidence: 0.7, evidence };
  }
  if (/\/docs|\/documentation|\/guide|\/help/.test(path)) {
    evidence.push('Docs/help URL pattern');
    return { type: 'docs', confidence: 0.75, evidence };
  }
  if (/\/lp\/|\/landing|get-started|sign-up|pricing/.test(path + title)) {
    evidence.push('Landing/conversion URL or title cues');
    return { type: 'landing', confidence: 0.65, evidence };
  }
  evidence.push('No strong page-type signals');
  return { type: 'unknown', confidence: 0.4, evidence };
}

function buildSerp(snapshot: PageSnapshot): SerpPreview {
  const title = snapshot.meta.title || 'Untitled page';
  const description = snapshot.meta.description || 'No meta description — search engines may generate a snippet from page content.';
  let host = snapshot.domain;
  let path = snapshot.technical.pathname;
  try {
    const u = new URL(snapshot.url);
    host = u.hostname.replace(/^www\./, '');
    path = u.pathname === '/' ? '' : u.pathname;
  } catch {
    /* keep */
  }
  return {
    title,
    urlDisplay: `${host}${path}`,
    description,
    titleLength: title.length,
    descriptionLength: description.length,
    titleLikelyTruncated: title.length > 60,
    descriptionLikelyTruncated: description.length > 160,
  };
}

function buildPriorityActions(analysis: SeoAnalysis): PriorityAction[] {
  const actions: PriorityAction[] = [];
  for (const issue of analysis.issues) {
    if (issue.severity === 'info') continue;
    actions.push({
      id: issue.id,
      title: issue.title,
      why: issue.evidence,
      impact:
        issue.severity === 'critical' || issue.severity === 'high'
          ? issue.severity
          : issue.severity === 'medium'
            ? 'medium'
            : 'low',
      effort:
        issue.category === 'metadata' || issue.category === 'social' || issue.category === 'technical'
          ? 'quick'
          : issue.category === 'content'
            ? 'moderate'
            : 'deeper',
      category: issue.category,
    });
  }
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  return actions.sort((a, b) => order[a.impact] - order[b.impact]).slice(0, 12);
}

export function buildPageIntelligence(analysis: SeoAnalysis): PageIntelligence {
  const { snapshot } = analysis;
  const classified = classifyPage(snapshot);
  const serp = buildSerp(snapshot);
  const types = snapshot.structuredData.flatMap((s) => s.schemaTypes);
  const schemaSummary = {
    types: [...new Set(types)],
    hasProduct: types.some((t) => /product/i.test(t)),
    hasArticle: types.some((t) => /article|blog/i.test(t)),
    hasFaq: types.some((t) => /faq/i.test(t)),
    hasOrg: types.some((t) => /organization|localbusiness/i.test(t)),
    parseErrors: snapshot.structuredData.filter((s) => s.parseError).length,
  };

  const contentSignals = {
    wordCount: snapshot.wordCount,
    headingCount: snapshot.headings.length,
    h1Count: snapshot.headings.filter((h) => h.level === 1).length,
    internalLinks: snapshot.links.filter((l) => l.isInternal).length,
    externalLinks: snapshot.links.filter((l) => l.isExternal).length,
    imagesMissingAlt: snapshot.images.filter((i) => !i.hasAltAttr).length,
  };

  const top = buildPriorityActions(analysis)
    .slice(0, 3)
    .map((a) => `• ${a.title}`)
    .join('\n');

  const shareSummary = [
    `SitePulse SEO Audit`,
    `URL: ${snapshot.url}`,
    `Score: ${analysis.score.total}/100 (${analysis.score.label})`,
    `Page type: ${classified.type}`,
    `Errors: ${analysis.score.errors} · Warnings: ${analysis.score.warnings}`,
    `Title: ${snapshot.meta.title || '—'}`,
    top ? `Top fixes:\n${top}` : '',
    `Generated locally · not a Google ranking score`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    pageType: classified.type,
    pageTypeConfidence: classified.confidence,
    pageTypeEvidence: classified.evidence,
    serp,
    priorityActions: buildPriorityActions(analysis),
    schemaSummary,
    contentSignals,
    shareSummary,
  };
}
