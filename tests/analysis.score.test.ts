import { describe, expect, it } from 'vitest';
import { analyzePage, calculateScore, detectIssues } from '@/analysis';
import { brokenSnapshot } from './fixtures/brokenSnapshot';
import { healthySnapshot } from './fixtures/healthySnapshot';

describe('analysis scoring', () => {
  it('scores a healthy snapshot as excellent', () => {
    const analysis = analyzePage(healthySnapshot);

    expect(analysis.issues).toHaveLength(0);
    expect(analysis.score.total).toBe(100);
    expect(analysis.score.label).toBe('Excellent');
    expect(analysis.recommendations).toEqual([
      'Strong baseline SEO signals detected. Continue monitoring after content changes.',
    ]);
  });

  it('penalizes severe issues and reports failing checks', () => {
    const issues = detectIssues(brokenSnapshot);
    const score = calculateScore(issues);

    expect(score.total).toBeLessThan(50);
    expect(score.label).toBe('Poor');
    expect(score.errors).toBeGreaterThan(0);
    expect(score.warnings).toBeGreaterThan(0);
    expect(score.totalChecks).toBe(score.errors + score.warnings + score.passed);
  });

  it('returns recommendations for critical and high issues', () => {
    const analysis = analyzePage(brokenSnapshot);

    expect(analysis.recommendations.length).toBeGreaterThan(0);
    expect(analysis.recommendations.length).toBeLessThanOrEqual(5);
    expect(analysis.recommendations).toContain(
      'Add a unique, descriptive title that summarizes the page topic.',
    );
  });
});
