export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type IssueCategory =
  | 'metadata'
  | 'content'
  | 'images'
  | 'links'
  | 'indexability'
  | 'technical'
  | 'social';

export type ScoreCategory =
  | 'metadata'
  | 'content'
  | 'images'
  | 'links'
  | 'indexability'
  | 'technical'
  | 'social';

export type HealthLabel = 'Excellent' | 'Good' | 'Needs improvement' | 'Poor';

export interface SeoIssue {
  id: string;
  title: string;
  severity: Severity;
  category: IssueCategory;
  description: string;
  evidence: string;
  recommendation: string;
  element?: string;
  url?: string;
  affectsScore: boolean;
  scoreDeduction: number;
  source?: 'browser' | 'inferred' | 'server';
  confidence?: 'high' | 'medium' | 'low';
  impact?: string;
  fixChecklist?: string[];
}

export interface MetaData {
  title: string | null;
  titleCount: number;
  titleLength: number;
  description: string | null;
  descriptionLength: number;
  canonical: string | null;
  canonicalCount: number;
  robots: string | null;
  viewport: string | null;
  charset: string | null;
  language: string | null;
  author: string | null;
  themeColor: string | null;
  refresh: string | null;
}

export interface HeadingNode {
  level: number;
  text: string;
  empty: boolean;
  index: number;
}

export interface ImageFinding {
  src: string;
  alt: string | null;
  hasAltAttr: boolean;
  emptyAlt: boolean;
  width: number | null;
  height: number | null;
  loading: string | null;
  naturalWidth: number | null;
  naturalHeight: number | null;
  potentiallyOversized: boolean;
}

export interface LinkFinding {
  href: string;
  text: string;
  isInternal: boolean;
  isExternal: boolean;
  emptyText: boolean;
  emptyHref: boolean;
  targetBlank: boolean;
  rel: string;
  hasNoopener: boolean;
  nofollow: boolean;
  sponsored: boolean;
  ugc: boolean;
  hasFragment: boolean;
  issues: string[];
}

export interface StructuredDataItem {
  type: 'json-ld' | 'microdata' | 'rdfa';
  raw: string;
  parsed: unknown | null;
  parseError: string | null;
  schemaTypes: string[];
}

export interface SocialMeta {
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  ogUrl: string | null;
  ogType: string | null;
  twitterCard: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
}

export interface TechnicalSignals {
  isHttps: boolean;
  url: string;
  urlLength: number;
  hasQueryParams: boolean;
  hasFragment: boolean;
  pathname: string;
  hostname: string;
}

/** Best-effort Core Web Vitals-style hints from the page (not a lab Lighthouse score). */
export interface PerformanceSignals {
  lcpMs: number | null;
  cls: number | null;
  ttfbMs: number | null;
  fcpMs: number | null;
  source: 'performance-observer' | 'navigation-timing' | 'unavailable';
  notes: string[];
}

export interface IndexabilitySignals {
  noindex: boolean;
  nofollow: boolean;
  noarchive: boolean;
  nosnippet: boolean;
  robotsDirectives: string[];
  canonical: string | null;
  canonicalMismatch: boolean;
  multipleCanonicals: boolean;
  sitemapRefs: string[];
  hreflang: HreflangEntry[];
  httpStatus: number | null;
  httpStatusSource: 'unavailable' | 'browser' | 'server';
  soft404Signals: string[];
  notes: string[];
}

export interface HreflangEntry {
  lang: string;
  href: string;
}

export interface CategoryScore {
  category: ScoreCategory;
  score: number;
  weight: number;
  maxPoints: number;
  earnedPoints: number;
  checksPassed: number;
  checksFailed: number;
}

export interface SeoScore {
  total: number;
  label: HealthLabel;
  categories: CategoryScore[];
  errors: number;
  warnings: number;
  passed: number;
  totalChecks: number;
  methodology: string;
}

export interface PageSnapshot {
  url: string;
  domain: string;
  analyzedAt: string;
  meta: MetaData;
  headings: HeadingNode[];
  images: ImageFinding[];
  links: LinkFinding[];
  structuredData: StructuredDataItem[];
  social: SocialMeta;
  technical: TechnicalSignals;
  indexability: IndexabilitySignals;
  performance: PerformanceSignals;
  wordCount: number;
  bodyTextSample: string;
}

export interface SeoAnalysis {
  snapshot: PageSnapshot;
  issues: SeoIssue[];
  score: SeoScore;
  recommendations: string[];
}

export interface AuditRecord {
  id: string;
  url: string;
  domain: string;
  analyzedAt: string;
  score: number;
  label: HealthLabel;
  errors: number;
  warnings: number;
  summary: {
    title: string | null;
    description: string | null;
  };
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ExtensionSettings {
  theme: ThemeMode;
  autoAnalyze: boolean;
  saveHistory: boolean;
  historyLimit: number;
  onboardingComplete: boolean;
  aiConsent: boolean;
  preferredCms: 'generic' | 'wordpress' | 'shopify' | 'nextjs';
  openSidePanelOnAction: boolean;
  backendBaseUrl: string;
}

export type KeywordIntent =
  | 'informational'
  | 'navigational'
  | 'commercial'
  | 'transactional';

export interface KeywordPlacement {
  location: string;
  present: boolean;
  evidence: string;
}

export interface KeywordPhrase {
  phrase: string;
  count: number;
  local: true;
  intent?: KeywordIntent;
  intentConfidence?: number;
}

export interface KeywordCluster {
  id: string;
  name: string;
  keywords: string[];
  methodology: string;
}

export interface KeywordAnalysis {
  targetKeyword: string;
  placements: KeywordPlacement[];
  phrases: KeywordPhrase[];
  clusters: KeywordCluster[];
  recommendations: string[];
  intent: KeywordIntent;
  intentConfidence: number;
  note: string;
}

export type PlanId = 'free' | 'pro' | 'agency';

export interface Entitlements {
  plan: PlanId;
  features: {
    basicAnalysis: boolean;
    advancedIndexability: boolean;
    keywordIntelligence: boolean;
    contentOptimization: boolean;
    competitorComparison: boolean;
    bulkAnalysis: boolean;
    premiumReports: boolean;
    cloudHistory: boolean;
    projectManagement: boolean;
    aiAdvisor: boolean;
    gscIntegration: boolean;
    powerWorkspace: boolean;
    visualDebug: boolean;
  };
  limits: {
    historyItems: number;
    bulkUrls: number;
    competitorPages: number;
    projects: number;
    aiRequestsPerDay: number;
  };
  billingStatus: 'none' | 'active' | 'past_due' | 'canceled' | 'development';
}

export interface SeoProject {
  id: string;
  name: string;
  domain: string;
  targetMarket: string;
  targetLanguage: string;
  urls: string[];
  keywords: string[];
  competitorUrls: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type MessageType =
  | 'ANALYZE_PAGE'
  | 'PAGE_DATA'
  | 'ANALYSIS_ERROR'
  | 'GET_TAB_INFO'
  | 'PING';

export interface ExtensionMessage {
  type: MessageType;
  payload?: unknown;
}
