import type { CategoryScore, HealthLabel, ScoreCategory, SeoIssue, SeoScore } from '@/types';
import { CATEGORY_WEIGHTS, SCORE_METHODOLOGY } from './rules';

const CATEGORIES = Object.keys(CATEGORY_WEIGHTS) as ScoreCategory[];

function labelFor(score: number): HealthLabel {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 50) return 'Needs improvement';
  return 'Poor';
}

function severityRank(s: SeoIssue['severity']): number {
  const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  return order[s];
}

/** Deduplicate score penalties for the same rule family within a category. */
function uniqueScoreIssues(issues: SeoIssue[]): SeoIssue[] {
  const seen = new Set<string>();
  const result: SeoIssue[] = [];
  for (const issue of [...issues].sort((a, b) => severityRank(a.severity) - severityRank(b.severity))) {
    if (!issue.affectsScore) continue;
    const key = `${issue.category}:${issue.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(issue);
  }
  return result;
}

export function calculateScore(issues: SeoIssue[], checksPassedEstimate?: number): SeoScore {
  const scoringIssues = uniqueScoreIssues(issues);
  const categories: CategoryScore[] = CATEGORIES.map((category) => {
    const weight = CATEGORY_WEIGHTS[category];
    const catIssues = scoringIssues.filter((i) => i.category === category);
    const deduction = Math.min(
      100,
      catIssues.reduce((sum, i) => sum + i.scoreDeduction, 0),
    );
    const score = Math.max(0, 100 - deduction);
    const earnedPoints = (score / 100) * weight;
    const failed = issues.filter((i) => i.category === category && i.severity !== 'info').length;
    const infoOnly = issues.filter((i) => i.category === category && i.severity === 'info').length;
    const passed = Math.max(0, 4 - failed + (infoOnly > 0 ? 0 : 0));

    return {
      category,
      score,
      weight,
      maxPoints: weight,
      earnedPoints: Math.round(earnedPoints * 10) / 10,
      checksPassed: passed,
      checksFailed: failed,
    };
  });

  let total = categories.reduce((sum, c) => sum + c.earnedPoints, 0);

  // Extra penalty for critical issues so labels stay trustworthy (e.g. noindex ≠ "Good")
  const criticalCount = scoringIssues.filter((i) => i.severity === 'critical').length;
  if (criticalCount > 0) {
    total -= Math.min(40, criticalCount * 12);
  }

  total = Math.round(Math.min(100, Math.max(0, total)));

  const errors = issues.filter((i) => i.severity === 'critical' || i.severity === 'high').length;
  const warnings = issues.filter((i) => i.severity === 'medium' || i.severity === 'low').length;
  const info = issues.filter((i) => i.severity === 'info').length;
  const failedChecks = errors + warnings;
  const passed =
    checksPassedEstimate ??
    Math.max(0, categories.reduce((s, c) => s + c.checksPassed, 0) - info);

  return {
    total,
    label: labelFor(total),
    categories,
    errors,
    warnings,
    passed,
    totalChecks: failedChecks + passed + info,
    methodology: SCORE_METHODOLOGY,
  };
}
