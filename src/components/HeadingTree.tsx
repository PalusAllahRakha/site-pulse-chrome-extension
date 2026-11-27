import { useState } from 'react';
import { Copy } from 'lucide-react';
import type { HeadingNode } from '@/types';
import { copyText } from '@/utils/export';

export function HeadingTree({
  headings,
  onCopied,
}: {
  headings: HeadingNode[];
  onCopied?: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  const structure = headings
    .map((h) => `${'  '.repeat(h.level - 1)}H${h.level}: ${h.empty ? '(empty)' : h.text}`)
    .join('\n');

  return (
    <div className="sp-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          className="cursor-pointer text-xs font-semibold"
          onClick={() => setExpanded((v) => !v)}
        >
          Heading structure ({headings.length}) {expanded ? '▾' : '▸'}
        </button>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--sp-border)] px-2 py-1 text-[10px] hover:bg-[var(--sp-surface-2)]"
          onClick={() => void copyText(structure).then(() => onCopied?.())}
        >
          <Copy className="size-3" /> Copy
        </button>
      </div>
      {expanded && (
        <ul className="max-h-48 space-y-1 overflow-auto text-[11px]">
          {headings.length === 0 && (
            <li className="text-[var(--sp-muted)]">No headings found.</li>
          )}
          {headings.map((h) => (
            <li
              key={`${h.index}-${h.level}`}
              style={{ paddingLeft: (h.level - 1) * 12 }}
              className="truncate"
            >
              <span className="mr-1 rounded bg-[var(--sp-accent-soft)] px-1 font-semibold text-[var(--sp-accent)]">
                H{h.level}
              </span>
              {h.empty ? <em className="text-[var(--sp-muted)]">(empty)</em> : h.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
