import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  FileDiff,
  FlaskConical,
  GitCompare,
  Globe2,
  History,
  LayoutDashboard,
  Link2,
  AlertTriangle,
  Crosshair,
  ListChecks,
  ListTodo,
  Map as MapIcon,
  Network,
  Radar,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { SeoAnalysis, SeoIssue } from '@/types';
import type {
  AiReadinessReport,
  DeploymentQaResult,
  InternationalSeoReport,
  InternalLinkSuggestion,
  SeoSnapshotRecord,
  SeoTask,
  SimulationResult,
  SnapshotDiffResult,
  TopicCoverageMap,
} from '@/types/workflows';
import { getLastAnalysis } from '@/storage/history';
import { analyzeActiveTab } from '@/messaging/analyze';
import { reviewIssueOnPage, sendOverlayMessage } from '@/messaging/overlay';
import { useTheme } from '@/hooks/useTheme';
import { getEntitlements, hasFeature } from '@/premium/entitlements';
import { Logo } from '@/components/Logo';
import { ToastProvider, useToast } from '@/components/Toast';
import { QuickActions } from '@/components/QuickActions';
import { Badge } from '@/components/Badge';
import { ScoreRing } from '@/components/ScoreRing';
import { CategoryBars } from '@/components/CategoryBars';
import { SerpPreview } from '@/components/SerpPreview';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Select } from '@/components/Select';
import { IssueList } from '@/components/IssueList';
import { PremiumUnlock } from '@/components/PremiumUnlock';
import {
  analyzeAiReadiness,
  analyzeInternationalSeo,
  buildEvidenceRecords,
  buildPageIntelligence,
  buildSeoChecklist,
  buildTopicCoverage,
  checklistScore,
  createScenario,
  deleteSnapshot,
  detectOrphans,
  diffSnapshots,
  diffToCsv,
  dueReviews,
  getFreshnessChanges,
  listMonitors,
  listScenarios,
  listSnapshots,
  listTasks,
  type PageIntelligence,
  runDeploymentQa,
  runSimulation,
  saveMonitor,
  saveScenario,
  saveSnapshot,
  saveTask,
  suggestInternalLinks,
  taskFromIssue,
  tasksToCsv,
  updateTaskStatus,
  crawlSameOriginFromOpenTabs,
  type CrawlReport,
} from '@/workflows';
import { copyText, downloadText } from '@/utils/export';
import { cn } from '@/utils/cn';

type NavId =
  | 'overview'
  | 'issues'
  | 'debugger'
  | 'simulator'
  | 'diff'
  | 'deploy'
  | 'checklist'
  | 'i18n'
  | 'links'
  | 'orphans'
  | 'topics'
  | 'tasks'
  | 'crawl'
  | 'freshness'
  | 'evidence'
  | 'ai'
  | 'actions';

type IssueFilter = 'all' | 'errors' | 'warnings' | 'passed';

const NAV: Array<{ id: NavId; label: string; icon: React.ReactNode; group: string }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="size-4" />, group: 'Core' },
  { id: 'issues', label: 'Issues', icon: <AlertTriangle className="size-4" />, group: 'Core' },
  { id: 'checklist', label: 'SEO checklist', icon: <ListChecks className="size-4" />, group: 'Core' },
  { id: 'debugger', label: 'Visual debugger', icon: <Eye className="size-4" />, group: 'Core' },
  { id: 'simulator', label: 'Impact simulator', icon: <FlaskConical className="size-4" />, group: 'Optimize' },
  { id: 'diff', label: 'Snapshot diff', icon: <FileDiff className="size-4" />, group: 'Optimize' },
  { id: 'deploy', label: 'Deployment QA', icon: <GitCompare className="size-4" />, group: 'Optimize' },
  { id: 'i18n', label: 'International', icon: <Globe2 className="size-4" />, group: 'Advanced' },
  { id: 'crawl', label: 'Same-origin crawl', icon: <Network className="size-4" />, group: 'Advanced' },
  { id: 'links', label: 'Internal links', icon: <Link2 className="size-4" />, group: 'Advanced' },
  { id: 'orphans', label: 'Orphan pages', icon: <Radar className="size-4" />, group: 'Advanced' },
  { id: 'topics', label: 'Topic map', icon: <MapIcon className="size-4" />, group: 'Advanced' },
  { id: 'tasks', label: 'Fix workspace', icon: <ListTodo className="size-4" />, group: 'Ops' },
  { id: 'freshness', label: 'Freshness', icon: <History className="size-4" />, group: 'Ops' },
  { id: 'evidence', label: 'Evidence center', icon: <ShieldAlert className="size-4" />, group: 'Ops' },
  { id: 'ai', label: 'AI readiness', icon: <Bot className="size-4" />, group: 'Ops' },
  { id: 'actions', label: 'Quick actions', icon: <Sparkles className="size-4" />, group: 'Ops' },
];

function WorkspaceInner() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [nav, setNav] = useState<NavId>('overview');
  const [issueFilter, setIssueFilter] = useState<IssueFilter>('all');
  const [analysis, setAnalysis] = useState<SeoAnalysis | null>(null);
  const [intel, setIntel] = useState<PageIntelligence | null>(null);
  const [loading, setLoading] = useState(true);
  const [premiumReady, setPremiumReady] = useState(false);
  const [premiumOn, setPremiumOn] = useState(false);
  const [showUnlock, setShowUnlock] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<SeoSnapshotRecord[]>([]);
  const [tasks, setTasks] = useState<SeoTask[]>([]);
  const [overlayOn, setOverlayOn] = useState(false);
  const [layers, setLayers] = useState({
    images: true,
    headings: true,
    links: true,
    canonical: true,
    robots: true,
    structured: true,
  });

  const [simTitle, setSimTitle] = useState('');
  const [simDesc, setSimDesc] = useState('');
  const [simH1, setSimH1] = useState('');
  const [simCanonical, setSimCanonical] = useState('');
  const [simRobots, setSimRobots] = useState('');
  const [simKeyword, setSimKeyword] = useState('');
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [diffA, setDiffA] = useState('');
  const [diffB, setDiffB] = useState('');
  const [diffResult, setDiffResult] = useState<SnapshotDiffResult | null>(null);
  const [deployA, setDeployA] = useState('');
  const [deployB, setDeployB] = useState('');
  const [deployResult, setDeployResult] = useState<DeploymentQaResult | null>(null);
  const [topicInput, setTopicInput] = useState('');
  const [topicMap, setTopicMap] = useState<TopicCoverageMap | null>(null);
  const [i18n, setI18n] = useState<InternationalSeoReport | null>(null);
  const [linkSuggestions, setLinkSuggestions] = useState<InternalLinkSuggestion[]>([]);
  const [aiReport, setAiReport] = useState<AiReadinessReport | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<SeoIssue | null>(null);
  const [freshnessMsg, setFreshnessMsg] = useState('');
  const [crawlReport, setCrawlReport] = useState<CrawlReport | null>(null);
  const [crawling, setCrawling] = useState(false);

  const reloadSideData = async () => {
    const [snaps, t] = await Promise.all([listSnapshots(), listTasks()]);
    setSnapshots(snaps);
    setTasks(t);
  };

  const hydrate = (data: SeoAnalysis) => {
    setAnalysis(data);
    setIntel(buildPageIntelligence(data));
    setSimTitle(data.snapshot.meta.title || '');
    setSimDesc(data.snapshot.meta.description || '');
    setSimH1(data.snapshot.headings.find((h) => h.level === 1)?.text || '');
    setSimCanonical(data.snapshot.meta.canonical || '');
    setSimRobots(data.snapshot.meta.robots || '');
    setI18n(analyzeInternationalSeo(data.snapshot));
    setAiReport(analyzeAiReadiness(data.snapshot));
    setTopicInput(data.snapshot.headings.find((h) => h.level === 1)?.text || '');
  };

  const reaudit = async () => {
    setRefreshing(true);
    try {
      const a = await analyzeActiveTab();
      hydrate(a);
      await reloadSideData();
      toast.push('Page re-audited', 'success');
    } catch (e) {
      toast.push(e instanceof Error ? e.message : 'Re-audit failed', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const ents = await getEntitlements();
        const unlocked = hasFeature(ents, 'powerWorkspace');
        setPremiumOn(unlocked);
        setPremiumReady(true);
        if (!unlocked) {
          setLoading(false);
          return;
        }
        let data = await getLastAnalysis();
        if (!data) data = await analyzeActiveTab();
        hydrate(data);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load analysis');
      } finally {
        setLoading(false);
        await reloadSideData();
      }
    })();
  }, []);

  const evidence = useMemo(
    () => (analysis ? buildEvidenceRecords(analysis.issues) : []),
    [analysis],
  );
  const orphans = useMemo(() => detectOrphans(snapshots), [snapshots]);
  const checklist = useMemo(
    () => (analysis ? buildSeoChecklist(analysis) : []),
    [analysis],
  );
  const checkStats = useMemo(() => checklistScore(checklist), [checklist]);

  const groupedNav = useMemo(() => {
    const groups: Record<string, typeof NAV> = {};
    for (const item of NAV) {
      (groups[item.group] ||= []).push(item);
    }
    return groups;
  }, []);

  if (loading || !premiumReady) {
    return (
      <div className="options-shell flex min-h-screen items-center justify-center p-10">
        <div className="w-full max-w-5xl space-y-3">
          <div className="skeleton h-16 w-full" />
          <div className="grid grid-cols-[220px_1fr] gap-4">
            <div className="skeleton h-96" />
            <div className="skeleton h-96" />
          </div>
        </div>
      </div>
    );
  }

  if (!premiumOn) {
    return (
      <div className="options-shell flex min-h-screen items-center justify-center p-10">
        <div className="sp-card max-w-md p-8 text-center">
          <Logo size={40} className="mx-auto" />
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-lg font-bold">
            Unlock Workspace
          </h1>
          <p className="mt-2 text-sm text-[var(--sp-muted)]">
            Enter the OTP access code to unlock Workspace. The code is printed in the terminal on
            every rebuild.
          </p>
          <button
            type="button"
            className="cta-primary mt-5 cursor-pointer rounded-xl px-4 py-2.5 text-sm font-bold"
            onClick={() => setShowUnlock(true)}
          >
            Enter OTP to unlock
          </button>
        </div>
        {showUnlock && (
          <PremiumUnlock
            feature="Power Workspace"
            onClose={() => setShowUnlock(false)}
            onUnlocked={() => {
              setPremiumOn(true);
              setShowUnlock(false);
              setLoading(true);
              void (async () => {
                try {
                  let data = await getLastAnalysis();
                  if (!data) data = await analyzeActiveTab();
                  hydrate(data);
                  await reloadSideData();
                  toast.push('Pro tools unlocked', 'success');
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Failed to load analysis');
                } finally {
                  setLoading(false);
                }
              })();
            }}
          />
        )}
      </div>
    );
  }

  if (error || !analysis || !intel) {
    return (
      <div className="options-shell flex min-h-screen items-center justify-center p-10">
        <div className="sp-card max-w-lg p-8 text-center">
          <Logo size={40} className="mx-auto" />
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-lg font-bold">Workspace unavailable</h1>
          <p className="mt-2 text-sm text-[var(--sp-muted)]">{error || 'Run an audit from the popup first.'}</p>
          <button type="button" className="cta-primary mt-4 rounded-xl px-4 py-2 text-sm font-bold" onClick={() => void reaudit()}>
            Analyze active tab
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="options-shell min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[var(--sp-border)] bg-[var(--sp-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo size={34} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-[family-name:var(--font-display)] text-[15px] font-bold tracking-tight">
                  SitePulse Workspace
                </h1>
                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-800 dark:bg-brand-900 dark:text-brand-200">
                  {analysis.score.total}
                </span>
              </div>
              <div className="max-w-[480px] truncate text-[11px] text-[var(--sp-muted)]">{analysis.snapshot.url}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle theme={theme} onChange={(m) => void setTheme(m)} />
            <button
              type="button"
              className="cta-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold"
              onClick={() =>
                void saveSnapshot(analysis, { label: 'Manual save' }).then(() => {
                  toast.push('Snapshot saved', 'success');
                  return reloadSideData();
                })
              }
            >
              <Save className="size-3.5" /> Save snapshot
            </button>
            <button
              type="button"
              className="cta-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-60"
              disabled={refreshing}
              onClick={() => void reaudit()}
            >
              <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
              Re-audit page
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[230px_1fr]">
        <aside className="sp-card h-fit p-2 lg:sticky lg:top-[72px]">
          {Object.entries(groupedNav).map(([group, items]) => (
            <div key={group} className="mb-2">
              <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-[var(--sp-muted)] uppercase">
                {group}
              </div>
              <nav className="space-y-0.5">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setNav(item.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition',
                      nav === item.id
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-[var(--sp-muted)] hover:bg-[var(--sp-surface-2)] hover:text-[var(--sp-text)]',
                    )}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          ))}
        </aside>

        <main className="min-w-0 space-y-4 pb-12">
          {nav === 'overview' && (
            <div className="animate-rise space-y-4">
              <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                <section className="score-hero sp-card p-5">
                  <div className="flex flex-wrap items-center gap-5">
                    <ScoreRing score={analysis.score.total} label={analysis.score.label} size={120} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold tracking-wide text-[var(--sp-muted)] uppercase">
                        SEO health · {intel.pageType}
                      </div>
                      <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold">
                        {analysis.score.label}
                      </h2>
                      <p className="mt-1 text-xs text-[var(--sp-muted)]">
                        Confidence {Math.round(intel.pageTypeConfidence * 100)}% ·{' '}
                        {intel.pageTypeEvidence.join(' · ')}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                        <Pill
                          tone="danger"
                          onClick={() => {
                            setIssueFilter('errors');
                            setNav('issues');
                          }}
                        >
                          {analysis.score.errors} errors
                        </Pill>
                        <Pill
                          tone="warn"
                          onClick={() => {
                            setIssueFilter('warnings');
                            setNav('issues');
                          }}
                        >
                          {analysis.score.warnings} warnings
                        </Pill>
                        <Pill
                          tone="ok"
                          onClick={() => {
                            setIssueFilter('passed');
                            setNav('checklist');
                          }}
                        >
                          {analysis.score.passed} passed
                        </Pill>
                        <Pill
                          onClick={() => {
                            setIssueFilter('all');
                            setNav('issues');
                          }}
                        >
                          {intel.contentSignals.wordCount} words
                        </Pill>
                      </div>
                    </div>
                  </div>
                </section>
                <SerpPreview data={intel.serp} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Internal links" value={intel.contentSignals.internalLinks} />
                <StatCard label="External links" value={intel.contentSignals.externalLinks} />
                <StatCard label="Headings" value={intel.contentSignals.headingCount} />
                <StatCard label="Missing alts" value={intel.contentSignals.imagesMissingAlt} />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <section className="sp-card p-4">
                  <h3 className="mb-3 font-[family-name:var(--font-display)] text-sm font-bold">Category scores</h3>
                  <CategoryBars categories={analysis.score.categories} />
                </section>
                <section className="sp-card p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-[family-name:var(--font-display)] text-sm font-bold">Priority fix roadmap</h3>
                    <button
                      type="button"
                      className="text-[11px] font-bold text-[var(--sp-accent)]"
                      onClick={() => setNav('tasks')}
                    >
                      Open tasks →
                    </button>
                  </div>
                  <ul className="space-y-2">
                    {intel.priorityActions.slice(0, 6).map((a, i) => (
                      <li key={a.id}>
                        <button
                          type="button"
                          className="flex w-full gap-3 rounded-xl border border-[var(--sp-border)] p-2.5 text-left text-xs transition hover:border-[var(--sp-border-strong)] hover:bg-[var(--sp-surface-2)]"
                          onClick={() => {
                            setIssueFilter('all');
                            setNav('issues');
                            void reviewIssueOnPage({
                              kind: 'issue',
                              key: a.id,
                              label: a.title,
                              pageUrl: analysis.snapshot.url,
                            })
                              .then((res) => toast.push(res.note || 'Reviewing on page', 'success'))
                              .catch((e) => toast.push(e instanceof Error ? e.message : 'Review failed', 'error'));
                          }}
                        >
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-800 dark:bg-brand-900 dark:text-brand-200">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold">{a.title}</div>
                            <div className="mt-0.5 text-[var(--sp-muted)]">
                              {a.impact} impact · {a.effort} fix · {a.category}
                            </div>
                            <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--sp-accent)]">
                              <Crosshair className="size-3" /> Review on page
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                    {intel.priorityActions.length === 0 && (
                      <li className="text-xs text-[var(--sp-muted)]">No priority issues — strong baseline.</li>
                    )}
                  </ul>
                </section>
              </div>

              <section className="sp-card p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-[family-name:var(--font-display)] text-sm font-bold">Schema & rich signals</h3>
                  <span className="text-[11px] text-[var(--sp-muted)]">
                    {intel.schemaSummary.types.length || 'No'} type(s)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Flag ok={intel.schemaSummary.hasArticle} label="Article" />
                  <Flag ok={intel.schemaSummary.hasProduct} label="Product" />
                  <Flag ok={intel.schemaSummary.hasFaq} label="FAQ" />
                  <Flag ok={intel.schemaSummary.hasOrg} label="Organization" />
                  {intel.schemaSummary.parseErrors > 0 && (
                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-700">
                      {intel.schemaSummary.parseErrors} JSON-LD parse error(s)
                    </span>
                  )}
                </div>
                {intel.schemaSummary.types.length > 0 && (
                  <div className="mt-3 text-xs text-[var(--sp-muted)]">
                    Types: {intel.schemaSummary.types.join(', ')}
                  </div>
                )}
              </section>

              <div className="flex flex-wrap gap-2">
                <button type="button" className="cta-primary rounded-xl px-3 py-2 text-xs font-bold" onClick={() => setNav('checklist')}>
                  Open SEO checklist
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs font-bold"
                  onClick={() =>
                    void copyText(intel.shareSummary).then(() => toast.push('Audit summary copied', 'success'))
                  }
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ClipboardCopy className="size-3.5" /> Copy audit summary
                  </span>
                </button>
                <button type="button" className="rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs font-bold" onClick={() => setNav('debugger')}>
                  Launch visual debugger
                </button>
              </div>
            </div>
          )}

          {nav === 'issues' && (
            <Panel
              title="Issues"
              subtitle={
                issueFilter === 'errors'
                  ? 'Critical and high severity findings'
                  : issueFilter === 'warnings'
                    ? 'Medium and low severity findings'
                    : 'All detected SEO issues for this page'
              }
            >
              <div className="mb-3 flex flex-wrap gap-2">
                {(
                  [
                    ['all', 'All'],
                    ['errors', 'Errors'],
                    ['warnings', 'Warnings'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setIssueFilter(id)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
                      issueFilter === id
                        ? 'bg-brand-600 text-white'
                        : 'bg-[var(--sp-surface-2)] text-[var(--sp-muted)] hover:text-[var(--sp-text)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <IssueList
                issues={analysis.issues}
                pageUrl={analysis.snapshot.url}
                initialSeverity={issueFilter === 'all' ? 'all' : issueFilter}
                onCopyToast={(m, tone = 'success') => toast.push(m, tone)}
              />
            </Panel>
          )}

          {nav === 'checklist' && (
            <Panel
              title="SEO launch checklist"
              subtitle={`${checkStats.pass} pass · ${checkStats.warn} warn · ${checkStats.fail} fail · click a card to review on the live page`}
            >
              <div className="grid gap-2 sm:grid-cols-2">
                {checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="rounded-xl border border-[var(--sp-border)] p-3 text-left text-xs transition hover:border-[var(--sp-border-strong)] hover:bg-[var(--sp-surface-2)]"
                    onClick={() =>
                      void reviewIssueOnPage({
                        kind: 'checklist',
                        key: item.id,
                        label: item.label,
                        pageUrl: analysis.snapshot.url,
                      })
                        .then((res) => toast.push(res.note || 'Reviewing on page', res.found ? 'success' : 'default'))
                        .catch((e) => toast.push(e instanceof Error ? e.message : 'Review failed', 'error'))
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{item.label}</span>
                      <StatusDot status={item.status} />
                    </div>
                    <div className="mt-1 text-[10px] text-[var(--sp-muted)] uppercase">{item.group}</div>
                    <div className="mt-1 text-[var(--sp-muted)]">{item.detail}</div>
                    <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--sp-accent)]">
                      <Crosshair className="size-3" /> Review on page
                    </div>
                  </button>
                ))}
              </div>
            </Panel>
          )}

          {nav === 'debugger' && (
            <Panel title="Visual SEO Debugger" subtitle="Temporary overlays on the live page. Click once to turn on, click again to turn off.">
              <div className="mb-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`rounded-xl px-3 py-2 text-xs font-bold ${overlayOn ? 'cta-primary' : 'border border-[var(--sp-border)]'}`}
                  aria-pressed={overlayOn}
                  onClick={() =>
                    void sendOverlayMessage('OVERLAY_TOGGLE', { layers }, { pageUrl: analysis.snapshot.url })
                      .then((res) => {
                        const enabled = Boolean((res as { enabled?: boolean } | undefined)?.enabled);
                        setOverlayOn(enabled);
                        toast.push(enabled ? 'Overlays enabled' : 'Overlays removed', 'success');
                      })
                      .catch((e) => toast.push(e instanceof Error ? e.message : 'Failed', 'error'))
                  }
                >
                  {overlayOn ? 'Turn overlays off' : 'Turn overlays on'}
                </button>
                <span className="self-center rounded-full bg-[var(--sp-surface-2)] px-2.5 py-1 text-[11px] font-semibold">
                  {overlayOn ? 'Active on page' : 'Off'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(layers) as Array<keyof typeof layers>).map((key) => (
                  <label key={key} className="flex items-center gap-2 rounded-xl border border-[var(--sp-border)] px-3 py-2.5 text-xs capitalize">
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={(e) => {
                        const next = { ...layers, [key]: e.target.checked };
                        setLayers(next);
                        if (overlayOn) {
                          void sendOverlayMessage(
                            'OVERLAY_UPDATE',
                            { layers: next },
                            { pageUrl: analysis.snapshot.url, focusTab: false },
                          );
                        }
                      }}
                    />
                    {key}
                  </label>
                ))}
              </div>
            </Panel>
          )}

          {nav === 'simulator' && (
            <Panel title="SEO Change Impact Simulator" subtitle="Simulation only — recalculates local checks. Does not predict rankings.">
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Title" value={simTitle} onChange={setSimTitle} />
                <Field label="Meta description" value={simDesc} onChange={setSimDesc} />
                <Field label="H1" value={simH1} onChange={setSimH1} />
                <Field label="Canonical" value={simCanonical} onChange={setSimCanonical} />
                <Field label="Robots" value={simRobots} onChange={setSimRobots} />
                <Field label="Target keyword" value={simKeyword} onChange={setSimKeyword} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="cta-primary rounded-xl px-3 py-2 text-xs font-bold"
                  onClick={() =>
                    setSimResult(
                      runSimulation(analysis, {
                        title: simTitle,
                        description: simDesc,
                        h1: simH1,
                        canonical: simCanonical,
                        robots: simRobots,
                        targetKeyword: simKeyword,
                      }),
                    )
                  }
                >
                  Run simulation
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs font-bold"
                  onClick={() => {
                    if (!simResult) return;
                    void saveScenario(
                      createScenario({
                        name: `Sim ${new Date().toLocaleString()}`,
                        url: analysis.snapshot.url,
                        input: {
                          title: simTitle,
                          description: simDesc,
                          h1: simH1,
                          canonical: simCanonical,
                          robots: simRobots,
                          targetKeyword: simKeyword,
                        },
                        resultSummary: `${simResult.original.score.total} → ${simResult.simulated.score.total}`,
                      }),
                    ).then(() => toast.push('Scenario saved', 'success'));
                  }}
                >
                  Save scenario
                </button>
              </div>
              {simResult && (
                <div className="mt-4 space-y-3">
                  <div className="rounded-2xl bg-[var(--sp-surface-2)] p-4 text-sm">
                    <div className="font-bold">
                      Score {simResult.original.score.total} → {simResult.simulated.score.total}{' '}
                      <span className="text-[var(--sp-muted)]">
                        ({simResult.scoreDelta >= 0 ? '+' : ''}
                        {simResult.scoreDelta})
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--sp-muted)]">{simResult.disclaimer}</p>
                  </div>
                  {simResult.warnings.map((w) => (
                    <div key={w} className="rounded-xl border border-amber-300/50 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      {w}
                    </div>
                  ))}
                  <ul className="space-y-1 text-xs text-[var(--sp-muted)]">
                    {simResult.checksChanged.map((c) => (
                      <li key={c.title}>
                        {c.title}: {c.before ? 'present' : 'absent'} → {c.after ? 'present' : 'absent'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          )}

          {nav === 'diff' && (
            <Panel title="SEO Snapshot Diff" subtitle="Compare compact audits. Auto-snapshots are saved on each analysis.">
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectSnap label="Before" value={diffA} onChange={setDiffA} snapshots={snapshots} />
                <SelectSnap label="After" value={diffB} onChange={setDiffB} snapshots={snapshots} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="cta-primary rounded-xl px-3 py-2 text-xs font-bold"
                  onClick={() => {
                    const a = snapshots.find((s) => s.id === diffA);
                    const b = snapshots.find((s) => s.id === diffB);
                    if (!a || !b) return toast.push('Select two snapshots', 'error');
                    setDiffResult(diffSnapshots(a, b));
                  }}
                >
                  Compare snapshots
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs font-bold"
                  onClick={() => {
                    if (!diffResult) return;
                    downloadText('snapshot-diff.csv', diffToCsv(diffResult), 'text/csv');
                    toast.push('Diff exported', 'success');
                  }}
                >
                  Export comparison CSV
                </button>
              </div>
              <SnapshotList snapshots={snapshots} onDelete={(id) => void deleteSnapshot(id).then(reloadSideData)} />
              {diffResult && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {diffResult.summary.map((s) => (
                      <Pill key={s}>{s}</Pill>
                    ))}
                  </div>
                  <DiffTable changes={diffResult.changes.filter((c) => c.kind !== 'unchanged')} />
                </div>
              )}
            </Panel>
          )}

          {nav === 'deploy' && (
            <Panel title="SEO Deployment QA" subtitle="Compare staging vs production audits captured in-browser.">
              <div className="grid gap-3 sm:grid-cols-2">
                <SelectSnap label="Staging snapshot" value={deployA} onChange={setDeployA} snapshots={snapshots} />
                <SelectSnap label="Production snapshot" value={deployB} onChange={setDeployB} snapshots={snapshots} />
              </div>
              <button
                type="button"
                className="cta-primary mt-3 rounded-xl px-3 py-2 text-xs font-bold"
                onClick={() => {
                  const a = snapshots.find((s) => s.id === deployA);
                  const b = snapshots.find((s) => s.id === deployB);
                  if (!a || !b) return toast.push('Select both snapshots', 'error');
                  setDeployResult(runDeploymentQa(a.analysis, b.analysis));
                }}
              >
                Run deployment QA
              </button>
              {deployResult && (
                <div className="mt-4 space-y-3">
                  {deployResult.highRisk.map((r) => (
                    <div key={r.title} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                      <Badge severity={r.severity}>{r.severity}</Badge> <strong>{r.title}</strong>
                      <div className="mt-1 text-[var(--sp-muted)]">{r.evidence}</div>
                    </div>
                  ))}
                  <ul className="list-disc pl-5 text-xs text-[var(--sp-muted)]">
                    {deployResult.checklist.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          )}

          {nav === 'i18n' && i18n && (
            <Panel title="International SEO" subtitle={i18n.mappingNote}>
              <div className="mb-3 text-sm">
                HTML lang: <strong>{i18n.htmlLang || '—'}</strong> · entries: <strong>{i18n.entries.length}</strong>
              </div>
              <div className="overflow-auto rounded-2xl border border-[var(--sp-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--sp-surface-2)]">
                    <tr>
                      <th className="px-3 py-2">Lang</th>
                      <th className="px-3 py-2">URL</th>
                      <th className="px-3 py-2">Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {i18n.entries.map((e) => (
                      <tr key={`${e.lang}-${e.href}`} className="border-t border-[var(--sp-border)]">
                        <td className="px-3 py-2 font-semibold">{e.lang}</td>
                        <td className="max-w-[360px] truncate px-3 py-2">{e.href}</td>
                        <td className="px-3 py-2">{e.codeValid ? 'Valid' : 'Invalid'}</td>
                      </tr>
                    ))}
                    {i18n.entries.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-[var(--sp-muted)]">No hreflang on this page.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <ul className="mt-3 space-y-2">
                {i18n.issues.map((issue) => (
                  <li key={issue.id} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                    <Badge severity={issue.severity}>{issue.severity}</Badge> <strong>{issue.title}</strong>
                    <div className="mt-1 text-[var(--sp-muted)]">{issue.evidence}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {nav === 'crawl' && (
            <Panel
              title="Same-origin crawl"
              subtitle="Analyzes open same-origin tabs in Chrome (optional Tabs permission). Not a remote sitewide crawl."
            >
              <button
                type="button"
                disabled={crawling}
                className="cta-primary rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50"
                onClick={() => {
                  setCrawling(true);
                  void crawlSameOriginFromOpenTabs({ maxPages: 25 })
                    .then((report) => {
                      setCrawlReport(report);
                      toast.push(`Crawled ${report.pages.length} open tab(s)`, 'success');
                    })
                    .catch((e) =>
                      toast.push(e instanceof Error ? e.message : 'Crawl failed', 'error'),
                    )
                    .finally(() => setCrawling(false));
                }}
              >
                {crawling ? 'Crawling open tabs…' : 'Crawl open same-origin tabs'}
              </button>
              {crawlReport && (
                <div className="mt-4 space-y-3 text-xs">
                  <p className="text-[var(--sp-muted)]">{crawlReport.note}</p>
                  <div>
                    Origin: <strong>{crawlReport.origin || '—'}</strong> · Pages:{' '}
                    <strong>{crawlReport.pages.length}</strong> · Orphans:{' '}
                    <strong>{crawlReport.orphans.length}</strong> · Edges:{' '}
                    <strong>{crawlReport.linkGraph.length}</strong>
                  </div>
                  <ul className="space-y-2">
                    {crawlReport.pages.map((p) => (
                      <li key={p.url} className="rounded-xl border border-[var(--sp-border)] p-3">
                        <div className="font-semibold break-all">{p.title || p.url}</div>
                        <div className="text-[var(--sp-muted)] break-all">{p.url}</div>
                        {p.ok ? (
                          <div className="mt-1">
                            Score {p.score} · in {p.inboundFrom.length} · out {p.outboundInternal.length}
                          </div>
                        ) : (
                          <div className="mt-1 text-red-600">{p.error}</div>
                        )}
                      </li>
                    ))}
                  </ul>
                  {crawlReport.orphans.length > 0 && (
                    <div>
                      <div className="mb-1 font-semibold">No inbound links from crawled set</div>
                      <ul className="list-disc pl-4 text-[var(--sp-muted)]">
                        {crawlReport.orphans.map((u) => (
                          <li key={u} className="break-all">
                            {u}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </Panel>
          )}

          {nav === 'links' && (
            <Panel title="Internal link opportunities" subtitle="Suggestions from saved snapshots — not confirmed ranking improvements.">
              <button
                type="button"
                className="cta-primary rounded-xl px-3 py-2 text-xs font-bold"
                onClick={() => {
                  setLinkSuggestions(suggestInternalLinks(snapshots));
                  toast.push('Suggestions generated', 'success');
                }}
              >
                Generate suggestions
              </button>
              <ul className="mt-3 space-y-2">
                {linkSuggestions.map((s) => (
                  <li key={s.id} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                    <div className="font-semibold break-all">
                      {s.sourceUrl} → {s.destinationUrl}
                    </div>
                    <div className="mt-1 text-[var(--sp-muted)]">
                      Anchor “{s.suggestedAnchor}” · {s.alreadyLinked ? 'Already linked' : 'Not linked yet'}
                    </div>
                    <div className="mt-1">{s.evidence}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {nav === 'orphans' && (
            <Panel title="Orphan page candidates" subtitle={orphans.coverageNote}>
              <div className="mb-3 text-sm">
                <strong>{orphans.candidates.length}</strong> candidates in {snapshots.length} saved pages
              </div>
              <ul className="space-y-2">
                {orphans.candidates.map((c) => (
                  <li key={c.url} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                    <div className="font-semibold">{c.title || c.url}</div>
                    <div className="text-[var(--sp-muted)] break-all">{c.url}</div>
                  </li>
                ))}
                {orphans.candidates.length === 0 && (
                  <li className="text-xs text-[var(--sp-muted)]">No orphan candidates in current dataset.</li>
                )}
              </ul>
            </Panel>
          )}

          {nav === 'topics' && (
            <Panel title="Topic coverage map" subtitle="Local topical analysis — estimated, not ranking requirements.">
              <div className="flex gap-2">
                <input
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  className="flex-1 rounded-xl border border-[var(--sp-border)] px-3 py-2 text-sm"
                  placeholder="Target topic"
                />
                <button
                  type="button"
                  className="cta-primary rounded-xl px-3 py-2 text-xs font-bold"
                  onClick={() => setTopicMap(buildTopicCoverage(analysis.snapshot, topicInput))}
                >
                  Map topics
                </button>
              </div>
              {topicMap && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <InfoCard title="Main topic" body={topicMap.mainTopic} />
                  <InfoCard title="Supporting topics" body={topicMap.supportingTopics.join(', ') || '—'} />
                  <InfoCard title="Entities" body={topicMap.entities.join(', ') || '—'} />
                  <InfoCard title="Suggested sections" body={topicMap.suggestedSections.join(', ') || 'None'} />
                  <InfoCard title="Related questions" body={topicMap.relatedQuestions.join(' · ')} />
                  <p className="sm:col-span-2 text-[11px] text-[var(--sp-muted)]">{topicMap.methodology}</p>
                </div>
              )}
            </Panel>
          )}

          {nav === 'tasks' && (
            <Panel title="SEO Fix Workspace" subtitle="Convert findings into trackable work.">
              <div className="mb-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs font-bold"
                  onClick={() => {
                    const critical = analysis.issues.filter((i) => i.severity === 'critical' || i.severity === 'high');
                    void Promise.all(
                      critical.slice(0, 10).map((issue) => saveTask(taskFromIssue(issue, { url: analysis.snapshot.url }))),
                    ).then(() => reloadSideData().then(() => toast.push('Tasks created', 'success')));
                  }}
                >
                  Create from top issues
                </button>
                <button
                  type="button"
                  className="rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs font-bold"
                  onClick={() => {
                    downloadText('seo-tasks.csv', tasksToCsv(tasks), 'text/csv');
                    toast.push('Exported', 'success');
                  }}
                >
                  Export CSV
                </button>
              </div>
              <ul className="space-y-2">
                {tasks.map((task) => (
                  <li key={task.id} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{task.title}</strong>
                      <Select
                        size="sm"
                        className="min-w-[150px]"
                        value={task.status}
                        aria-label="Task status"
                        onChange={(status) =>
                          void updateTaskStatus(task.id, status as SeoTask['status']).then(reloadSideData)
                        }
                        options={[
                          { value: 'open', label: 'Open' },
                          { value: 'in_progress', label: 'In progress' },
                          { value: 'ready_for_verification', label: 'Ready for verification' },
                          { value: 'verified', label: 'Verified' },
                          { value: 'ignored', label: 'Ignored' },
                        ]}
                      />
                    </div>
                    <div className="mt-1 text-[var(--sp-muted)]">
                      {task.priority} · {task.url || '—'}
                    </div>
                  </li>
                ))}
                {tasks.length === 0 && <li className="text-xs text-[var(--sp-muted)]">No tasks yet.</li>}
              </ul>
            </Panel>
          )}

          {nav === 'freshness' && (
            <Panel title="Content freshness" subtitle="Checkpoint history and review reminders.">
              <button
                type="button"
                className="cta-primary rounded-xl px-3 py-2 text-xs font-bold"
                onClick={() =>
                  void (async () => {
                    const snap = await saveSnapshot(analysis, { label: 'Freshness checkpoint' });
                    await saveMonitor({
                      id: `mon_${Date.now()}`,
                      url: analysis.snapshot.url,
                      title: analysis.snapshot.meta.title || undefined,
                      lastSnapshotId: snap.id,
                      reviewBy: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
                      createdAt: new Date().toISOString(),
                    });
                    const changes = await getFreshnessChanges(analysis.snapshot.url);
                    setFreshnessMsg(changes.available ? changes.diff.summary.join(' · ') : changes.message);
                    await reloadSideData();
                    toast.push('Checkpoint saved', 'success');
                  })()
                }
              >
                Save freshness checkpoint
              </button>
              {freshnessMsg && <p className="mt-3 text-xs text-[var(--sp-muted)]">{freshnessMsg}</p>}
              <FreshnessDue />
            </Panel>
          )}

          {nav === 'evidence' && (
            <Panel title="Evidence center" subtitle="Detection method, confidence, and limitations for each finding.">
              <ul className="space-y-2">
                {evidence.map((e) => (
                  <li key={e.issueId} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                    <button
                      type="button"
                      className="text-left font-semibold"
                      onClick={() => setSelectedIssue(analysis.issues.find((i) => i.id === e.issueId) || null)}
                    >
                      {e.title}
                    </button>
                    <div className="mt-1 text-[var(--sp-muted)]">
                      {e.source.replace(/_/g, ' ')} · {e.confidence} confidence
                    </div>
                    <div className="mt-1">{e.evidence}</div>
                    <div className="mt-1 text-[var(--sp-muted)]">{e.detectionMethod}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {nav === 'ai' && aiReport && (
            <Panel title="AI search readiness" subtitle={aiReport.disclaimer}>
              <div className="mb-3 flex items-center gap-3">
                <div className="font-[family-name:var(--font-display)] text-2xl font-bold">{aiReport.score}</div>
                <div className="text-sm font-semibold">{aiReport.label}</div>
              </div>
              <ul className="space-y-2">
                {aiReport.signals.map((s) => (
                  <li key={s.name} className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong>{s.name}</strong>
                      <Badge>{s.status}</Badge>
                    </div>
                    <div className="mt-1 text-[var(--sp-muted)]">{s.evidence}</div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {nav === 'actions' && (
            <Panel title="Quick actions" subtitle="Copy, export, and task helpers for the current audit.">
              <QuickActions
                analysis={analysis}
                issue={selectedIssue || analysis.issues[0]}
                onToast={(m) => toast.push(m, 'success')}
              />
              <Select
                className="mt-4 w-full"
                aria-label="Issue for quick actions"
                value={(selectedIssue || analysis.issues[0])?.id || ''}
                onChange={(id) => setSelectedIssue(analysis.issues.find((i) => i.id === id) || null)}
                options={analysis.issues.map((i) => ({ value: i.id, label: i.title }))}
              />
              <ScenariosNote />
            </Panel>
          )}
        </main>
      </div>
    </div>
  );
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="animate-rise sp-card p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-2">
        <Workflow className="mt-0.5 size-4 text-[var(--sp-accent)]" />
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-base font-bold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-[var(--sp-muted)]">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block font-semibold text-[var(--sp-muted)]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface)] px-3 py-2 text-sm"
      />
    </label>
  );
}

function SelectSnap({
  label,
  value,
  onChange,
  snapshots,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  snapshots: SeoSnapshotRecord[];
}) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block font-semibold text-[var(--sp-muted)]">{label}</span>
      <Select
        value={value}
        onChange={onChange}
        aria-label={label}
        placeholder="Select snapshot…"
        options={[
          { value: '', label: 'Select snapshot…' },
          ...snapshots.map((s) => ({
            value: s.id,
            label: `${new Date(s.createdAt).toLocaleString()} · ${s.score} · ${s.domain}`,
          })),
        ]}
      />
    </label>
  );
}

function SnapshotList({
  snapshots,
  onDelete,
}: {
  snapshots: SeoSnapshotRecord[];
  onDelete: (id: string) => void;
}) {
  return (
    <div className="mt-4">
      <div className="mb-2 text-xs font-bold">Saved snapshots ({snapshots.length})</div>
      <ul className="max-h-48 space-y-1.5 overflow-auto">
        {snapshots.map((s) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--sp-border)] px-3 py-2 text-xs"
          >
            <span className="truncate">
              <strong>{s.score}</strong> · {s.domain} · {new Date(s.createdAt).toLocaleString()}
            </span>
            <button type="button" className="font-semibold text-red-600" onClick={() => onDelete(s.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DiffTable({ changes }: { changes: SnapshotDiffResult['changes'] }) {
  if (!changes.length) return <p className="text-xs text-[var(--sp-muted)]">No field changes.</p>;
  return (
    <div className="overflow-auto rounded-2xl border border-[var(--sp-border)]">
      <table className="w-full text-left text-xs">
        <thead className="bg-[var(--sp-surface-2)]">
          <tr>
            <th className="px-3 py-2">Field</th>
            <th className="px-3 py-2">Kind</th>
            <th className="px-3 py-2">Before</th>
            <th className="px-3 py-2">After</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((c) => (
            <tr key={`${c.field}-${c.kind}`} className="border-t border-[var(--sp-border)] align-top">
              <td className="px-3 py-2 font-semibold">{c.field}</td>
              <td className="px-3 py-2">{c.kind}</td>
              <td className="max-w-[200px] truncate px-3 py-2 text-[var(--sp-muted)]">{c.before || '—'}</td>
              <td className="max-w-[200px] truncate px-3 py-2 text-[var(--sp-muted)]">{c.after || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InfoCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-[var(--sp-border)] p-3 text-xs">
      <div className="mb-1 font-bold">{title}</div>
      <div className="text-[var(--sp-muted)]">{body}</div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="sp-card px-3 py-3">
      <div className="font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">{value}</div>
      <div className="text-[11px] text-[var(--sp-muted)]">{label}</div>
    </div>
  );
}

function Pill({
  children,
  tone,
  onClick,
}: {
  children: React.ReactNode;
  tone?: 'danger' | 'warn' | 'ok';
  onClick?: () => void;
}) {
  const className = cn(
    'rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
    onClick && 'cursor-pointer hover:opacity-90 hover:ring-2 hover:ring-[var(--sp-accent-glow)]',
    tone === 'danger' && 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
    tone === 'warn' && 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
    tone === 'ok' && 'bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-200',
    !tone && 'bg-[var(--sp-surface-2)] text-[var(--sp-muted)]',
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {children}
      </button>
    );
  }

  return <span className={className}>{children}</span>;
}

function Flag({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold',
        ok ? 'bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-200' : 'bg-[var(--sp-surface-2)] text-[var(--sp-muted)]',
      )}
    >
      {ok ? <CheckCircle2 className="size-3" /> : null}
      {label}
    </span>
  );
}

function StatusDot({ status }: { status: 'pass' | 'fail' | 'warn' | 'info' }) {
  const map = {
    pass: 'bg-brand-600 text-white',
    fail: 'bg-red-600 text-white',
    warn: 'bg-amber-500 text-white',
    info: 'bg-slate-400 text-white',
  };
  return <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', map[status])}>{status}</span>;
}

function FreshnessDue() {
  const [due, setDue] = useState<string[]>([]);
  useEffect(() => {
    void listMonitors().then((m) => setDue(dueReviews(m).map((d) => d.url)));
  }, []);
  if (!due.length) return <p className="mt-3 text-xs text-[var(--sp-muted)]">No review reminders due.</p>;
  return (
    <ul className="mt-3 list-disc pl-5 text-xs text-amber-700 dark:text-amber-300">
      {due.map((u) => (
        <li key={u}>Review due: {u}</li>
      ))}
    </ul>
  );
}

function ScenariosNote() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    void listScenarios().then((s) => setCount(s.length));
  }, []);
  return <p className="mt-4 text-[11px] text-[var(--sp-muted)]">Saved simulation scenarios: {count}</p>;
}

export default function App() {
  return (
    <ToastProvider>
      <WorkspaceInner />
    </ToastProvider>
  );
}
