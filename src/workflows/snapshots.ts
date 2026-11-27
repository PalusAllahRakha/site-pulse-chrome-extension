import type { SeoAnalysis } from '@/types';
import type { DiffChange, SeoSnapshotRecord, SnapshotDiffResult } from '@/types/workflows';
import { getDomain } from '@/utils/url';

const KEY = 'seoSnapshots';
const MAX = 40;

function slimAnalysis(analysis: SeoAnalysis): SeoAnalysis {
  return {
    ...analysis,
    snapshot: {
      ...analysis.snapshot,
      bodyTextSample: analysis.snapshot.bodyTextSample.slice(0, 2500),
      images: analysis.snapshot.images.slice(0, 80),
      links: analysis.snapshot.links.slice(0, 120),
      headings: analysis.snapshot.headings.slice(0, 80),
      structuredData: analysis.snapshot.structuredData.map((s) => ({
        ...s,
        raw: s.raw.slice(0, 1500),
      })),
    },
  };
}

export async function listSnapshots(): Promise<SeoSnapshotRecord[]> {
  const result = await chrome.storage.local.get(KEY);
  return (result[KEY] as SeoSnapshotRecord[] | undefined) ?? [];
}

export async function saveSnapshot(
  analysis: SeoAnalysis,
  opts?: { label?: string; projectId?: string },
): Promise<SeoSnapshotRecord> {
  const record: SeoSnapshotRecord = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    url: analysis.snapshot.url,
    domain: getDomain(analysis.snapshot.url),
    label: opts?.label,
    createdAt: new Date().toISOString(),
    score: analysis.score.total,
    healthLabel: analysis.score.label,
    analysis: slimAnalysis(analysis),
    projectId: opts?.projectId,
  };
  const all = await listSnapshots();
  await chrome.storage.local.set({ [KEY]: [record, ...all].slice(0, MAX) });
  return record;
}

export async function deleteSnapshot(id: string): Promise<void> {
  const all = await listSnapshots();
  await chrome.storage.local.set({ [KEY]: all.filter((s) => s.id !== id) });
}

function pushChange(
  changes: DiffChange[],
  field: string,
  before: string | null | undefined,
  after: string | null | undefined,
) {
  const b = before ?? '';
  const a = after ?? '';
  if (b === a) {
    changes.push({ field, kind: 'unchanged', before: b, after: a });
    return;
  }
  if (!b && a) changes.push({ field, kind: 'added', after: a });
  else if (b && !a) changes.push({ field, kind: 'removed', before: b });
  else changes.push({ field, kind: 'modified', before: b, after: a });
}

export function diffSnapshots(before: SeoSnapshotRecord, after: SeoSnapshotRecord): SnapshotDiffResult {
  const changes: DiffChange[] = [];
  const b = before.analysis.snapshot;
  const a = after.analysis.snapshot;

  pushChange(changes, 'score', String(before.score), String(after.score));
  pushChange(changes, 'title', b.meta.title, a.meta.title);
  pushChange(changes, 'description', b.meta.description, a.meta.description);
  pushChange(changes, 'canonical', b.meta.canonical, a.meta.canonical);
  pushChange(changes, 'robots', b.meta.robots, a.meta.robots);
  pushChange(changes, 'htmlLang', b.meta.language, a.meta.language);
  pushChange(changes, 'wordCount', String(b.wordCount), String(a.wordCount));
  pushChange(changes, 'imageCount', String(b.images.length), String(a.images.length));
  pushChange(changes, 'linkCount', String(b.links.length), String(a.links.length));
  pushChange(
    changes,
    'headings',
    b.headings.map((h) => `H${h.level}:${h.text}`).join(' | '),
    a.headings.map((h) => `H${h.level}:${h.text}`).join(' | '),
  );
  pushChange(
    changes,
    'structuredDataTypes',
    b.structuredData.flatMap((s) => s.schemaTypes).join(', '),
    a.structuredData.flatMap((s) => s.schemaTypes).join(', '),
  );
  pushChange(
    changes,
    'hreflang',
    b.indexability.hreflang.map((h) => `${h.lang}:${h.href}`).join(' | '),
    a.indexability.hreflang.map((h) => `${h.lang}:${h.href}`).join(' | '),
  );

  const beforeTitles = new Set(before.analysis.issues.map((i) => i.title));
  const afterTitles = new Set(after.analysis.issues.map((i) => i.title));
  const issuesIntroduced = after.analysis.issues.filter((i) => !beforeTitles.has(i.title));
  const issuesResolved = before.analysis.issues.filter((i) => !afterTitles.has(i.title));

  const meaningful = changes.filter((c) => c.kind !== 'unchanged');
  const summary = [
    `Score ${before.score} → ${after.score} (${after.score - before.score >= 0 ? '+' : ''}${after.score - before.score})`,
    `${meaningful.length} field(s) changed`,
    `${issuesIntroduced.length} issue(s) introduced`,
    `${issuesResolved.length} issue(s) resolved`,
  ];

  return {
    beforeId: before.id,
    afterId: after.id,
    scoreDelta: after.score - before.score,
    changes,
    issuesIntroduced,
    issuesResolved,
    summary,
  };
}

export function diffToCsv(diff: SnapshotDiffResult): string {
  const rows = [
    'field,kind,before,after',
    ...diff.changes.map(
      (c) =>
        `"${c.field}","${c.kind}","${(c.before || '').replace(/"/g, '""')}","${(c.after || '').replace(/"/g, '""')}"`,
    ),
  ];
  return rows.join('\n');
}
