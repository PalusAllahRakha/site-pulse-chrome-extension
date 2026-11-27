/**
 * Smoke-test the analysis engine against a synthetic snapshot.
 * Run: node scripts/smoke-analysis.mjs
 * (Imports compiled logic via dynamic Vite SSR is overkill; re-implements minimal assert via build artifacts.)
 */

import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { build } from 'vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'fs';
import { tmpdir } from 'os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(resolve(tmpdir(), 'sitepulse-smoke-'));

await build({
  configFile: false,
  resolve: { alias: { '@': resolve(root, 'src') } },
  build: {
    outDir: out,
    emptyOutDir: true,
    lib: {
      entry: resolve(root, 'src/analysis/index.ts'),
      formats: ['es'],
      fileName: () => 'analysis.js',
    },
    minify: false,
  },
  logLevel: 'error',
});

const mod = await import(pathToFileURL(resolve(out, 'analysis.js')).href);

const snapshot = {
  url: 'https://example.com/seo-guide',
  domain: 'example.com',
  analyzedAt: new Date().toISOString(),
  meta: {
    title: 'Complete SEO Guide for Modern Websites',
    titleCount: 1,
    titleLength: 40,
    description: 'Learn practical SEO techniques to improve crawlability, content structure, and on-page signals.',
    descriptionLength: 95,
    canonical: 'https://example.com/seo-guide',
    canonicalCount: 1,
    robots: 'index,follow',
    viewport: 'width=device-width, initial-scale=1',
    charset: 'UTF-8',
    language: 'en',
    author: null,
    themeColor: '#24755a',
    refresh: null,
  },
  headings: [
    { level: 1, text: 'Complete SEO Guide', empty: false, index: 0 },
    { level: 2, text: 'On-page basics', empty: false, index: 1 },
    { level: 3, text: 'Titles and descriptions', empty: false, index: 2 },
  ],
  images: [
    { src: '/a.jpg', alt: 'SEO checklist', hasAltAttr: true, emptyAlt: false, width: 800, height: 600, loading: 'lazy', naturalWidth: 800, naturalHeight: 600, potentiallyOversized: false },
    { src: '/b.jpg', alt: null, hasAltAttr: false, emptyAlt: false, width: 100, height: 100, loading: null, naturalWidth: 100, naturalHeight: 100, potentiallyOversized: false },
  ],
  links: [
    { href: 'https://example.com/a', text: 'Internal', isInternal: true, isExternal: false, emptyText: false, emptyHref: false, targetBlank: false, rel: '', hasNoopener: false, nofollow: false, sponsored: false, ugc: false, hasFragment: false, issues: [] },
    { href: 'https://other.com', text: 'External', isInternal: false, isExternal: true, emptyText: false, emptyHref: false, targetBlank: true, rel: '', hasNoopener: false, nofollow: false, sponsored: false, ugc: false, hasFragment: false, issues: ['target=_blank without noopener'] },
  ],
  structuredData: [
    { type: 'json-ld', raw: '{"@type":"Article"}', parsed: { '@type': 'Article' }, parseError: null, schemaTypes: ['Article'] },
  ],
  social: {
    ogTitle: 'Complete SEO Guide',
    ogDescription: 'Practical SEO techniques',
    ogImage: 'https://example.com/og.png',
    ogUrl: 'https://example.com/seo-guide',
    ogType: 'article',
    twitterCard: 'summary_large_image',
    twitterTitle: 'Complete SEO Guide',
    twitterDescription: 'Practical SEO techniques',
    twitterImage: 'https://example.com/og.png',
  },
  technical: {
    isHttps: true,
    url: 'https://example.com/seo-guide',
    urlLength: 32,
    hasQueryParams: false,
    hasFragment: false,
    pathname: '/seo-guide',
    hostname: 'example.com',
  },
  indexability: {
    noindex: false,
    nofollow: false,
    noarchive: false,
    nosnippet: false,
    robotsDirectives: ['index', 'follow'],
    canonical: 'https://example.com/seo-guide',
    canonicalMismatch: false,
    multipleCanonicals: false,
    sitemapRefs: [],
    hreflang: [],
    httpStatus: null,
    httpStatusSource: 'unavailable',
    soft404Signals: [],
    notes: [],
  },
  performance: {
    lcpMs: 1600,
    cls: 0.01,
    ttfbMs: 100,
    fcpMs: 800,
    source: 'performance-observer',
    notes: [],
  },
  wordCount: 420,
  bodyTextSample: 'Complete SEO Guide for Modern Websites. Learn practical SEO techniques to improve crawlability and content structure with actionable recommendations for metadata images and links.',
};

const analysis = mod.analyzePage(snapshot);
const bad = mod.analyzePage({
  ...snapshot,
  meta: { ...snapshot.meta, title: null, titleCount: 0, titleLength: 0, description: null, descriptionLength: 0, robots: 'noindex' },
  headings: [],
  technical: { ...snapshot.technical, isHttps: false, url: 'http://example.com/x' },
  indexability: { ...snapshot.indexability, noindex: true, robotsDirectives: ['noindex'] },
});

console.log('Good page score:', analysis.score.total, analysis.score.label);
console.log('Issues on good page:', analysis.issues.length);
console.log('Broken page score:', bad.score.total, bad.score.label);
console.log('Broken page critical/high:', bad.issues.filter((i) => i.severity === 'critical' || i.severity === 'high').map((i) => i.title));

if (!(analysis.score.total > bad.score.total)) {
  throw new Error('Expected healthy page to score higher than broken page');
}
if (analysis.score.total < 50 || analysis.score.total > 100) {
  throw new Error('Score out of expected range for healthy fixture');
}
if (bad.score.total < 0 || bad.score.total > 100) {
  throw new Error('Score clamp failed');
}

rmSync(out, { recursive: true, force: true });
console.log('Smoke test passed.');
