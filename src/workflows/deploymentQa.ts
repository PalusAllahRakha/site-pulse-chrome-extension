import type { SeoAnalysis, Severity } from '@/types';
import type { DeploymentQaResult, DiffChange, SeoSnapshotRecord } from '@/types/workflows';
import { diffSnapshots } from './snapshots';

function asRecord(analysis: SeoAnalysis, id: string): SeoSnapshotRecord {
  return {
    id,
    url: analysis.snapshot.url,
    domain: analysis.snapshot.domain,
    createdAt: analysis.snapshot.analyzedAt,
    score: analysis.score.total,
    healthLabel: analysis.score.label,
    analysis,
  };
}

export function runDeploymentQa(staging: SeoAnalysis, production: SeoAnalysis): DeploymentQaResult {
  const diff = diffSnapshots(asRecord(staging, 'staging'), asRecord(production, 'production'));
  const changes: DiffChange[] = diff.changes.filter((c) => c.kind !== 'unchanged');
  const highRisk: Array<{ title: string; evidence: string; severity: Severity }> = [];

  const prod = production.snapshot;
  const stage = staging.snapshot;

  if (prod.indexability.noindex && !stage.indexability.noindex) {
    highRisk.push({
      title: 'Unexpected noindex on production',
      evidence: `Production robots: ${prod.meta.robots || 'noindex'}`,
      severity: 'critical',
    });
  }
  if ((prod.meta.canonical || '') !== (stage.meta.canonical || '')) {
    highRisk.push({
      title: 'Canonical differs between staging and production',
      evidence: `Staging: ${stage.meta.canonical || '—'} → Production: ${prod.meta.canonical || '—'}`,
      severity: 'high',
    });
  }
  if (!prod.meta.title?.trim()) {
    highRisk.push({
      title: 'Missing title on production',
      evidence: 'Production title is empty or missing',
      severity: 'critical',
    });
  }
  if (prod.wordCount < Math.max(50, stage.wordCount * 0.4)) {
    highRisk.push({
      title: 'Possible missing content on production',
      evidence: `Word count staging ${stage.wordCount} → production ${prod.wordCount}`,
      severity: 'high',
    });
  }
  if (stage.structuredData.length > 0 && prod.structuredData.length === 0) {
    highRisk.push({
      title: 'Structured data missing on production',
      evidence: `Staging had ${stage.structuredData.length} block(s)`,
      severity: 'high',
    });
  }
  const stageH1 = stage.headings.find((h) => h.level === 1)?.text || '';
  const prodH1 = prod.headings.find((h) => h.level === 1)?.text || '';
  if (stageH1 && !prodH1) {
    highRisk.push({
      title: 'H1 missing on production',
      evidence: `Staging H1: ${stageH1}`,
      severity: 'high',
    });
  }

  const ogMissing =
    (!prod.social.ogTitle && stage.social.ogTitle) ||
    (!prod.social.ogImage && stage.social.ogImage);
  if (ogMissing) {
    highRisk.push({
      title: 'Open Graph tags reduced on production',
      evidence: `og:title/image present on staging but incomplete on production`,
      severity: 'medium',
    });
  }

  return {
    stagingUrl: staging.snapshot.url,
    productionUrl: production.snapshot.url,
    changes,
    highRisk,
    checklist: [
      'Confirm production HTTP status (verify in Network panel — unavailable from DOM alone)',
      'Confirm redirect behavior for staging→production URLs',
      'Validate robots / noindex intent for production',
      'Confirm canonical points to preferred production URL',
      'Spot-check title, meta description, and primary H1',
      'Verify structured data and Open Graph tags survived deploy',
      'Check critical internal links still resolve',
      'Review hreflang if international pages are in scope',
    ],
    notes: [
      'HTTP status, redirects, and X-Robots-Tag require server-side verification.',
      'Staging access restrictions are not bypassed by SitePulse.',
      'Compare using audits captured while each URL was open in the browser.',
    ],
  };
}
