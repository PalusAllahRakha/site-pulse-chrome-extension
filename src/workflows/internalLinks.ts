import type { SeoSnapshotRecord } from '@/types/workflows';
import type { InternalLinkSuggestion } from '@/types/workflows';

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3),
  );
}

function overlap(a: Set<string>, b: Set<string>): string[] {
  return [...a].filter((t) => b.has(t));
}

export function suggestInternalLinks(
  snapshots: SeoSnapshotRecord[],
  projectUrls?: string[],
): InternalLinkSuggestion[] {
  const pages = snapshots.filter((s, i, arr) => arr.findIndex((x) => x.url === s.url) === i);
  const suggestions: InternalLinkSuggestion[] = [];

  for (let i = 0; i < pages.length; i++) {
    for (let j = 0; j < pages.length; j++) {
      if (i === j) continue;
      const source = pages[i];
      const dest = pages[j];
      if (projectUrls?.length && (!projectUrls.includes(source.url) || !projectUrls.includes(dest.url))) {
        continue;
      }

      const sourceTokens = tokens(
        `${source.analysis.snapshot.meta.title || ''} ${source.analysis.snapshot.headings.map((h) => h.text).join(' ')}`,
      );
      const destTokens = tokens(
        `${dest.analysis.snapshot.meta.title || ''} ${dest.analysis.snapshot.headings.map((h) => h.text).join(' ')}`,
      );
      const shared = overlap(sourceTokens, destTokens);
      if (shared.length < 2) continue;

      const alreadyLinked = source.analysis.snapshot.links.some((l) => {
        try {
          return new URL(l.href).href.replace(/\/$/, '') === new URL(dest.url).href.replace(/\/$/, '');
        } catch {
          return l.href === dest.url;
        }
      });

      const anchor =
        dest.analysis.snapshot.headings.find((h) => h.level === 1)?.text ||
        dest.analysis.snapshot.meta.title ||
        dest.domain;

      suggestions.push({
        id: `il_${i}_${j}_${shared[0]}`,
        sourceUrl: source.url,
        destinationUrl: dest.url,
        suggestedAnchor: anchor.slice(0, 80),
        reason: 'Shared topical terms across titles/headings suggest related content.',
        evidence: `Shared terms: ${shared.slice(0, 6).join(', ')}`,
        alreadyLinked,
        status: 'suggested',
      });
    }
  }

  return suggestions
    .sort((a, b) => Number(a.alreadyLinked) - Number(b.alreadyLinked))
    .slice(0, 50);
}

export function detectOrphans(snapshots: SeoSnapshotRecord[]): {
  candidates: Array<{ url: string; title?: string; incomingLinks: number; note: string }>;
  coverageNote: string;
} {
  const urls = [...new Set(snapshots.map((s) => s.url))];
  const normalized = new Map<string, string>();
  for (const u of urls) {
    try {
      normalized.set(new URL(u).href.replace(/\/$/, ''), u);
    } catch {
      normalized.set(u, u);
    }
  }

  const incoming = new Map<string, number>();
  for (const u of urls) incoming.set(u, 0);

  for (const snap of snapshots) {
    for (const link of snap.analysis.snapshot.links.filter((l) => l.isInternal)) {
      let target = link.href;
      try {
        target = new URL(link.href).href.replace(/\/$/, '');
      } catch {
        /* keep */
      }
      const match = normalized.get(target);
      if (match && match !== snap.url) {
        incoming.set(match, (incoming.get(match) || 0) + 1);
      }
    }
  }

  const candidates = urls
    .map((url) => {
      const snap = snapshots.find((s) => s.url === url);
      const count = incoming.get(url) || 0;
      return {
        url,
        title: snap?.analysis.snapshot.meta.title || undefined,
        incomingLinks: count,
        note:
          count === 0
            ? 'No incoming internal links from other saved crawl pages in this dataset.'
            : 'Has incoming links within the saved dataset.',
      };
    })
    .filter((c) => c.incomingLinks === 0);

  return {
    candidates,
    coverageNote:
      'Orphan detection is limited to pages present in the saved project crawl/snapshots. A page may have inbound links from uncrawled URLs. Do not treat this as whole-site orphan confirmation.',
  };
}
