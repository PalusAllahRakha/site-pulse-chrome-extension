import type { HealthLabel, SeoAnalysis, SeoIssue, Severity } from './seo';

export type OverlayLayer =
  | 'images'
  | 'headings'
  | 'links'
  | 'canonical'
  | 'robots'
  | 'structured'
  | 'all';

export interface OverlayMarker {
  id: string;
  layer: OverlayLayer;
  label: string;
  severity: Severity | 'info';
  selectorHint: string;
  index: number;
}

export interface SeoSnapshotRecord {
  id: string;
  url: string;
  domain: string;
  label?: string;
  createdAt: string;
  score: number;
  healthLabel: HealthLabel;
  /** Compact audit payload — avoids storing full body HTML */
  analysis: SeoAnalysis;
  projectId?: string;
}

export interface DiffChange {
  field: string;
  kind: 'added' | 'removed' | 'modified' | 'unchanged';
  before?: string;
  after?: string;
}

export interface SnapshotDiffResult {
  beforeId: string;
  afterId: string;
  scoreDelta: number;
  changes: DiffChange[];
  issuesIntroduced: SeoIssue[];
  issuesResolved: SeoIssue[];
  summary: string[];
}

export interface SimulationInput {
  title?: string;
  description?: string;
  h1?: string;
  canonical?: string;
  robots?: string;
  targetKeyword?: string;
  url?: string;
}

export interface SimulationResult {
  label: 'simulation';
  disclaimer: string;
  original: SeoAnalysis;
  simulated: SeoAnalysis;
  scoreDelta: number;
  checksChanged: Array<{ title: string; before: boolean; after: boolean }>;
  warnings: string[];
  preview: {
    title: string;
    description: string;
    h1: string;
  };
}

export interface DeploymentQaResult {
  stagingUrl: string;
  productionUrl: string;
  changes: DiffChange[];
  highRisk: Array<{ title: string; evidence: string; severity: Severity }>;
  checklist: string[];
  notes: string[];
}

export interface HreflangIssue {
  id: string;
  title: string;
  severity: Severity;
  evidence: string;
  recommendation: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface InternationalSeoReport {
  htmlLang: string | null;
  entries: Array<{ lang: string; href: string; codeValid: boolean }>;
  issues: HreflangIssue[];
  checklist: string[];
  mappingNote: string;
}

export interface InternalLinkSuggestion {
  id: string;
  sourceUrl: string;
  destinationUrl: string;
  suggestedAnchor: string;
  reason: string;
  evidence: string;
  alreadyLinked: boolean;
  status: 'suggested' | 'accepted' | 'rejected' | 'saved';
}

export interface OrphanCandidate {
  url: string;
  title?: string;
  incomingLinks: number;
  note: string;
}

export interface TopicCoverageMap {
  targetTopic: string;
  mainTopic: string;
  supportingTopics: string[];
  entities: string[];
  relatedQuestions: string[];
  suggestedSections: string[];
  coveredHeadings: string[];
  missingHints: string[];
  methodology: string;
}

export type TaskStatus = 'open' | 'in_progress' | 'ready_for_verification' | 'verified' | 'ignored';

export interface SeoTask {
  id: string;
  title: string;
  description: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: TaskStatus;
  url?: string;
  projectId?: string;
  issueId?: string;
  assignee?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  evidence?: string;
}

export type EvidenceSource =
  | 'browser_dom'
  | 'http_response'
  | 'robots_file'
  | 'sitemap'
  | 'google_search_console'
  | 'third_party'
  | 'ai_suggestion';

export interface EvidenceRecord {
  issueId: string;
  title: string;
  evidence: string;
  detectionMethod: string;
  element?: string;
  source: EvidenceSource;
  confidence: 'high' | 'medium' | 'low';
  impact?: string;
  recommendedFix: string;
  limitations: string[];
}

export interface AiReadinessReport {
  score: number;
  label: string;
  signals: Array<{ name: string; status: 'pass' | 'warn' | 'fail' | 'unknown'; evidence: string }>;
  recommendations: string[];
  disclaimer: string;
}

export interface FreshnessMonitorItem {
  id: string;
  url: string;
  title?: string;
  lastSnapshotId?: string;
  reviewBy?: string;
  createdAt: string;
  notes?: string;
}

export interface SavedScenario {
  id: string;
  name: string;
  projectId?: string;
  url: string;
  input: SimulationInput;
  createdAt: string;
  resultSummary: string;
}
