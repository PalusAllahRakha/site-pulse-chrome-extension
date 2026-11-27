import { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import type { ImageFinding } from '@/types';
import { copyText } from '@/utils/export';

type Filter = 'all' | 'missing' | 'empty' | 'with';

export function ImageTable({
  images,
  onCopied,
}: {
  images: ImageFinding[];
  onCopied?: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const filtered = useMemo(() => {
    return images.filter((img) => {
      if (filter === 'missing') return !img.hasAltAttr;
      if (filter === 'empty') return img.emptyAlt;
      if (filter === 'with') return img.hasAltAttr && !img.emptyAlt;
      return true;
    });
  }, [images, filter]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {(['all', 'missing', 'empty', 'with'] as Filter[]).map((f) => (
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
            {f === 'with' ? 'with alt' : f === 'missing' ? 'missing alt' : f === 'empty' ? 'empty alt' : 'all'}
          </button>
        ))}
      </div>
      <div className="max-h-52 overflow-auto rounded-lg border border-[var(--sp-border)]">
        <table className="w-full text-left text-[10px]">
          <thead className="sticky top-0 z-10 bg-[var(--sp-surface-2)]">
            <tr>
              <th className="px-2 py-1.5 font-semibold">Src</th>
              <th className="px-2 py-1.5 font-semibold">Alt</th>
              <th className="px-2 py-1.5 font-semibold">Size</th>
              <th className="w-8 px-1 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 100).map((img, i) => (
              <tr key={`${img.src}-${i}`} className="border-t border-[var(--sp-hairline)] hover:bg-[var(--sp-surface-2)]">
                <td className="max-w-[120px] truncate px-2 py-1.5" title={img.src}>
                  {img.src || '—'}
                </td>
                <td className="max-w-[100px] truncate px-2 py-1.5">
                  {!img.hasAltAttr ? (
                    <span className="text-[var(--sp-danger)]">missing</span>
                  ) : img.emptyAlt ? (
                    <span className="text-[var(--sp-warning)]">"" (decorative?)</span>
                  ) : (
                    img.alt
                  )}
                </td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {img.naturalWidth && img.naturalHeight
                    ? `${img.naturalWidth}×${img.naturalHeight}`
                    : img.width && img.height
                      ? `${img.width}×${img.height}`
                      : '—'}
                </td>
                <td className="px-1 py-1">
                  <button
                    type="button"
                    aria-label="Copy image URL"
                    className="row-action"
                    onClick={() => void copyText(img.src).then(() => onCopied?.())}
                  >
                    <Copy className="size-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-3 text-center text-[var(--sp-muted)]">No images for this filter.</p>
        )}
      </div>
      <p className="text-[10px] text-[var(--sp-muted)]">
        Empty alt text can be appropriate for decorative images. Missing alt attributes should be fixed.
      </p>
    </div>
  );
}
