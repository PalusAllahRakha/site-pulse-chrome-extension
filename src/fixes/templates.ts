export type CmsId = 'generic' | 'wordpress' | 'shopify' | 'nextjs';

export interface CmsFixTemplate {
  cms: CmsId;
  label: string;
  steps: string[];
}

const GENERIC: Record<string, string[]> = {
  missing_title: ['Add a unique <title> in the document <head>.', 'Keep important keywords near the start (~50–60 chars).'],
  empty_title: ['Replace the empty <title> with descriptive text.', 'Avoid placeholder titles like “Home” alone.'],
  short_title: ['Expand the title with topic + brand when useful.', 'Lead with the primary phrase users search for.'],
  long_title: ['Shorten the title; put the value proposition first.', 'Accept that SERP truncation varies by device.'],
  multiple_titles: ['Remove duplicate <title> tags from templates/plugins.', 'Keep exactly one title in <head>.'],
  missing_description: ['Add <meta name="description" content="...">.', 'Summarize the page value in ~120–160 characters.'],
  empty_description: ['Fill the meta description with a unique summary.', 'Do not leave the content attribute empty.'],
  short_description: ['Add context that encourages clicks.', 'Mention the primary benefit or audience.'],
  long_description: ['Trim to roughly 160 characters.', 'Front-load the strongest reason to click.'],
  missing_h1: ['Add one clear H1 that matches the page topic.', 'Align H1 with title intent without stuffing.'],
  multiple_h1: ['Prefer a single primary H1 when possible.', 'Ensure each H1 has a distinct purpose.'],
  empty_heading: ['Remove empty headings or add meaningful text.', 'Check CMS blocks that render blank headings.'],
  skipped_heading: ['Fix heading order (H2 → H3, not H2 → H4).', 'Use headings for structure, not styling.'],
  thin_content: ['Expand with useful, original content for the intent.', 'Add FAQs, steps, or examples where appropriate.'],
  images_missing_alt: ['Add alt attributes to informative images.', 'Use alt="" only for decorative images.'],
  many_empty_alts: ['Audit empty alts; describe informative images.', 'Keep decorative images with alt="".'],
  oversized_images: ['Compress and resize images to display size.', 'Prefer modern formats (WebP/AVIF) when possible.'],
  empty_links: ['Add visible link text or aria-label.', 'Avoid icon-only links without accessible names.'],
  empty_href: ['Point anchors to real URLs or use <button> for actions.', 'Remove href="" placeholders.'],
  blank_without_noopener: ['Add rel="noopener noreferrer" on target="_blank" links.', 'Audit templates that inject external links.'],
  noindex: ['Remove noindex if the page should rank.', 'Confirm staging vs production robots settings.'],
  canonical_mismatch: ['Confirm the preferred URL is intentional.', 'Align canonical with the URL you want indexed.'],
  multiple_canonicals: ['Keep a single rel=canonical in <head>.', 'Disable plugins that inject a second canonical.'],
  missing_canonical: ['Add a self-referencing canonical when helpful.', 'Ensure it matches the preferred URL.'],
  not_https: ['Enable HTTPS with a valid certificate.', 'Redirect HTTP → HTTPS sitewide.'],
  missing_viewport: ['Add <meta name="viewport" content="width=device-width, initial-scale=1">.', 'Verify mobile templates include it.'],
  missing_charset: ['Declare <meta charset="utf-8"> early in <head>.', 'Ensure the server Content-Type includes charset.'],
  missing_lang: ['Set <html lang="en"> (or the correct language).', 'Match lang to the primary content language.'],
  long_url: ['Shorten path segments when practical.', 'Avoid unnecessary query parameters in canonical URLs.'],
  malformed_jsonld: ['Validate JSON-LD in Rich Results / Schema validator.', 'Fix commas, quotes, and @type values.'],
  missing_og: ['Add og:title, og:description, and og:image.', 'Use absolute image URLs for social previews.'],
  missing_twitter: ['Add twitter:card (and title/description/image as needed).', 'OG tags can cover many preview cases.'],
};

const WORDPRESS: Partial<Record<string, string[]>> = {
  missing_title: ['Yoast/Rank Math/SEOPress: set the SEO title for the post/page.', 'Theme: ensure header.php outputs a single wp_title/title-tag.'],
  missing_description: ['Set the meta description in your SEO plugin for this URL.', 'Avoid leaving the plugin field blank so it does not omit the tag.'],
  missing_h1: ['Edit the page title / block theme heading so an H1 renders.', 'Check if the theme hides the title on this template.'],
  images_missing_alt: ['Media Library → edit image → Alternative Text.', 'In the block editor, fill Alt text on each Image block.'],
  noindex: ['SEO plugin → Search appearance → ensure “noindex” is off.', 'Quick Edit / SEO metabox: uncheck noindex for this post.'],
  multiple_canonicals: ['Disable duplicate canonical output from theme + SEO plugin.', 'Keep only the SEO plugin canonical.'],
  missing_og: ['Enable social / Open Graph in Yoast or Rank Math.', 'Upload a social image for the post.'],
  malformed_jsonld: ['Disable conflicting schema plugins or fix custom schema.', 'Use the SEO plugin’s schema settings for Article/Product.'],
};

const SHOPIFY: Partial<Record<string, string[]>> = {
  missing_title: ['Admin → page/product → Search engine listing → edit title.', 'Theme liquid: ensure <title>{{ page_title }}</title> is present.'],
  missing_description: ['Edit Search engine listing → description for the resource.', 'Avoid blank metafields that suppress description output.'],
  missing_h1: ['Ensure product/collection templates render a single H1.', 'Check apps that replace the title block.'],
  images_missing_alt: ['Products → media → add alt text for each image.', 'Collections/pages: set image alt in the theme editor.'],
  noindex: ['Online Store → Preferences → check password/storefront indexing settings.', 'Remove noindex from theme.liquid / apps for live pages.'],
  missing_canonical: ['Most themes output canonical automatically; restore theme defaults if removed.', 'Avoid apps that strip {{ canonical_url }}.'],
  missing_og: ['Confirm theme outputs OG tags; add via theme or SEO app.', 'Set featured images so og:image has a source.'],
  oversized_images: ['Upload reasonably sized product images; use Shopify CDN transforms.', 'Avoid huge hero PNGs in the theme customizer.'],
};

const NEXTJS: Partial<Record<string, string[]>> = {
  missing_title: ['App Router: export metadata.title or generateMetadata().', 'Pages Router: set <Head><title>…</title></Head> / next/head.'],
  missing_description: ['Set metadata.description in the route segment.', 'Ensure layout metadata is not overridden with empty values.'],
  missing_h1: ['Render an H1 in the page component (not only in metadata).', 'Check client-only titles that never SSR.'],
  missing_canonical: ['Set metadata.alternates.canonical for the route.', 'Avoid conflicting canonicals from multiple layouts.'],
  missing_og: ['Configure metadata.openGraph title/description/images.', 'Use absolute URLs for OG images (metadataBase).'],
  missing_twitter: ['Set metadata.twitter card/title/description/images.', 'Align with openGraph when possible.'],
  malformed_jsonld: ['Serialize JSON-LD with JSON.stringify in a <script type="application/ld+json">.', 'Validate in development before deploy.'],
  missing_lang: ['Set <html lang="..."> in app/layout.tsx.', 'Use next-intl / routing locale if multi-language.'],
  noindex: ['Remove robots: { index: false } from metadata for production pages.', 'Check middleware headers that set X-Robots-Tag.'],
};

function mergeSteps(ruleId: string, cms: CmsId): string[] {
  const base = GENERIC[ruleId] || ['Follow the general recommendation for this issue.'];
  const extra =
    cms === 'wordpress'
      ? WORDPRESS[ruleId]
      : cms === 'shopify'
        ? SHOPIFY[ruleId]
        : cms === 'nextjs'
          ? NEXTJS[ruleId]
          : undefined;
  return extra ? [...extra, ...base.filter((s) => !extra.includes(s))] : base;
}

export const CMS_OPTIONS: Array<{ id: CmsId; label: string }> = [
  { id: 'generic', label: 'Generic HTML' },
  { id: 'wordpress', label: 'WordPress' },
  { id: 'shopify', label: 'Shopify' },
  { id: 'nextjs', label: 'Next.js' },
];

export function getFixTemplates(ruleId: string): CmsFixTemplate[] {
  const id = ruleId.replace(/-.*/, '');
  const normalized = id.includes('_') ? id : ruleId.split('-')[0] || ruleId;
  const key = GENERIC[ruleId] ? ruleId : GENERIC[normalized] ? normalized : ruleId;

  return CMS_OPTIONS.map((cms) => ({
    cms: cms.id,
    label: cms.label,
    steps: mergeSteps(GENERIC[key] ? key : ruleId, cms.id),
  }));
}

export function getFixStepsForCms(ruleId: string, cms: CmsId): string[] {
  return getFixTemplates(ruleId).find((t) => t.cms === cms)?.steps ?? mergeSteps(ruleId, cms);
}

/** Map SeoIssue.id like "missing_title-page" → rule key. */
export function ruleIdFromIssueId(issueId: string): string {
  const known = Object.keys(GENERIC);
  const hit = known.find((k) => issueId === k || issueId.startsWith(`${k}-`));
  return hit || issueId.replace(/-page$/, '').replace(/-\d+$/, '');
}
