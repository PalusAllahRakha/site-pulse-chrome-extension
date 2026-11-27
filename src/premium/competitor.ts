import type { PageSnapshot } from '@/types';
import { validatePublicHttpUrl } from '@/utils/url';

export interface CompetitorGapResult {
  competitorUrl: string;
  accessible: boolean;
  error?: string;
  missingTopics: string[];
  theirUniqueHeadings: string[];
  yourUniqueHeadings: string[];
  recommendations: string[];
  note: string;
}

function phrasesFromHeadings(snapshot: PageSnapshot): Set<string> {
  return new Set(
    snapshot.headings
      .map((h) => h.text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim())
      .filter((t) => t.length > 3),
  );
}

/**
 * Compare local snapshot against competitor snapshots already extracted
 * (e.g. user opened competitor tabs / pasted analysis). Does not fetch remote pages
 * from the extension without a secure backend.
 */
export function compareContentGaps(
  yours: PageSnapshot,
  competitors: Array<{ url: string; snapshot?: PageSnapshot; error?: string }>,
): CompetitorGapResult[] {
  const yourTopics = phrasesFromHeadings(yours);

  return competitors.slice(0, 3).map((comp) => {
    const validation = validatePublicHttpUrl(comp.url);
    if (!validation.ok) {
      return {
        competitorUrl: comp.url,
        accessible: false,
        error: validation.error,
        missingTopics: [],
        theirUniqueHeadings: [],
        yourUniqueHeadings: [],
        recommendations: [],
        note: 'URL failed safety validation.',
      };
    }

    if (!comp.snapshot) {
      return {
        competitorUrl: comp.url,
        accessible: false,
        error: comp.error || 'Competitor page content unavailable in-browser.',
        missingTopics: [],
        theirUniqueHeadings: [],
        yourUniqueHeadings: [],
        recommendations: [
          'Open the competitor page and run SitePulse there, or connect a secure backend fetch later.',
        ],
        note: 'Extension does not bypass robots, auth, or anti-bot protections to scrape competitors.',
      };
    }

    const theirTopics = phrasesFromHeadings(comp.snapshot);
    const missingTopics = [...theirTopics].filter((t) => !yourTopics.has(t)).slice(0, 15);
    const theirUniqueHeadings = missingTopics;
    const yourUniqueHeadings = [...yourTopics].filter((t) => !theirTopics.has(t)).slice(0, 15);

    return {
      competitorUrl: comp.url,
      accessible: true,
      missingTopics,
      theirUniqueHeadings,
      yourUniqueHeadings,
      recommendations: [
        missingTopics.length
          ? `Consider covering missing topics where relevant: ${missingTopics.slice(0, 5).join('; ')}`
          : 'Topic overlap looks similar based on headings.',
        'Validate gaps against user intent—do not copy competitor content.',
      ],
      note: 'Gap analysis uses available headings/content only. Not a ranking prediction.',
    };
  });
}
