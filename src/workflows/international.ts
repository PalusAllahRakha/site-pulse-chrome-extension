import type { PageSnapshot } from '@/types';
import type { HreflangIssue, InternationalSeoReport } from '@/types/workflows';

const LANG_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$|^x-default$/i;

export function analyzeInternationalSeo(snapshot: PageSnapshot): InternationalSeoReport {
  const issues: HreflangIssue[] = [];
  const entries = snapshot.indexability.hreflang.map((e) => ({
    lang: e.lang,
    href: e.href,
    codeValid: LANG_RE.test(e.lang.trim()),
  }));

  if (!snapshot.meta.language) {
    issues.push({
      id: 'html-lang-missing',
      title: 'Missing HTML language declaration',
      severity: 'medium',
      evidence: 'html[lang] empty',
      recommendation: 'Set lang on the <html> element.',
      confidence: 'high',
    });
  }

  const invalid = entries.filter((e) => !e.codeValid);
  if (invalid.length) {
    issues.push({
      id: 'hreflang-invalid',
      title: 'Invalid hreflang language-region codes',
      severity: 'high',
      evidence: invalid.map((e) => e.lang).join(', '),
      recommendation: 'Use valid BCP47 codes or x-default.',
      confidence: 'high',
    });
  }

  const langs = entries.map((e) => e.lang.toLowerCase());
  const dupes = [...new Set(langs.filter((l, i) => langs.indexOf(l) !== i))];
  if (dupes.length) {
    issues.push({
      id: 'hreflang-dupes',
      title: 'Duplicate hreflang declarations',
      severity: 'medium',
      evidence: dupes.join(', '),
      recommendation: 'Each language code should map to one URL.',
      confidence: 'high',
    });
  }

  if (entries.length && snapshot.meta.canonical) {
    const canonicalConflicts = entries.filter((e) => {
      try {
        return new URL(e.href, snapshot.url).hostname !== new URL(snapshot.meta.canonical!, snapshot.url).hostname;
      } catch {
        return false;
      }
    });
    if (canonicalConflicts.length) {
      issues.push({
        id: 'hreflang-canonical-host',
        title: 'Hreflang hosts differ from canonical host',
        severity: 'low',
        evidence: canonicalConflicts.map((e) => `${e.lang}→${e.href}`).join('; '),
        recommendation: 'Confirm intentional multi-host setups; otherwise align hosts.',
        confidence: 'medium',
      });
    }
  }

  if (snapshot.meta.language && entries.length) {
    const html = snapshot.meta.language.toLowerCase();
    const match = entries.some(
      (e) => e.lang.toLowerCase() === html || e.lang.toLowerCase().startsWith(`${html.split('-')[0]}-`),
    );
    if (!match) {
      issues.push({
        id: 'lang-mismatch',
        title: 'Possible language mismatch signals',
        severity: 'low',
        evidence: `html lang=${snapshot.meta.language}; hreflang=${langs.join(', ')}`,
        recommendation: 'Ensure page language and hreflang annotations agree.',
        confidence: 'medium',
      });
    }
  }

  if (entries.length === 0) {
    issues.push({
      id: 'hreflang-none',
      title: 'No hreflang annotations on this page',
      severity: 'info',
      evidence: 'No rel=alternate hreflang links detected',
      recommendation: 'Add hreflang only if you publish language/region alternates.',
      confidence: 'high',
    });
  }

  return {
    htmlLang: snapshot.meta.language,
    entries,
    issues,
    checklist: [
      'Confirm every language version includes reciprocal return annotations (requires fetching alternates)',
      'Include self-referencing hreflang where applicable',
      'Add x-default for language selectors when needed',
      'Align canonical and hreflang preferred URLs',
      'Validate language-region codes (BCP47)',
      'Do not infer whole-site international coverage from one page',
    ],
    mappingNote:
      'Visualization reflects annotations on the current page only. Return-link verification across the full international set requires fetching alternate URLs.',
  };
}
