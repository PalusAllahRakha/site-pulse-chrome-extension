import { describe, expect, it } from 'vitest';
import { getFixStepsForCms, ruleIdFromIssueId } from '@/fixes/templates';

describe('CMS fix templates', () => {
  it('returns WordPress-specific steps for missing title', () => {
    const steps = getFixStepsForCms('missing_title', 'wordpress');
    expect(steps.some((s) => /Yoast|Rank Math|SEOPress/i.test(s))).toBe(true);
  });

  it('maps issue ids to rule keys', () => {
    expect(ruleIdFromIssueId('missing_title-page')).toBe('missing_title');
  });
});
