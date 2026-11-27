import type { KeywordAnalysis, SeoAnalysis } from '@/types';

export interface AiAdviceRequest {
  analysis: SeoAnalysis;
  keyword?: KeywordAnalysis | null;
  consent: boolean;
}

export interface AiAdviceResult {
  titles: string[];
  metaDescriptions: string[];
  headingSuggestions: string[];
  topicSuggestions: string[];
  internalLinkIdeas: string[];
  indexabilityChecklist: string[];
  technicalTips: string[];
  contentBrief: string;
  source: 'local-rules' | 'backend-ai';
  disclaimer: string;
}

/**
 * Local rule-based advisor (no external API). Backend AI can replace this
 * when credentials exist server-side and the user consents.
 */
export function generateLocalAdvice(req: AiAdviceRequest): AiAdviceResult {
  if (!req.consent) {
    throw new Error('AI advisor requires explicit user consent before using page analysis context.');
  }

  const { analysis, keyword } = req;
  const title = analysis.snapshot.meta.title || 'Untitled page';
  const topic = keyword?.targetKeyword || analysis.snapshot.headings.find((h) => h.level === 1)?.text || title;
  const critical = analysis.issues.filter((i) => i.severity === 'critical' || i.severity === 'high');

  return {
    titles: [
      `${topic}: A Practical Guide`,
      `How to Improve ${topic} (Actionable Tips)`,
      `${topic} Explained for Better Results`,
    ],
    metaDescriptions: [
      `Learn about ${topic}. Clear guidance based on this page’s current SEO signals and content structure.`,
      `Explore ${topic} with actionable recommendations to improve clarity, structure, and discoverability.`,
    ],
    headingSuggestions: [
      `What is ${topic}?`,
      `Key benefits of ${topic}`,
      `Common mistakes to avoid`,
      `Step-by-step recommendations`,
      `FAQs about ${topic}`,
    ],
    topicSuggestions: (keyword?.phrases || [])
      .slice(0, 8)
      .map((p) => p.phrase)
      .concat(['implementation checklist', 'best practices', 'examples']),
    internalLinkIdeas: analysis.snapshot.links
      .filter((l) => l.isInternal && l.text)
      .slice(0, 5)
      .map((l) => `Strengthen contextual link to “${l.text}” (${l.href})`),
    indexabilityChecklist: [
      'Confirm robots directives allow indexing when intended',
      'Validate canonical points to the preferred URL',
      'Check HTTP status and X-Robots-Tag in Network/response headers',
      'Ensure robots.txt does not block important paths',
      ...critical.filter((i) => i.category === 'indexability').map((i) => i.recommendation),
    ],
    technicalTips: critical
      .filter((i) => i.category === 'technical' || i.category === 'metadata')
      .map((i) => i.recommendation)
      .slice(0, 6),
    contentBrief: `Create a helpful page about “${topic}” that matches search intent (${keyword?.intent ?? 'informational'}). Cover definitions, practical steps, common pitfalls, and FAQs. Use a clear H1, logical H2/H3 structure, descriptive image alts, and natural mentions of related phrases. Fix: ${critical
      .slice(0, 3)
      .map((i) => i.title)
      .join('; ') || 'no critical issues'}.`,
    source: 'local-rules',
    disclaimer:
      'Generated locally from your analysis data. Not live AI model output. Does not invent rankings, volume, or indexation status.',
  };
}

export async function requestAiAdvice(req: AiAdviceRequest): Promise<AiAdviceResult> {
  // Prefer local advice; optionally enrich via secure backend when configured.
  const local = generateLocalAdvice(req);
  try {
    const { getBackendConfig, isBackendConfigured, requestCloudAi } = await import('@/backend/client');
    const config = await getBackendConfig();
    if (!isBackendConfigured(config) || !req.consent) return local;
    const cloud = await requestCloudAi({
      consent: req.consent,
      promptSummary: local.contentBrief.slice(0, 1200),
    });
    if (!cloud.ok || !cloud.text) return local;
    return {
      ...local,
      contentBrief: cloud.text,
      source: 'backend-ai',
      disclaimer:
        'Generated via your configured backend AI. Secrets stay server-side. Not a Google ranking guarantee.',
    };
  } catch {
    return local;
  }
}
