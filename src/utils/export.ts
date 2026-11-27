import type { SeoAnalysis, SeoIssue, ImageFinding, LinkFinding } from '@/types';

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function issuesToCsv(issues: SeoIssue[]): string {
  const header = ['id', 'title', 'severity', 'category', 'description', 'evidence', 'recommendation', 'element', 'url'];
  const rows = issues.map((i) =>
    [i.id, i.title, i.severity, i.category, i.description, i.evidence, i.recommendation, i.element ?? '', i.url ?? '']
      .map((v) => escapeCsv(String(v)))
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function imagesToCsv(images: ImageFinding[]): string {
  const header = ['src', 'alt', 'hasAltAttr', 'emptyAlt', 'width', 'height', 'loading', 'potentiallyOversized'];
  const rows = images.map((img) =>
    [
      img.src,
      img.alt ?? '',
      String(img.hasAltAttr),
      String(img.emptyAlt),
      img.width ?? '',
      img.height ?? '',
      img.loading ?? '',
      String(img.potentiallyOversized),
    ]
      .map((v) => escapeCsv(String(v)))
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function linksToCsv(links: LinkFinding[]): string {
  const header = ['href', 'text', 'internal', 'external', 'targetBlank', 'rel', 'issues'];
  const rows = links.map((l) =>
    [l.href, l.text, String(l.isInternal), String(l.isExternal), String(l.targetBlank), l.rel, l.issues.join('; ')]
      .map((v) => escapeCsv(String(v)))
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function summaryToCsv(analysis: SeoAnalysis): string {
  const { score, snapshot } = analysis;
  const lines = [
    'metric,value',
    `url,${escapeCsv(snapshot.url)}`,
    `analyzedAt,${escapeCsv(snapshot.analyzedAt)}`,
    `score,${score.total}`,
    `label,${score.label}`,
    `errors,${score.errors}`,
    `warnings,${score.warnings}`,
    `passed,${score.passed}`,
    `totalChecks,${score.totalChecks}`,
    ...score.categories.map((c) => `category_${c.category},${c.score}`),
  ];
  return lines.join('\n');
}

export function analysisToJson(analysis: SeoAnalysis): string {
  return JSON.stringify(analysis, null, 2);
}

export function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function copyText(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}
