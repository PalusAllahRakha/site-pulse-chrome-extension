import type { SeoAnalysis } from '@/types';

export interface ChecklistItem {
  id: string;
  label: string;
  status: 'pass' | 'fail' | 'warn' | 'info';
  detail: string;
  group: string;
}

export function buildSeoChecklist(analysis: SeoAnalysis): ChecklistItem[] {
  const s = analysis.snapshot;
  const items: ChecklistItem[] = [
    {
      id: 'https',
      group: 'Technical',
      label: 'HTTPS',
      status: s.technical.isHttps ? 'pass' : 'fail',
      detail: s.technical.isHttps ? 'Page served over HTTPS' : 'Not HTTPS',
    },
    {
      id: 'title',
      group: 'Metadata',
      label: 'Title tag',
      status: s.meta.title?.trim() ? (s.meta.titleLength >= 20 && s.meta.titleLength <= 60 ? 'pass' : 'warn') : 'fail',
      detail: s.meta.title ? `${s.meta.titleLength} chars` : 'Missing',
    },
    {
      id: 'desc',
      group: 'Metadata',
      label: 'Meta description',
      status: s.meta.description?.trim()
        ? s.meta.descriptionLength >= 70 && s.meta.descriptionLength <= 160
          ? 'pass'
          : 'warn'
        : 'fail',
      detail: s.meta.description ? `${s.meta.descriptionLength} chars` : 'Missing',
    },
    {
      id: 'canonical',
      group: 'Indexability',
      label: 'Canonical',
      status: s.meta.canonical ? (s.indexability.multipleCanonicals ? 'fail' : 'pass') : 'warn',
      detail: s.meta.canonical || 'Not set',
    },
    {
      id: 'robots',
      group: 'Indexability',
      label: 'Indexable robots',
      status: s.indexability.noindex ? 'fail' : 'pass',
      detail: s.meta.robots || 'No restrictive robots meta',
    },
    {
      id: 'h1',
      group: 'Content',
      label: 'H1 present',
      status: s.headings.some((h) => h.level === 1) ? 'pass' : 'fail',
      detail: `${s.headings.filter((h) => h.level === 1).length} H1`,
    },
    {
      id: 'viewport',
      group: 'Technical',
      label: 'Viewport meta',
      status: s.meta.viewport ? 'pass' : 'fail',
      detail: s.meta.viewport || 'Missing',
    },
    {
      id: 'lang',
      group: 'Technical',
      label: 'HTML lang',
      status: s.meta.language ? 'pass' : 'warn',
      detail: s.meta.language || 'Missing',
    },
    {
      id: 'alts',
      group: 'Images',
      label: 'Image alt coverage',
      status:
        s.images.length === 0
          ? 'info'
          : s.images.every((i) => i.hasAltAttr)
            ? 'pass'
            : 'fail',
      detail: `${s.images.filter((i) => i.hasAltAttr).length}/${s.images.length} with alt attr`,
    },
    {
      id: 'og',
      group: 'Social',
      label: 'Open Graph basics',
      status: s.social.ogTitle && s.social.ogDescription && s.social.ogImage ? 'pass' : 'warn',
      detail: [s.social.ogTitle && 'title', s.social.ogDescription && 'desc', s.social.ogImage && 'image']
        .filter(Boolean)
        .join(', ') || 'Incomplete',
    },
    {
      id: 'schema',
      group: 'Structured data',
      label: 'Structured data',
      status:
        s.structuredData.length === 0
          ? 'info'
          : s.structuredData.some((d) => d.parseError)
            ? 'fail'
            : 'pass',
      detail:
        s.structuredData.length === 0
          ? 'None detected'
          : `${s.structuredData.length} block(s)`,
    },
    {
      id: 'content',
      group: 'Content',
      label: 'Content depth',
      status: s.wordCount >= 300 ? 'pass' : s.wordCount >= 150 ? 'warn' : 'fail',
      detail: `~${s.wordCount} words`,
    },
  ];
  return items;
}

export function checklistScore(items: ChecklistItem[]): { pass: number; fail: number; warn: number; total: number } {
  return {
    pass: items.filter((i) => i.status === 'pass').length,
    fail: items.filter((i) => i.status === 'fail').length,
    warn: items.filter((i) => i.status === 'warn').length,
    total: items.length,
  };
}
