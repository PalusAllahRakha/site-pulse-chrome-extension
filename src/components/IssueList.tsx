import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Copy, Crosshair, Search } from 'lucide-react';
import type { IssueCategory, SeoIssue, Severity } from '@/types';
import { Badge } from './Badge';
import { Select } from './Select';
import { cn } from '@/utils/cn';
import { copyText } from '@/utils/export';
import { CMS_OPTIONS, getFixStepsForCms, ruleIdFromIssueId, type CmsId } from '@/fixes/templates';
import { getSettings } from '@/storage/settings';
import { reviewIssueOnPage } from '@/messaging/overlay';

const SEVERITIES: Array<Severity | 'all'> = ['all', 'critical', 'high', 'medium', 'low', 'info'];
const CATEGORIES: Array<IssueCategory | 'all'> = [
  'all',
  'metadata',
  'content',
  'images',
  'links',
  'indexability',
  'technical',
  'social',
];

export function IssueList({
  issues,
  onCopyToast,
  initialSeverity,
  pageUrl,
}: {
  issues: SeoIssue[];
  onCopyToast?: (msg: string, tone?: 'default' | 'success' | 'error') => void;
  initialSeverity?: Severity | 'all' | 'errors' | 'warnings' | 'passed';
  pageUrl?: string;
}) {
  const [severity, setSeverity] = useState<Severity | 'all'>(
    initialSeverity === 'errors'
      ? 'high'
      : initialSeverity === 'warnings'
        ? 'medium'
        : initialSeverity && initialSeverity !== 'passed'
          ? initialSeverity
          : 'all',
  );
  const [category, setCategory] = useState<IssueCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [cms, setCms] = useState<CmsId>('generic');
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  useEffect(() => {
    void getSettings().then((s) => setCms(s.preferredCms || 'generic'));
  }, []);

  useEffect(() => {
    if (initialSeverity === 'errors') setSeverity('all');
    else if (initialSeverity === 'warnings') setSeverity('all');
    else if (initialSeverity && initialSeverity !== 'passed') setSeverity(initialSeverity);
  }, [initialSeverity]);

  const filtered = useMemo(() => {
    return issues.filter((issue) => {
      if (severity === 'all') {
        if (initialSeverity === 'errors' && !(issue.severity === 'critical' || issue.severity === 'high')) {
          return false;
        }
        if (initialSeverity === 'warnings' && !(issue.severity === 'medium' || issue.severity === 'low')) {
          return false;
        }
      } else if (issue.severity !== severity) {
        return false;
      }
      if (category !== 'all' && issue.category !== category) return false;
      if (query) {
        const q = query.toLowerCase();
        const blob = `${issue.title} ${issue.description} ${issue.evidence} ${issue.recommendation}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [issues, severity, category, query, initialSeverity]);

  const review = async (issue: SeoIssue) => {
    setReviewingId(issue.id);
    try {
      const res = await reviewIssueOnPage({
        kind: 'issue',
        key: ruleIdFromIssueId(issue.id),
        label: issue.title,
        pageUrl,
      });
      onCopyToast?.(res.note || (res.found ? 'Reviewing on page' : 'Opened overlays'), 'success');
    } catch (e) {
      onCopyToast?.(e instanceof Error ? e.message : 'Could not open page review', 'error');
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[140px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-[var(--sp-faint)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search issues"
            className="h-8 w-full rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] py-1.5 pr-2 pl-8 text-xs outline-none"
          />
        </div>
        <Select
          value={severity}
          onChange={setSeverity}
          aria-label="Filter severity"
          className="min-w-[108px]"
          size="sm"
          options={SEVERITIES.map((s) => ({ value: s, label: s }))}
        />
        <Select
          value={category}
          onChange={setCategory}
          aria-label="Filter category"
          className="min-w-[118px]"
          size="sm"
          options={CATEGORIES.map((c) => ({ value: c, label: c }))}
        />
        <Select
          value={cms}
          onChange={setCms}
          aria-label="CMS fix templates"
          className="min-w-[128px]"
          size="sm"
          options={CMS_OPTIONS.map((c) => ({ value: c.id, label: c.label }))}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--sp-border)] px-3 py-6 text-center text-xs text-[var(--sp-muted)]">
          No issues match these filters.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {filtered.map((issue) => {
            const open = openId === issue.id;
            const ruleId = ruleIdFromIssueId(issue.id);
            const cmsSteps = getFixStepsForCms(ruleId, cms);
            const steps = issue.fixChecklist?.length ? issue.fixChecklist : cmsSteps;
            return (
              <li key={issue.id} className="overflow-hidden rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)]">
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-start gap-2 px-2.5 py-2 text-left hover:bg-[var(--sp-surface-2)]"
                  onClick={() => setOpenId(open ? null : issue.id)}
                  aria-expanded={open}
                >
                  <Badge severity={issue.severity}>{issue.severity}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">{issue.title}</div>
                    <div className="text-[10px] text-[var(--sp-muted)] capitalize">{issue.category}</div>
                  </div>
                  <ChevronDown className={cn('mt-0.5 size-4 text-[var(--sp-muted)] transition', open && 'rotate-180')} />
                </button>
                {open && (
                  <div className="space-y-2 border-t border-[var(--sp-border)] px-2.5 py-2 text-[11px] leading-relaxed text-[var(--sp-muted)]">
                    <p>{issue.description}</p>
                    <p>
                      <span className="font-semibold text-[var(--sp-text)]">Evidence:</span> {issue.evidence}
                    </p>
                    <p>
                      <span className="font-semibold text-[var(--sp-text)]">Fix:</span> {issue.recommendation}
                    </p>
                    <div>
                      <div className="mb-1 font-semibold text-[var(--sp-text)]">
                        How to fix ({CMS_OPTIONS.find((c) => c.id === cms)?.label})
                      </div>
                      <ul className="list-disc pl-4">
                        {steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={reviewingId === issue.id}
                        className="cta-primary inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold disabled:opacity-60"
                        onClick={() => void review(issue)}
                      >
                        <Crosshair className="size-3" />
                        {reviewingId === issue.id ? 'Opening…' : 'Review on page'}
                      </button>
                      <button
                        type="button"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--sp-border)] px-2.5 py-1.5 text-[10px] font-medium text-[var(--sp-text)] hover:bg-[var(--sp-surface-2)]"
                        onClick={() => {
                          void copyText(
                            `${issue.title}\n${issue.severity} / ${issue.category}\n${issue.description}\nEvidence: ${issue.evidence}\nRecommendation: ${issue.recommendation}\nCMS (${cms}):\n- ${steps.join('\n- ')}`,
                          ).then(() => onCopyToast?.('Issue copied', 'success'));
                        }}
                      >
                        <Copy className="size-3" /> Copy details
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
