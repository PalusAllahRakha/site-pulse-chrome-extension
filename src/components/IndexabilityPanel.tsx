import type { PageSnapshot, SeoIssue } from '@/types';
import { Badge } from './Badge';
import { IssueList } from './IssueList';

export function IndexabilityPanel({
  snapshot,
  issues,
  onCopyToast,
}: {
  snapshot: PageSnapshot;
  issues: SeoIssue[];
  onCopyToast?: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}) {
  const idx = snapshot.indexability;
  const idxIssues = issues.filter((i) => i.category === 'indexability');

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Signal label="noindex" value={idx.noindex ? 'Yes' : 'No'} danger={idx.noindex} />
        <Signal label="nofollow" value={idx.nofollow ? 'Yes' : 'No'} />
        <Signal label="Canonical" value={idx.canonical || 'None'} />
        <Signal label="Canonical mismatch" value={idx.canonicalMismatch ? 'Possible' : 'No'} />
        <Signal label="HTTP status" value={idx.httpStatus?.toString() ?? 'Unavailable'} />
        <Signal label="Hreflang" value={`${idx.hreflang.length} entries`} />
      </div>

      {idx.robotsDirectives.length > 0 && (
        <div className="sp-card p-3 text-[11px]">
          <div className="mb-1 font-semibold">Robots directives</div>
          <div className="flex flex-wrap gap-1">
            {idx.robotsDirectives.map((d) => (
              <Badge key={d}>{d}</Badge>
            ))}
          </div>
        </div>
      )}

      <div className="sp-card space-y-1 p-3 text-[10px] text-[var(--sp-muted)]">
        <div className="font-semibold text-[var(--sp-text)]">Detection sources & limits</div>
        {idx.notes.map((n) => (
          <p key={n}>• {n}</p>
        ))}
        <p>• Google indexing status requires Search Console or similar — not inferred here.</p>
      </div>

      <IssueList issues={idxIssues} pageUrl={snapshot.url} onCopyToast={onCopyToast} />
    </div>
  );
}

function Signal({
  label,
  value,
  danger,
}: {
  label: string;
  value: string;
  danger?: boolean;
}) {
  return (
    <div className="sp-card p-2.5">
      <div className="text-[10px] text-[var(--sp-muted)]">{label}</div>
      <div className={`truncate text-xs font-semibold ${danger ? 'text-red-600' : ''}`} title={value}>
        {value}
      </div>
    </div>
  );
}
