import type { PageSnapshot } from '@/types';
import type { AiReadinessReport } from '@/types/workflows';

export function analyzeAiReadiness(snapshot: PageSnapshot): AiReadinessReport {
  const signals: AiReadinessReport['signals'] = [];

  const h2Count = snapshot.headings.filter((h) => h.level === 2).length;
  signals.push({
    name: 'Content organization',
    status: h2Count >= 2 ? 'pass' : h2Count === 1 ? 'warn' : 'fail',
    evidence: `${h2Count} H2 section(s)`,
  });

  const questionHeadings = snapshot.headings.filter((h) =>
    /^(what|why|how|when|where|who|which|can|should|does)\b/i.test(h.text),
  );
  signals.push({
    name: 'Answer-oriented sections',
    status: questionHeadings.length >= 1 ? 'pass' : 'warn',
    evidence:
      questionHeadings.length > 0
        ? questionHeadings
            .slice(0, 3)
            .map((h) => h.text)
            .join('; ')
        : 'No question-style headings detected',
  });

  signals.push({
    name: 'Content clarity / length',
    status: snapshot.wordCount >= 400 ? 'pass' : snapshot.wordCount >= 150 ? 'warn' : 'fail',
    evidence: `~${snapshot.wordCount} visible words`,
  });

  signals.push({
    name: 'Structured data',
    status: snapshot.structuredData.length > 0 ? 'pass' : 'warn',
    evidence:
      snapshot.structuredData.length > 0
        ? snapshot.structuredData.flatMap((s) => s.schemaTypes).join(', ') || `${snapshot.structuredData.length} block(s)`
        : 'No structured data detected',
  });

  signals.push({
    name: 'Author signals',
    status: snapshot.meta.author ? 'pass' : 'warn',
    evidence: snapshot.meta.author || 'No meta author detected (may exist elsewhere)',
  });

  const entityHints = [
    ...snapshot.structuredData.flatMap((s) => s.schemaTypes),
    ...snapshot.headings.map((h) => h.text).filter((t) => t.length > 2),
  ];
  signals.push({
    name: 'Entity references',
    status: entityHints.length >= 5 ? 'pass' : 'warn',
    evidence: `${entityHints.length} heading/schema entity hints`,
  });

  signals.push({
    name: 'Page accessibility basics',
    status:
      snapshot.images.filter((i) => !i.hasAltAttr).length === 0 &&
      snapshot.links.filter((l) => l.emptyText).length === 0
        ? 'pass'
        : 'warn',
    evidence: `${snapshot.images.filter((i) => !i.hasAltAttr).length} images missing alt; ${snapshot.links.filter((l) => l.emptyText).length} empty anchors`,
  });

  signals.push({
    name: 'AI crawler restrictions (robots.txt)',
    status: 'unknown',
    evidence:
      'robots.txt AI crawler policies (GPTBot, ClaudeBot, etc.) require fetching robots.txt via a secure backend — not available from page DOM alone.',
  });

  const citations = snapshot.links.filter((l) => l.isExternal).length;
  signals.push({
    name: 'Supporting outbound citations/links',
    status: citations >= 2 ? 'pass' : citations === 1 ? 'warn' : 'warn',
    evidence: `${citations} external link(s)`,
  });

  const scoreMap = { pass: 1, warn: 0.5, fail: 0, unknown: 0.5 };
  const known = signals.filter((s) => s.status !== 'unknown');
  const score = Math.round(
    (known.reduce((sum, s) => sum + scoreMap[s.status], 0) / Math.max(1, known.length)) * 100,
  );
  const label = score >= 80 ? 'Strong signals' : score >= 60 ? 'Mixed readiness' : 'Needs work';

  const recommendations = signals
    .filter((s) => s.status === 'fail' || s.status === 'warn')
    .slice(0, 6)
    .map((s) => `Improve ${s.name.toLowerCase()}: ${s.evidence}`);

  return {
    score,
    label,
    signals,
    recommendations,
    disclaimer:
      'AI Search Readiness is a SitePulse diagnostic based on available page evidence. It is not an official Google/AI-provider score, and enabling AI crawlers does not guarantee citations or visibility.',
  };
}
