import { useMemo, useState } from 'react';
import type { KeywordAnalysis, PageSnapshot } from '@/types';
import { analyzeKeywords } from '@/premium/keywords';
import { Badge } from './Badge';

export function KeywordPanel({ snapshot }: { snapshot: PageSnapshot }) {
  const [keyword, setKeyword] = useState(
    snapshot.headings.find((h) => h.level === 1)?.text?.split(/\s+/).slice(0, 3).join(' ') || '',
  );
  const [submitted, setSubmitted] = useState(keyword);

  const analysis: KeywordAnalysis = useMemo(
    () => analyzeKeywords(snapshot, submitted || 'seo'),
    [snapshot, submitted],
  );

  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(keyword.trim());
        }}
      >
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Target keyword"
          className="flex-1 rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] px-2 py-1.5 text-xs outline-none focus:border-brand-500"
        />
        <button
          type="submit"
          className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
        >
          Analyze
        </button>
      </form>

      <div className="sp-card space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold">Intent</div>
          <Badge>{analysis.intent}</Badge>
        </div>
        <p className="text-[10px] text-[var(--sp-muted)]">
          Rule-based classification · confidence {Math.round(analysis.intentConfidence * 100)}%. Not a verified fact.
        </p>
      </div>

      <div className="sp-card p-3">
        <div className="mb-2 text-xs font-semibold">Placement</div>
        <ul className="space-y-1">
          {analysis.placements.map((p) => (
            <li key={p.location} className="flex items-start justify-between gap-2 text-[11px]">
              <span className="text-[var(--sp-muted)]">{p.location}</span>
              <span className={p.present ? 'font-semibold text-brand-600' : 'text-amber-600'}>
                {p.present ? 'Present' : 'Not found'}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="sp-card p-3">
        <div className="mb-2 text-xs font-semibold">Local phrase suggestions</div>
        <div className="flex flex-wrap gap-1">
          {analysis.phrases.slice(0, 18).map((p) => (
            <span
              key={p.phrase}
              className="rounded-md border border-[var(--sp-border)] px-1.5 py-0.5 text-[10px]"
              title={`Count ${p.count} · local only`}
            >
              {p.phrase}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-[var(--sp-muted)]">{analysis.note}</p>
      </div>

      {analysis.clusters.length > 0 && (
        <div className="sp-card p-3">
          <div className="mb-2 text-xs font-semibold">Topic clusters</div>
          <ul className="space-y-2">
            {analysis.clusters.slice(0, 5).map((c) => (
              <li key={c.id}>
                <div className="text-[11px] font-semibold">{c.name}</div>
                <div className="text-[10px] text-[var(--sp-muted)]">{c.keywords.join(', ')}</div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-[var(--sp-muted)]">{analysis.clusters[0]?.methodology}</p>
        </div>
      )}

      <div className="sp-card p-3">
        <div className="mb-2 text-xs font-semibold">Recommendations</div>
        <ul className="list-disc space-y-1 pl-4 text-[11px] text-[var(--sp-muted)]">
          {analysis.recommendations.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
