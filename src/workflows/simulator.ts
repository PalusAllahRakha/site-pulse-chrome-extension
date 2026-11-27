import { analyzePage } from '@/analysis';
import type { PageSnapshot, SeoAnalysis } from '@/types';
import type { SimulationInput, SimulationResult } from '@/types/workflows';

function cloneSnapshot(snapshot: PageSnapshot): PageSnapshot {
  return structuredClone(snapshot);
}

export function runSimulation(original: SeoAnalysis, input: SimulationInput): SimulationResult {
  const next = cloneSnapshot(original.snapshot);

  if (input.title !== undefined) {
    next.meta.title = input.title;
    next.meta.titleLength = input.title.length;
    next.meta.titleCount = input.title.trim() ? Math.max(1, next.meta.titleCount || 1) : 0;
  }
  if (input.description !== undefined) {
    next.meta.description = input.description;
    next.meta.descriptionLength = input.description.length;
  }
  if (input.canonical !== undefined) {
    next.meta.canonical = input.canonical || null;
    next.meta.canonicalCount = input.canonical ? 1 : 0;
    next.indexability.canonical = next.meta.canonical;
    try {
      next.indexability.canonicalMismatch = Boolean(
        next.meta.canonical &&
          new URL(next.meta.canonical).href.replace(/\/$/, '') !== next.url.replace(/\/$/, ''),
      );
    } catch {
      next.indexability.canonicalMismatch = Boolean(next.meta.canonical);
    }
  }
  if (input.robots !== undefined) {
    next.meta.robots = input.robots || null;
    const dirs = (input.robots || '')
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    next.indexability.robotsDirectives = dirs;
    next.indexability.noindex = dirs.includes('noindex');
    next.indexability.nofollow = dirs.includes('nofollow');
  }
  if (input.url !== undefined && input.url.trim()) {
    next.url = input.url;
    next.technical.url = input.url;
    next.technical.urlLength = input.url.length;
    try {
      const u = new URL(input.url);
      next.technical.isHttps = u.protocol === 'https:';
      next.technical.hostname = u.hostname;
      next.technical.pathname = u.pathname;
      next.domain = u.hostname.replace(/^www\./, '');
    } catch {
      /* keep */
    }
  }
  if (input.h1 !== undefined) {
    const others = next.headings.filter((h) => h.level !== 1);
    next.headings = [
      { level: 1, text: input.h1, empty: !input.h1.trim(), index: 0 },
      ...others.map((h, i) => ({ ...h, index: i + 1 })),
    ];
  }

  const simulated = analyzePage(next);
  const beforeSet = new Set(original.issues.map((i) => i.title));
  const afterSet = new Set(simulated.issues.map((i) => i.title));
  const allTitles = new Set([...beforeSet, ...afterSet]);
  const checksChanged = [...allTitles]
    .filter((t) => beforeSet.has(t) !== afterSet.has(t))
    .map((title) => ({
      title,
      before: beforeSet.has(title),
      after: afterSet.has(title),
    }));

  const warnings: string[] = [];
  if (input.robots?.toLowerCase().includes('noindex')) {
    warnings.push('Simulated robots include noindex — page would ask not to be indexed.');
  }
  if (input.title !== undefined && input.title.trim().length < 20) {
    warnings.push('Simulated title is very short.');
  }
  if (input.targetKeyword) {
    const blob = `${input.title || ''} ${input.description || ''} ${input.h1 || ''}`.toLowerCase();
    if (!blob.includes(input.targetKeyword.toLowerCase())) {
      warnings.push('Target keyword does not appear in simulated title/description/H1.');
    }
  }

  return {
    label: 'simulation',
    disclaimer:
      'Simulation only. Recalculates local SitePulse checks from proposed values. Does not predict Google rankings or modify the live page.',
    original,
    simulated,
    scoreDelta: simulated.score.total - original.score.total,
    checksChanged,
    warnings,
    preview: {
      title: next.meta.title || '',
      description: next.meta.description || '',
      h1: next.headings.find((h) => h.level === 1)?.text || '',
    },
  };
}
