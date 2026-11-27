import { Download } from 'lucide-react';
import type { SeoAnalysis } from '@/types';
import {
  analysisToJson,
  downloadText,
  imagesToCsv,
  issuesToCsv,
  linksToCsv,
  summaryToCsv,
} from '@/utils/export';

export function ExportMenu({ analysis, onDone }: { analysis: SeoAnalysis; onDone?: (msg: string) => void }) {
  const base = analysis.snapshot.domain.replace(/[^\w.-]+/g, '_') || 'sitepulse';

  return (
    <div className="flex flex-wrap gap-1.5">
      <ExportBtn
        label="Issues CSV"
        onClick={() => {
          downloadText(`${base}-issues.csv`, issuesToCsv(analysis.issues), 'text/csv');
          onDone?.('Issues CSV exported');
        }}
      />
      <ExportBtn
        label="Images CSV"
        onClick={() => {
          downloadText(`${base}-images.csv`, imagesToCsv(analysis.snapshot.images), 'text/csv');
          onDone?.('Images CSV exported');
        }}
      />
      <ExportBtn
        label="Links CSV"
        onClick={() => {
          downloadText(`${base}-links.csv`, linksToCsv(analysis.snapshot.links), 'text/csv');
          onDone?.('Links CSV exported');
        }}
      />
      <ExportBtn
        label="Summary CSV"
        onClick={() => {
          downloadText(`${base}-summary.csv`, summaryToCsv(analysis), 'text/csv');
          onDone?.('Summary CSV exported');
        }}
      />
      <ExportBtn
        label="JSON"
        onClick={() => {
          downloadText(`${base}-analysis.json`, analysisToJson(analysis), 'application/json');
          onDone?.('JSON exported');
        }}
      />
      <ExportBtn
        label="Print / PDF"
        onClick={() => {
          window.print();
          onDone?.('Print dialog opened');
        }}
      />
    </div>
  );
}

function ExportBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--sp-muted)] transition hover:border-[var(--sp-border-strong)] hover:bg-[var(--sp-surface-2)] hover:text-[var(--sp-text)]"
    >
      <Download className="size-3 opacity-70" />
      {label}
    </button>
  );
}
