import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import type { LinkFinding } from '@/types';
import { copyText } from '@/utils/export';

type Filter = 'all' | 'internal' | 'external' | 'issues';

export function LinkTable({
  links,
  onCopied,
}: {
  links: LinkFinding[];
  onCopied?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const filtered = useMemo(() => {
    return links.filter((l) => {
      if (filter === 'internal') return l.isInternal;
      if (filter === 'external') return l.isExternal;
      if (filter === 'issues') return l.issues.length > 0;
      return true;
    });
  }, [links, filter]);

  const internal = links.filter((l) => l.isInternal).length;
  const external = links.filter((l) => l.isExternal).length;
  const issueCount = links.filter((l) => l.issues.length > 0).length;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-1 text-center text-[10px]">
        <div className="rounded-md bg-[var(--sp-surface-2)] p-1.5">
          <div className="font-bold">{links.length}</div>
          <div className="text-[var(--sp-muted)]">Total</div>
        </div>
        <div className="rounded-md bg-[var(--sp-surface-2)] p-1.5">
          <div className="font-bold">{internal}</div>
          <div className="text-[var(--sp-muted)]">Internal</div>
        </div>
        <div className="rounded-md bg-[var(--sp-surface-2)] p-1.5">
          <div className="font-bold">{external}</div>
          <div className="text-[var(--sp-muted)]">External</div>
        </div>
        <div className="rounded-md bg-[var(--sp-surface-2)] p-1.5">
          <div className="font-bold">{issueCount}</div>
          <div className="text-[var(--sp-muted)]">Issues</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {(['all', 'internal', 'external', 'issues'] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`cursor-pointer rounded-md px-2 py-1 text-[10px] font-medium capitalize ${
              filter === f
                ? 'bg-[var(--sp-accent)] text-white'
                : 'border border-[var(--sp-border)] text-[var(--sp-muted)] hover:bg-[var(--sp-surface-2)]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="max-h-52 overflow-auto rounded-lg border border-[var(--sp-border)]">
        <table className="w-full text-left text-[10px]">
          <thead className="sticky top-0 z-10 bg-[var(--sp-surface-2)]">
            <tr>
              <th className="px-2 py-1.5">Text</th>
              <th className="px-2 py-1.5">URL</th>
              <th className="px-2 py-1.5">Flags</th>
              <th className="w-8 px-1 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 100).map((l, i) => (
              <tr key={`${l.href}-${i}`} className="border-t border-[var(--sp-hairline)] hover:bg-[var(--sp-surface-2)]">
                <td className="max-w-[90px] truncate px-2 py-1.5">{l.text || <em>empty</em>}</td>
                <td className="max-w-[140px] truncate px-2 py-1.5" title={l.href}>
                  {l.href}
                </td>
                <td className="px-2 py-1.5 text-[var(--sp-muted)]">
                  {[l.isExternal && 'ext', l.nofollow && 'nf', l.targetBlank && '_blank', ...l.issues]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </td>
                <td className="px-1 py-1">
                  <button
                    type="button"
                    aria-label="Copy link URL"
                    className="row-action"
                    onClick={() => void copyText(l.href).then(() => onCopied?.())}
                  >
                    <Copy className="size-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] text-[var(--sp-muted)]">
        Broken-link status is not claimed unless HTTP status is verified.
      </p>
    </div>
  );
}
