import type {
  KeywordAnalysis,
  KeywordCluster,
  KeywordIntent,
  KeywordPhrase,
  KeywordPlacement,
  PageSnapshot,
} from '@/types';

const STOP_WORDS = new Set(
  `a an the and or but if in on at to for of as by with from into over after under again further then once here there when where why how all each few more most other some such no nor not only own same so than too very can will just should now is are was were be been being it this that these those you your we our they their he she his her its i me my we us our`.split(
    /\s+/,
  ),
);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function extractPhrases(text: string, max = 40): KeywordPhrase[] {
  const words = tokenize(text);
  const counts = new Map<string, number>();

  for (let i = 0; i < words.length; i++) {
    const unigram = words[i];
    counts.set(unigram, (counts.get(unigram) || 0) + 1);
    if (i < words.length - 1) {
      const bigram = `${words[i]} ${words[i + 1]}`;
      counts.set(bigram, (counts.get(bigram) || 0) + 1);
    }
    if (i < words.length - 2) {
      const trigram = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
      counts.set(trigram, (counts.get(trigram) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .filter(([phrase, count]) => count >= 2 || phrase.includes(' '))
    .sort((a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length)
    .slice(0, max)
    .map(([phrase, count]) => {
      const intent = classifyIntent(phrase);
      return {
        phrase,
        count,
        local: true as const,
        intent: intent.intent,
        intentConfidence: intent.confidence,
      };
    });
}

export function classifyIntent(keyword: string): { intent: KeywordIntent; confidence: number } {
  const k = keyword.toLowerCase();
  if (/\b(buy|price|pricing|order|discount|coupon|cheap|deal|shop|purchase|subscribe)\b/.test(k)) {
    return { intent: 'transactional', confidence: 0.75 };
  }
  if (/\b(best|vs|versus|review|compare|comparison|top|alternative)\b/.test(k)) {
    return { intent: 'commercial', confidence: 0.7 };
  }
  if (/\b(login|sign in|official|website|homepage|brand)\b/.test(k)) {
    return { intent: 'navigational', confidence: 0.65 };
  }
  if (/\b(how|what|why|guide|tutorial|meaning|definition|examples?|tips?)\b/.test(k)) {
    return { intent: 'informational', confidence: 0.7 };
  }
  return { intent: 'informational', confidence: 0.45 };
}

function includesKeyword(haystack: string | null | undefined, keyword: string): boolean {
  if (!haystack || !keyword.trim()) return false;
  return haystack.toLowerCase().includes(keyword.toLowerCase().trim());
}

function analyzePlacements(snapshot: PageSnapshot, keyword: string): KeywordPlacement[] {
  const alts = snapshot.images.map((i) => i.alt || '').join(' ');
  const anchors = snapshot.links
    .filter((l) => l.isInternal)
    .map((l) => l.text)
    .join(' ');
  const h2 = snapshot.headings.filter((h) => h.level === 2).map((h) => h.text).join(' ');
  const h3 = snapshot.headings.filter((h) => h.level === 3).map((h) => h.text).join(' ');
  const h1 = snapshot.headings.filter((h) => h.level === 1).map((h) => h.text).join(' ');
  const sd = snapshot.structuredData.map((s) => s.raw).join(' ');

  return [
    { location: 'Title', present: includesKeyword(snapshot.meta.title, keyword), evidence: snapshot.meta.title || '—' },
    {
      location: 'Meta description',
      present: includesKeyword(snapshot.meta.description, keyword),
      evidence: snapshot.meta.description || '—',
    },
    { location: 'URL', present: includesKeyword(snapshot.url, keyword.replace(/\s+/g, '-')), evidence: snapshot.url },
    { location: 'H1', present: includesKeyword(h1, keyword), evidence: h1 || '—' },
    { location: 'H2', present: includesKeyword(h2, keyword), evidence: h2.slice(0, 200) || '—' },
    { location: 'H3', present: includesKeyword(h3, keyword), evidence: h3.slice(0, 200) || '—' },
    {
      location: 'Body content',
      present: includesKeyword(snapshot.bodyTextSample, keyword),
      evidence: `~${snapshot.wordCount} words analyzed`,
    },
    { location: 'Image alt text', present: includesKeyword(alts, keyword), evidence: alts.slice(0, 200) || '—' },
    {
      location: 'Internal link anchors',
      present: includesKeyword(anchors, keyword),
      evidence: anchors.slice(0, 200) || '—',
    },
    { location: 'Structured data', present: includesKeyword(sd, keyword), evidence: sd.slice(0, 200) || '—' },
  ];
}

function clusterPhrases(phrases: KeywordPhrase[]): KeywordCluster[] {
  const clusters: KeywordCluster[] = [];
  const used = new Set<string>();

  for (const phrase of phrases) {
    if (used.has(phrase.phrase)) continue;
    const root = phrase.phrase.split(' ')[0];
    const related = phrases
      .filter((p) => !used.has(p.phrase) && (p.phrase.includes(root) || root.includes(p.phrase.split(' ')[0])))
      .slice(0, 8);
    related.forEach((r) => used.add(r.phrase));
    if (related.length === 0) continue;
    clusters.push({
      id: `cluster_${clusters.length + 1}`,
      name: root.charAt(0).toUpperCase() + root.slice(1),
      keywords: related.map((r) => r.phrase),
      methodology:
        'Lexical clustering by shared root words and phrase structure. Not SERP-based similarity.',
    });
  }

  return clusters.slice(0, 8);
}

export function analyzeKeywords(snapshot: PageSnapshot, targetKeyword: string): KeywordAnalysis {
  const corpus = [
    snapshot.meta.title,
    snapshot.meta.description,
    snapshot.bodyTextSample,
    ...snapshot.headings.map((h) => h.text),
    ...snapshot.images.map((i) => i.alt || ''),
  ]
    .filter(Boolean)
    .join(' ');

  const phrases = extractPhrases(corpus);
  const placements = analyzePlacements(snapshot, targetKeyword);
  const intent = classifyIntent(targetKeyword);
  const presentCount = placements.filter((p) => p.present).length;

  const recommendations: string[] = [];
  if (!placements.find((p) => p.location === 'Title')?.present) {
    recommendations.push('Consider including the topic naturally in the title when it fits user intent.');
  }
  if (!placements.find((p) => p.location === 'H1')?.present) {
    recommendations.push('Align the primary H1 with the page’s main topic / target phrase when natural.');
  }
  if (!placements.find((p) => p.location === 'Meta description')?.present) {
    recommendations.push('Mention the topic in the meta description to improve relevance messaging in SERPs.');
  }
  if (presentCount >= 6) {
    recommendations.push('Topic coverage looks solid across key placements. Focus on helpful, unique content depth.');
  }
  recommendations.push(
    'Avoid forced keyword density. Prefer clear topical relevance and natural language for search intent.',
  );

  return {
    targetKeyword,
    placements,
    phrases,
    clusters: clusterPhrases(phrases),
    recommendations,
    intent: intent.intent,
    intentConfidence: intent.confidence,
    note: 'Suggestions are extracted locally from page content. No live search volume, CPC, or difficulty data is included.',
  };
}

/** Provider abstraction for future SERP/volume APIs via secure backend. */
export interface KeywordDataProvider {
  id: string;
  name: string;
  configured: boolean;
  getRelatedKeywords?(seed: string): Promise<KeywordPhrase[]>;
}

export class LocalKeywordProvider implements KeywordDataProvider {
  id = 'local';
  name = 'Local content extraction';
  configured = true;

  async getRelatedKeywords(seed: string, snapshot?: PageSnapshot): Promise<KeywordPhrase[]> {
    if (!snapshot) return [];
    return analyzeKeywords(snapshot, seed).phrases;
  }
}

export function getKeywordProvider(): KeywordDataProvider {
  // Future: read backend provider config; never embed API keys in the extension.
  return new LocalKeywordProvider();
}
