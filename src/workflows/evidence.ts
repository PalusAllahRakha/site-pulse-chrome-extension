import type { SeoIssue } from '@/types';
import type { EvidenceRecord, EvidenceSource } from '@/types/workflows';

function mapSource(issue: SeoIssue): EvidenceSource {
  if (issue.source === 'server') return 'http_response';
  if (issue.source === 'inferred') return 'browser_dom';
  return 'browser_dom';
}

function detectionMethod(issue: SeoIssue): string {
  if (issue.category === 'indexability') return 'DOM robots/canonical/hreflang inspection';
  if (issue.category === 'images') return 'Image element attribute scan';
  if (issue.category === 'links') return 'Anchor element scan';
  if (issue.category === 'content') return 'Heading/content structure scan';
  if (issue.category === 'technical') return 'URL + document head technical signals';
  if (issue.category === 'social') return 'Open Graph / Twitter meta scan';
  if (issue.category === 'metadata') return 'Document head metadata scan';
  return 'Browser DOM analysis';
}

function limitations(issue: SeoIssue): string[] {
  const base = ['Based on the rendered DOM available to the extension at analysis time.'];
  if (issue.category === 'indexability') {
    base.push('X-Robots-Tag, robots.txt, and HTTP status may require server-side checks.');
    base.push('Google indexation status is not determined from the page alone.');
  }
  if (issue.source === 'inferred') {
    base.push('This finding is inferred and may need manual confirmation.');
  }
  return base;
}

export function buildEvidenceRecords(issues: SeoIssue[]): EvidenceRecord[] {
  return issues.map((issue) => ({
    issueId: issue.id,
    title: issue.title,
    evidence: issue.evidence,
    detectionMethod: detectionMethod(issue),
    element: issue.element,
    source: mapSource(issue),
    confidence: issue.confidence || 'high',
    impact: issue.impact,
    recommendedFix: issue.recommendation,
    limitations: limitations(issue),
  }));
}
