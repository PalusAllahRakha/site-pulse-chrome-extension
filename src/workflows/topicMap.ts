import type { PageSnapshot } from '@/types';
import type { TopicCoverageMap } from '@/types/workflows';
import { analyzeKeywords } from '@/premium/keywords';

const QUESTION_STEMS = ['what', 'why', 'how', 'when', 'where', 'who', 'which', 'can', 'should', 'does'];

export function buildTopicCoverage(snapshot: PageSnapshot, targetTopic: string): TopicCoverageMap {
  const kw = analyzeKeywords(snapshot, targetTopic || snapshot.headings.find((h) => h.level === 1)?.text || 'topic');
  const headings = snapshot.headings.map((h) => h.text).filter(Boolean);
  const mainTopic =
    snapshot.headings.find((h) => h.level === 1)?.text ||
    snapshot.meta.title ||
    targetTopic ||
    'Untitled topic';

  const supportingTopics = kw.phrases
    .filter((p) => p.phrase.includes(' ') || p.count >= 3)
    .slice(0, 12)
    .map((p) => p.phrase);

  const entities = [
    ...new Set(
      [
        ...headings,
        ...(snapshot.structuredData.flatMap((s) => s.schemaTypes) || []),
        snapshot.meta.author || '',
      ]
        .map((e) => e.trim())
        .filter((e) => e.length > 2 && e.length < 60),
    ),
  ].slice(0, 20);

  const relatedQuestions = [
    `What is ${targetTopic || mainTopic}?`,
    `How does ${targetTopic || mainTopic} work?`,
    `Why does ${targetTopic || mainTopic} matter?`,
    ...supportingTopics.slice(0, 4).map((t) => `How to improve ${t}?`),
  ];

  const suggestedSections = [
    'Overview / definition',
    'Key benefits',
    'Step-by-step guidance',
    'Common mistakes',
    'Examples',
    'FAQ',
  ].filter((section) => {
    const stem = section.toLowerCase().split(/[^a-z]+/)[0];
    return !headings.some((h) => h.toLowerCase().includes(stem));
  });

  const coveredHeadings = headings.slice(0, 20);
  const missingHints = suggestedSections.slice(0, 5);

  // Detect question-like headings already present
  const answered = headings.filter((h) => QUESTION_STEMS.some((q) => h.toLowerCase().startsWith(q)));

  return {
    targetTopic: targetTopic || mainTopic,
    mainTopic,
    supportingTopics,
    entities,
    relatedQuestions: [...new Set([...answered.map((h) => h), ...relatedQuestions])].slice(0, 10),
    suggestedSections: missingHints,
    coveredHeadings,
    missingHints,
    methodology:
      'Local topical map from headings, phrases, entities, and structured data on this page. Suggestions are estimated — not ranking requirements or authoritative search metrics.',
  };
}
