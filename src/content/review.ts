import { enableOverlays } from './overlay';
import type { OverlayLayer } from '@/types/workflows';

type LayerState = Record<Exclude<OverlayLayer, 'all'>, boolean>;

const ALL_OFF: LayerState = {
  images: false,
  headings: false,
  links: false,
  canonical: false,
  robots: false,
  structured: false,
};

export type ReviewTarget = {
  kind: 'issue' | 'checklist';
  key: string;
  label?: string;
};

function layersFor(key: string): Partial<LayerState> {
  const k = key.toLowerCase();
  if (/image|alt|oversized/.test(k)) return { ...ALL_OFF, images: true };
  if (/heading|h1|thin_content|skipped_heading|empty_heading|content/.test(k))
    return { ...ALL_OFF, headings: true };
  if (/link|href|noopener|blank_without/.test(k)) return { ...ALL_OFF, links: true };
  if (/canonical/.test(k)) return { ...ALL_OFF, canonical: true };
  if (/robots|noindex|indexab/.test(k)) return { ...ALL_OFF, robots: true };
  if (/jsonld|structured|schema|og|twitter|social/.test(k)) return { ...ALL_OFF, structured: true };
  return { images: true, headings: true, links: true, canonical: true, robots: true, structured: true };
}

function selectorFor(key: string): string | null {
  const k = key.toLowerCase().replace(/-page$/, '').replace(/-\d+$/, '');
  if (/missing_title|empty_title|short_title|long_title|multiple_titles|^title$/.test(k)) return 'title, h1';
  if (/description|^desc$/.test(k)) return 'meta[name="description" i], h1';
  if (/canonical/.test(k)) return 'link[rel="canonical" i], head';
  if (/robots|noindex/.test(k)) return 'meta[name="robots" i], meta[name="googlebot" i], head';
  if (/viewport/.test(k)) return 'meta[name="viewport" i], head';
  if (/charset|lang|^https$|long_url|not_https/.test(k)) return 'html';
  if (/h1|missing_h1|multiple_h1/.test(k)) return 'h1';
  if (/heading|skipped|empty_heading/.test(k)) return 'h1,h2,h3,h4,h5,h6';
  if (/image|alt|oversized|^alts$/.test(k)) return 'img';
  if (/link|href|noopener|empty_links/.test(k)) return 'a[href]';
  if (/jsonld|malformed|structured|^schema/.test(k))
    return 'script[type="application/ld+json"], [itemscope]';
  if (/og|twitter|social|missing_og|missing_twitter/.test(k))
    return 'meta[property^="og:" i], meta[name^="twitter:" i], head';
  if (/thin_content|content_depth|word/.test(k)) return 'main, article, h1, body';
  return 'h1, title, img, a';
}

function pulse(el: Element) {
  const html = el as HTMLElement;
  const prev = html.style.outline;
  html.style.outline = '3px solid #148272';
  html.style.outlineOffset = '4px';
  html.scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => {
    html.style.outline = prev;
  }, 2600);
}

export function reviewOnPage(target: ReviewTarget) {
  const key = target.key || '';
  enableOverlays(layersFor(key));

  const selector = selectorFor(key);
  let el: Element | null = null;
  if (selector) {
    const nodes = Array.from(document.querySelectorAll(selector));
    el =
      nodes.find((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 0 || r.height > 0 || n.tagName === 'META' || n.tagName === 'LINK' || n.tagName === 'TITLE';
      }) || nodes[0] || null;
  }

  if (el) {
    // Meta/link tags aren't visible — anchor near top of page / first heading.
    if (el.tagName === 'META' || el.tagName === 'LINK' || el.tagName === 'TITLE') {
      const anchor = document.querySelector('h1, header, body') || document.documentElement;
      pulse(anchor);
      return {
        ok: true,
        found: true,
        note: `Highlighted page context for “${target.label || key}” (head/meta signal).`,
      };
    }
    pulse(el);
    return { ok: true, found: true, note: `Scrolled to “${target.label || key}” on the page.` };
  }

  return {
    ok: true,
    found: false,
    note: `Opened visual review for “${target.label || key}”, but no matching element was found.`,
  };
}
