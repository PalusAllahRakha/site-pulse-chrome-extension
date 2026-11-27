import type { SeoProject } from '@/types';

export interface CannibalizationFlag {
  keyword: string;
  urls: string[];
  reason: string;
  confidence: 'low' | 'medium';
  label: 'potential cannibalization';
}

/**
 * Detects possible keyword/topic overlap across project URLs.
 * This is potential cannibalization, not confirmed SERP cannibalization.
 */
export function detectPotentialCannibalization(project: SeoProject): CannibalizationFlag[] {
  const flags: CannibalizationFlag[] = [];
  const keywords = project.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);

  for (const keyword of keywords) {
    const matchingUrls = project.urls.filter((url) => {
      const hay = url.toLowerCase();
      const slug = keyword.replace(/\s+/g, '-');
      return hay.includes(slug) || hay.includes(keyword.replace(/\s+/g, ''));
    });
    if (matchingUrls.length >= 2) {
      flags.push({
        keyword,
        urls: matchingUrls,
        reason: 'Multiple project URLs appear to target the same keyword in their paths.',
        confidence: 'medium',
        label: 'potential cannibalization',
      });
    }
  }

  // Path-stem overlap heuristic
  const stems = new Map<string, string[]>();
  for (const url of project.urls) {
    try {
      const parts = new URL(url).pathname.split('/').filter(Boolean);
      const stem = parts.slice(0, 2).join('/');
      if (!stem) continue;
      stems.set(stem, [...(stems.get(stem) || []), url]);
    } catch {
      /* ignore */
    }
  }
  for (const [stem, urls] of stems) {
    if (urls.length >= 2) {
      flags.push({
        keyword: stem,
        urls,
        reason: ' overlapping URL path structure may indicate similar topics.',
        confidence: 'low',
        label: 'potential cannibalization',
      });
    }
  }

  return flags;
}
