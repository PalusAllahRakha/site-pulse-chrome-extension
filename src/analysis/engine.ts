import type { PageSnapshot, SeoAnalysis } from '@/types';
import { detectIssues } from './issues';
import { calculateScore } from './score';

export function analyzePage(snapshot: PageSnapshot): SeoAnalysis {
  const issues = detectIssues(snapshot);
  const score = calculateScore(issues);

  const recommendations = [
    ...issues
      .filter((i) => i.severity === 'critical' || i.severity === 'high')
      .slice(0, 5)
      .map((i) => i.recommendation),
  ];

  if (recommendations.length === 0 && score.total >= 90) {
    recommendations.push('Strong baseline SEO signals detected. Continue monitoring after content changes.');
  }

  return { snapshot, issues, score, recommendations };
}
