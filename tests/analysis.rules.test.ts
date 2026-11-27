import { describe, expect, it } from 'vitest';
import { CATEGORY_WEIGHTS, RULES, detectIssues } from '@/analysis';
import { brokenSnapshot } from './fixtures/brokenSnapshot';
import { healthySnapshot } from './fixtures/healthySnapshot';

describe('analysis rules', () => {
  it('keeps category weights balanced', () => {
    const totalWeight = Object.values(CATEGORY_WEIGHTS).reduce((sum, weight) => sum + weight, 0);

    expect(totalWeight).toBe(100);
    expect(Object.keys(CATEGORY_WEIGHTS)).toEqual([
      'metadata',
      'content',
      'images',
      'links',
      'indexability',
      'technical',
      'social',
    ]);
  });

  it('keeps rule definitions internally consistent', () => {
    for (const [id, rule] of Object.entries(RULES)) {
      expect(rule.id).toBe(id);
      expect(rule.title.length).toBeGreaterThan(0);
      expect(rule.description.length).toBeGreaterThan(0);
      expect(rule.recommendation.length).toBeGreaterThan(0);
      expect(rule.scoreDeduction).toBeGreaterThanOrEqual(0);
      expect(rule.scoreDeduction).toBeLessThanOrEqual(100);
      expect(rule.category in CATEGORY_WEIGHTS).toBe(true);
    }
  });

  it('does not flag a healthy snapshot', () => {
    expect(detectIssues(healthySnapshot)).toEqual([]);
  });

  it('detects representative broken-page issues', () => {
    const issueTitles = detectIssues(brokenSnapshot).map((issue) => issue.title);

    expect(issueTitles).toEqual(
      expect.arrayContaining([
        RULES.missing_title.title,
        RULES.missing_description.title,
        RULES.missing_h1.title,
        RULES.images_missing_alt.title,
        RULES.empty_links.title,
        RULES.noindex.title,
        RULES.not_https.title,
        RULES.missing_og.title,
      ]),
    );
  });
});
