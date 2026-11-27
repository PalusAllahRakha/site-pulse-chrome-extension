import type { OverlayLayer } from '@/types/workflows';

const ROOT_ID = 'sitepulse-seo-overlay-root';
const STYLE_ID = 'sitepulse-seo-overlay-style';

type LayerState = Record<Exclude<OverlayLayer, 'all'>, boolean>;

const state: { enabled: boolean; layers: LayerState; markers: HTMLElement[] } = {
  enabled: false,
  layers: {
    images: true,
    headings: true,
    links: true,
    canonical: true,
    robots: true,
    structured: true,
  },
  markers: [],
};

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${ROOT_ID} { all: initial; position: fixed; inset: 0; pointer-events: none; z-index: 2147483646; font-family: ui-sans-serif, system-ui, sans-serif; }
    .sp-hl { outline: 2px solid #1f7457 !important; outline-offset: 2px !important; box-shadow: 0 0 0 4px rgba(31,116,87,.18) !important; position: relative !important; }
    .sp-hl-warn { outline-color: #c27803 !important; box-shadow: 0 0 0 4px rgba(194,120,3,.18) !important; }
    .sp-hl-danger { outline-color: #c43535 !important; box-shadow: 0 0 0 4px rgba(196,53,53,.18) !important; }
    .sp-marker {
      pointer-events: auto; position: absolute; z-index: 2147483647; transform: translate(-50%, -120%);
      background: #122018; color: #fff; border-radius: 999px; padding: 3px 8px; font-size: 11px; font-weight: 700;
      box-shadow: 0 6px 18px rgba(0,0,0,.25); cursor: pointer; white-space: nowrap; max-width: 220px;
    }
    .sp-marker[data-sev="warn"] { background: #c27803; }
    .sp-marker[data-sev="danger"] { background: #c43535; }
    .sp-tooltip {
      pointer-events: none; position: absolute; z-index: 2147483647; background: #fff; color: #122018;
      border: 1px solid #dce5e0; border-radius: 10px; padding: 8px 10px; font-size: 11px; line-height: 1.35;
      box-shadow: 0 10px 30px rgba(0,0,0,.18); max-width: 260px; display: none;
    }
  `;
  document.documentElement.appendChild(style);
}

function getRoot(): HTMLElement {
  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = ROOT_ID;
    document.documentElement.appendChild(root);
  }
  return root as HTMLElement;
}

function clearOverlays() {
  document.querySelectorAll('.sp-hl, .sp-hl-warn, .sp-hl-danger').forEach((el) => {
    el.classList.remove('sp-hl', 'sp-hl-warn', 'sp-hl-danger');
    el.removeAttribute('data-sp-marker');
  });
  state.markers.forEach((m) => m.remove());
  state.markers = [];
  const tip = document.getElementById('sp-overlay-tip');
  tip?.remove();
}

function placeMarker(el: Element, label: string, sev: 'info' | 'warn' | 'danger', id: string) {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'sp-marker';
  marker.dataset.sev = sev;
  marker.dataset.id = id;
  marker.textContent = label;
  marker.style.left = `${Math.max(12, rect.left + Math.min(rect.width / 2, 80))}px`;
  marker.style.top = `${Math.max(12, rect.top + window.scrollY)}px`;
  marker.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showTip(label, rect);
  });
  getRoot().appendChild(marker);
  state.markers.push(marker);
}

function showTip(text: string, rect: DOMRect) {
  let tip = document.getElementById('sp-overlay-tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'sp-overlay-tip';
    tip.className = 'sp-tooltip';
    getRoot().appendChild(tip);
  }
  tip.textContent = text;
  tip.style.display = 'block';
  tip.style.left = `${Math.min(window.innerWidth - 280, Math.max(8, rect.left))}px`;
  tip.style.top = `${Math.max(8, rect.bottom + window.scrollY + 8)}px`;
  window.setTimeout(() => {
    if (tip) tip.style.display = 'none';
  }, 3200);
}

function highlight(el: Element, sev: 'info' | 'warn' | 'danger') {
  el.classList.add(sev === 'danger' ? 'sp-hl-danger' : sev === 'warn' ? 'sp-hl-warn' : 'sp-hl');
}

function paintImages() {
  Array.from(document.querySelectorAll('img')).forEach((img, i) => {
    const hasAlt = img.hasAttribute('alt');
    const empty = hasAlt && (img.getAttribute('alt') || '').trim() === '';
    if (!hasAlt) {
      highlight(img, 'danger');
      placeMarker(img, 'Missing alt', 'danger', `img-miss-${i}`);
    } else if (empty) {
      highlight(img, 'warn');
      placeMarker(img, 'Empty alt', 'warn', `img-empty-${i}`);
    }
  });
}

function paintHeadings() {
  const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6'));
  const h1s = headings.filter((h) => h.tagName === 'H1');
  let prev = 0;
  headings.forEach((h, i) => {
    const text = (h.textContent || '').trim();
    const level = Number(h.tagName.slice(1));
    if (!text) {
      highlight(h, 'warn');
      placeMarker(h, `Empty H${level}`, 'warn', `h-empty-${i}`);
    } else if (prev && level > prev + 1) {
      highlight(h, 'warn');
      placeMarker(h, `Skip H${prev}→H${level}`, 'warn', `h-skip-${i}`);
    } else if (h.tagName === 'H1' && h1s.length > 1) {
      highlight(h, 'info');
      placeMarker(h, `H1 (${h1s.length})`, 'info', `h1-${i}`);
    } else {
      highlight(h, 'info');
      placeMarker(h, `H${level}`, 'info', `h-${i}`);
    }
    prev = level;
  });
}

function paintLinks() {
  Array.from(document.querySelectorAll('a')).forEach((a, i) => {
    const text = (a.textContent || '').replace(/\s+/g, ' ').trim() || a.getAttribute('aria-label') || '';
    const href = a.getAttribute('href');
    if (!text && !a.querySelector('img[alt]')) {
      highlight(a, 'danger');
      placeMarker(a, 'Weak/empty anchor', 'danger', `a-empty-${i}`);
    } else if (!href || href.trim() === '' || href.trim() === '#') {
      highlight(a, 'warn');
      placeMarker(a, 'Empty href', 'warn', `a-href-${i}`);
    }
  });
}

function paintCanonical() {
  const links = Array.from(document.querySelectorAll('link[rel="canonical" i]'));
  if (links.length === 0) return;
  const head = document.head || document.documentElement;
  highlight(head, links.length > 1 ? 'warn' : 'info');
  placeMarker(head, links.length > 1 ? `Canonical ×${links.length}` : `Canonical: ${links[0].getAttribute('href') || ''}`, links.length > 1 ? 'warn' : 'info', 'canonical');
}

function paintRobots() {
  const robots = document.querySelector('meta[name="robots" i], meta[name="googlebot" i]');
  if (!robots) return;
  const content = robots.getAttribute('content') || '';
  const danger = /noindex/i.test(content);
  highlight(robots, danger ? 'danger' : 'info');
  placeMarker(robots, `Robots: ${content}`, danger ? 'danger' : 'info', 'robots');
}

function paintStructured() {
  Array.from(document.querySelectorAll('script[type="application/ld+json"]')).forEach((s, i) => {
    let sev: 'info' | 'warn' | 'danger' = 'info';
    try {
      JSON.parse(s.textContent || '');
    } catch {
      sev = 'danger';
    }
    highlight(s, sev);
    placeMarker(s, sev === 'danger' ? 'Bad JSON-LD' : 'JSON-LD', sev, `ld-${i}`);
  });
  Array.from(document.querySelectorAll('[itemscope]')).slice(0, 30).forEach((el, i) => {
    highlight(el, 'info');
    placeMarker(el, 'Microdata', 'info', `md-${i}`);
  });
}

export function applyOverlays(layers?: Partial<LayerState>) {
  ensureStyles();
  if (layers) state.layers = { ...state.layers, ...layers };
  clearOverlays();
  if (!state.enabled) return;
  if (state.layers.images) paintImages();
  if (state.layers.headings) paintHeadings();
  if (state.layers.links) paintLinks();
  if (state.layers.canonical) paintCanonical();
  if (state.layers.robots) paintRobots();
  if (state.layers.structured) paintStructured();
}

export function enableOverlays(layers?: Partial<LayerState>) {
  state.enabled = true;
  applyOverlays(layers);
  return { ok: true, enabled: true, layers: state.layers };
}

export function disableOverlays() {
  state.enabled = false;
  clearOverlays();
  document.getElementById(ROOT_ID)?.remove();
  document.getElementById(STYLE_ID)?.remove();
  return { ok: true, enabled: false };
}

export function toggleOverlays(layers?: Partial<LayerState>) {
  return state.enabled ? disableOverlays() : enableOverlays(layers);
}

export function scrollToOverlayTarget(id: string) {
  const marker = state.markers.find((m) => m.dataset.id === id);
  marker?.click();
  return { ok: Boolean(marker) };
}

export function getOverlayState() {
  return { enabled: state.enabled, layers: state.layers, markerCount: state.markers.length };
}
