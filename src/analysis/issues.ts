import type { PageSnapshot, SeoIssue } from '@/types';
import { RULES } from './rules';
import { normalizeUrl } from '@/utils/url';

function issueFrom(
  ruleId: keyof typeof RULES,
  evidence: string,
  extras?: Partial<SeoIssue>,
): SeoIssue {
  const rule = RULES[ruleId];
  return {
    id: `${rule.id}-${extras?.element ?? 'page'}`,
    title: rule.title,
    severity: rule.severity,
    category: rule.category,
    description: rule.description,
    evidence,
    recommendation: rule.recommendation,
    affectsScore: rule.affectsScore,
    scoreDeduction: rule.scoreDeduction,
    source: 'browser',
    confidence: 'high',
    ...extras,
  };
}

export function detectIssues(snapshot: PageSnapshot): SeoIssue[] {
  const issues: SeoIssue[] = [];
  const { meta, headings, images, links, structuredData, social, technical, indexability, wordCount } =
    snapshot;

  // Metadata
  if (!meta.title && meta.titleCount === 0) {
    issues.push(issueFrom('missing_title', 'No <title> element found.'));
  } else if (meta.title !== null && meta.title.trim() === '') {
    issues.push(issueFrom('empty_title', 'Title element is empty.'));
  } else if (meta.title) {
    if (meta.titleLength < 20) {
      issues.push(issueFrom('short_title', `Title (${meta.titleLength} chars): "${meta.title}"`));
    } else if (meta.titleLength > 60) {
      issues.push(issueFrom('long_title', `Title (${meta.titleLength} chars): "${meta.title}"`));
    }
  }
  if (meta.titleCount > 1) {
    issues.push(issueFrom('multiple_titles', `Found ${meta.titleCount} title elements.`));
  }

  if (meta.description === null) {
    issues.push(issueFrom('missing_description', 'No meta name="description" found.'));
  } else if (meta.description.trim() === '') {
    issues.push(issueFrom('empty_description', 'Meta description is empty.'));
  } else {
    if (meta.descriptionLength < 70) {
      issues.push(
        issueFrom('short_description', `Description (${meta.descriptionLength} chars): "${meta.description}"`),
      );
    } else if (meta.descriptionLength > 160) {
      issues.push(
        issueFrom('long_description', `Description (${meta.descriptionLength} chars): "${meta.description}"`),
      );
    }
  }

  // Content
  const h1s = headings.filter((h) => h.level === 1);
  if (h1s.length === 0) {
    issues.push(issueFrom('missing_h1', 'No H1 headings detected.'));
  } else if (h1s.length > 1) {
    issues.push(
      issueFrom('multiple_h1', `Found ${h1s.length} H1 headings: ${h1s.map((h) => `"${h.text}"`).join(', ')}`),
    );
  }

  const emptyHeadings = headings.filter((h) => h.empty);
  if (emptyHeadings.length > 0) {
    issues.push(
      issueFrom('empty_heading', `${emptyHeadings.length} empty heading(s) at levels: ${emptyHeadings.map((h) => `H${h.level}`).join(', ')}`),
    );
  }

  let prevLevel = 0;
  for (const h of headings) {
    if (prevLevel > 0 && h.level > prevLevel + 1) {
      issues.push(
        issueFrom(
          'skipped_heading',
          `Heading jumps from H${prevLevel} to H${h.level} near "${h.text.slice(0, 60)}"`,
        ),
      );
      break;
    }
    prevLevel = h.level;
  }

  if (wordCount > 0 && wordCount < 150) {
    issues.push(issueFrom('thin_content', `Approximate visible word count: ${wordCount}`));
  }

  // Images
  const missingAlt = images.filter((i) => !i.hasAltAttr);
  const emptyAlt = images.filter((i) => i.hasAltAttr && i.emptyAlt);
  const oversized = images.filter((i) => i.potentiallyOversized);

  if (missingAlt.length > 0) {
    issues.push(
      issueFrom(
        'images_missing_alt',
        `${missingAlt.length} of ${images.length} images lack an alt attribute.`,
        { element: missingAlt[0]?.src },
      ),
    );
  }
  if (emptyAlt.length >= 3) {
    issues.push(
      issueFrom(
        'many_empty_alts',
        `${emptyAlt.length} images use alt="". Empty alt can be correct for decorative images.`,
      ),
    );
  }
  if (oversized.length > 0) {
    issues.push(
      issueFrom(
        'oversized_images',
        `${oversized.length} image(s) appear oversized (e.g. ${oversized[0]?.naturalWidth}×${oversized[0]?.naturalHeight}).`,
      ),
    );
  }

  // Links
  const emptyTextLinks = links.filter((l) => l.emptyText);
  const emptyHrefLinks = links.filter((l) => l.emptyHref);
  const unsafeBlank = links.filter((l) => l.targetBlank && !l.hasNoopener);

  if (emptyTextLinks.length > 0) {
    issues.push(
      issueFrom('empty_links', `${emptyTextLinks.length} link(s) lack accessible text.`, {
        url: emptyTextLinks[0]?.href,
      }),
    );
  }
  if (emptyHrefLinks.length > 0) {
    issues.push(
      issueFrom('empty_href', `${emptyHrefLinks.length} link(s) have empty or missing href.`),
    );
  }
  if (unsafeBlank.length > 0) {
    issues.push(
      issueFrom(
        'blank_without_noopener',
        `${unsafeBlank.length} target="_blank" link(s) missing noopener/noreferrer.`,
      ),
    );
  }

  // Indexability
  if (indexability.noindex) {
    issues.push(
      issueFrom('noindex', `Robots directives: ${indexability.robotsDirectives.join(', ') || 'noindex'}`),
    );
  }
  if (indexability.multipleCanonicals) {
    issues.push(
      issueFrom('multiple_canonicals', `Found ${meta.canonicalCount} canonical declarations.`),
    );
  } else if (!meta.canonical) {
    issues.push(issueFrom('missing_canonical', 'No rel=canonical link found.'));
  } else if (indexability.canonicalMismatch) {
    issues.push(
      issueFrom(
        'canonical_mismatch',
        `Current: ${normalizeUrl(snapshot.url)} → Canonical: ${meta.canonical}`,
      ),
    );
  }

  // Technical
  if (!technical.isHttps && technical.url.startsWith('http:')) {
    issues.push(issueFrom('not_https', `Protocol: ${new URL(technical.url).protocol}`));
  }
  if (!meta.viewport) {
    issues.push(issueFrom('missing_viewport', 'No meta name="viewport" found.'));
  }
  if (!meta.charset) {
    issues.push(issueFrom('missing_charset', 'No charset declaration detected.'));
  }
  if (!meta.language) {
    issues.push(issueFrom('missing_lang', 'html[lang] is missing or empty.'));
  }
  if (technical.urlLength > 100) {
    issues.push(issueFrom('long_url', `URL length: ${technical.urlLength} characters.`));
  }

  const badJsonLd = structuredData.filter((s) => s.type === 'json-ld' && s.parseError);
  if (badJsonLd.length > 0) {
    issues.push(
      issueFrom('malformed_jsonld', badJsonLd.map((s) => s.parseError).join('; ')),
    );
  }

  // Social
  const ogMissing = !social.ogTitle || !social.ogDescription || !social.ogImage;
  if (ogMissing) {
    const missing = [
      !social.ogTitle && 'og:title',
      !social.ogDescription && 'og:description',
      !social.ogImage && 'og:image',
    ].filter(Boolean);
    issues.push(issueFrom('missing_og', `Missing: ${missing.join(', ')}`));
  }

  const twitterMissing = !social.twitterCard && (!social.twitterTitle || !social.twitterImage);
  if (twitterMissing && ogMissing) {
    issues.push(
      issueFrom(
        'missing_twitter',
        `twitter:card=${social.twitterCard ?? 'none'}, title=${social.twitterTitle ?? 'none'}`,
      ),
    );
  }

  return issues;
}
