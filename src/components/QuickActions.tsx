import {
  ClipboardCopy,
  ExternalLink,
  FilePlus2,
  Heading,
  Link as LinkIcon,
  ListChecks,
} from 'lucide-react';
import type { SeoAnalysis, SeoIssue } from '@/types';
import { copyText, downloadText, issuesToCsv } from '@/utils/export';
import { taskFromIssue, saveTask } from '@/workflows/tasks';

const RESOURCES = [
  { label: 'Google SEO starter guide', href: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide' },
  { label: 'Search Central docs', href: 'https://developers.google.com/search/docs' },
];

export function QuickActions({
  analysis,
  issue,
  onToast,
}: {
  analysis: SeoAnalysis;
  issue?: SeoIssue | null;
  onToast?: (msg: string) => void;
}) {
  const s = analysis.snapshot;

  const copy = async (label: string, value: string) => {
    await copyText(value);
    onToast?.(`${label} copied`);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <Action
          icon={<LinkIcon className="size-3" />}
          label="Copy URL"
          onClick={() => void copy('URL', s.url)}
        />
        <Action
          icon={<ClipboardCopy className="size-3" />}
          label="Copy title"
          onClick={() => void copy('Title', s.meta.title || '')}
        />
        <Action
          icon={<ClipboardCopy className="size-3" />}
          label="Copy metadata"
          onClick={() =>
            void copy(
              'Metadata',
              `Title: ${s.meta.title || '—'}\nDescription: ${s.meta.description || '—'}\nCanonical: ${s.meta.canonical || '—'}\nRobots: ${s.meta.robots || '—'}`,
            )
          }
        />
        <Action
          icon={<Heading className="size-3" />}
          label="Copy headings"
          onClick={() =>
            void copy(
              'Headings',
              s.headings.map((h) => `${'  '.repeat(h.level - 1)}H${h.level}: ${h.text || '(empty)'}`).join('\n'),
            )
          }
        />
        <Action
          icon={<ClipboardCopy className="size-3" />}
          label="Copy structured data"
          onClick={() => void copy('Structured data', s.structuredData.map((d) => d.raw).join('\n\n'))}
        />
        <Action
          icon={<ListChecks className="size-3" />}
          label="Export issues CSV"
          onClick={() => {
            downloadText(`${s.domain}-issues.csv`, issuesToCsv(analysis.issues), 'text/csv');
            onToast?.('Issues exported');
          }}
        />
        {issue && (
          <>
            <Action
              icon={<ClipboardCopy className="size-3" />}
              label="Copy issue"
              onClick={() =>
                void copy(
                  'Issue',
                  `${issue.title}\n${issue.severity} / ${issue.category}\n${issue.description}\nEvidence: ${issue.evidence}\nFix: ${issue.recommendation}`,
                )
              }
            />
            <Action
              icon={<ListChecks className="size-3" />}
              label="Copy checklist"
              onClick={() =>
                void copy('Checklist', (issue.fixChecklist || [issue.recommendation]).map((x) => `• ${x}`).join('\n'))
              }
            />
            <Action
              icon={<FilePlus2 className="size-3" />}
              label="Create task"
              onClick={() =>
                void saveTask(taskFromIssue(issue, { url: s.url })).then(() => onToast?.('Task created'))
              }
            />
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2 text-[10px]">
        {RESOURCES.map((r) => (
          <a
            key={r.href}
            href={r.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--sp-accent)] hover:underline"
          >
            <ExternalLink className="size-3" />
            {r.label}
          </a>
        ))}
      </div>
    </div>
  );
}

function Action({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] px-2 py-1 text-[10px] font-semibold hover:bg-[var(--sp-surface-2)]"
    >
      {icon}
      {label}
    </button>
  );
}
