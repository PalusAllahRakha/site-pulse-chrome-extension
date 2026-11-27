import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  Eye,
  FileSearch,
  Globe2,
  ImageIcon,
  Info,
  KeyRound,
  LayoutList,
  Link2,
  Lock,
  RefreshCw,
  Settings,
  Sparkles,
  Workflow,
  XCircle,
} from 'lucide-react';
import { sendOverlayMessage } from '@/messaging/overlay';
import { saveSnapshot } from '@/workflows/snapshots';
import type { Entitlements, HealthLabel, SeoAnalysis } from '@/types';
import { analyzeActiveTab, AnalysisError } from '@/messaging/analyze';
import { getSettings, saveSettings } from '@/storage/settings';
import { lockPremium } from '@/premium/accessCode';
import { getEntitlements, hasFeature } from '@/premium/entitlements';
import { useTheme } from '@/hooks/useTheme';
import { Logo } from '@/components/Logo';
import { ScoreRing } from '@/components/ScoreRing';
import { CategoryBars } from '@/components/CategoryBars';
import { IssueList } from '@/components/IssueList';
import { HeadingTree } from '@/components/HeadingTree';
import { ImageTable } from '@/components/ImageTable';
import { LinkTable } from '@/components/LinkTable';
import { KeywordPanel } from '@/components/KeywordPanel';
import { IndexabilityPanel } from '@/components/IndexabilityPanel';
import { ExportMenu } from '@/components/ExportMenu';
import { Onboarding } from '@/components/Onboarding';
import { ToastProvider, useToast } from '@/components/Toast';
import { Tooltip } from '@/components/Tooltip';
import { ThemeToggle } from '@/components/ThemeToggle';
import { PremiumUnlock } from '@/components/PremiumUnlock';
import { getDomain, shortenUrl } from '@/utils/url';
import { cn } from '@/utils/cn';

type TabId =
  | 'overview'
  | 'issues'
  | 'content'
  | 'images'
  | 'links'
  | 'indexability'
  | 'keywords'
  | 'technical'
  | 'export';

type SummaryFilter = 'all' | 'errors' | 'warnings' | 'passed';

const TABS: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Sparkles className="size-3" /> },
  { id: 'issues', label: 'Issues', icon: <AlertTriangle className="size-3" /> },
  { id: 'content', label: 'Content', icon: <LayoutList className="size-3" /> },
  { id: 'images', label: 'Images', icon: <ImageIcon className="size-3" /> },
  { id: 'links', label: 'Links', icon: <Link2 className="size-3" /> },
  { id: 'indexability', label: 'Index', icon: <FileSearch className="size-3" /> },
  { id: 'keywords', label: 'Keywords', icon: <KeyRound className="size-3" /> },
  { id: 'technical', label: 'Tech', icon: <Code2 className="size-3" /> },
  { id: 'export', label: 'Export', icon: <Download className="size-3" /> },
];

function statusTone(label: HealthLabel) {
  if (label === 'Excellent' || label === 'Good') {
    return 'bg-[var(--sp-success-soft)] text-[var(--sp-success)]';
  }
  if (label === 'Needs improvement') return 'bg-[var(--sp-warning-soft)] text-[var(--sp-warning)]';
  return 'bg-[var(--sp-danger-soft)] text-[var(--sp-danger)]';
}

function shellClass() {
  return document.body.classList.contains('sidepanel') ? 'sidepanel-shell' : 'popup-shell';
}

function PopupInner() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<SeoAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('overview');
  const [summaryFilter, setSummaryFilter] = useState<SummaryFilter>('all');
  const [onboarding, setOnboarding] = useState(false);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [debugOn, setDebugOn] = useState(false);
  const [unlockFor, setUnlockFor] = useState<'report' | 'workspace' | 'debug' | 'section' | null>(
    null,
  );
  const shell = shellClass();
  const premiumOn = entitlements ? hasFeature(entitlements, 'powerWorkspace') : false;

  const requirePremium = (intent: 'report' | 'workspace' | 'debug' | 'section') => {
    if (premiumOn) return false;
    setUnlockFor(intent);
    return true;
  };

  const runAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzeActiveTab();
      setAnalysis(result);
      setTab('overview');
    } catch (e) {
      const message =
        e instanceof AnalysisError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'Analysis failed.';
      setError(message);
      setAnalysis(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const reloadEntitlements = useCallback(async () => {
    const ents = await getEntitlements();
    setEntitlements(ents);
    return ents;
  }, []);

  useEffect(() => {
    void (async () => {
      const [settings, ents] = await Promise.all([getSettings(), getEntitlements()]);
      setEntitlements(ents);
      if (!settings.onboardingComplete) {
        setOnboarding(true);
        setLoading(false);
        return;
      }
      if (settings.autoAnalyze) await runAnalysis();
      else setLoading(false);
    })();
  }, [runAnalysis]);

  const openReport = () => {
    if (requirePremium('report')) return;
    chrome.runtime.sendMessage({ type: 'OPEN_REPORT', query: '?from=popup' });
  };

  const runDebugToggle = (pageUrl?: string) =>
    sendOverlayMessage('OVERLAY_TOGGLE', undefined, {
      pageUrl,
      focusTab: false,
    }).then((res) => {
      const enabled = Boolean((res as { enabled?: boolean } | undefined)?.enabled);
      setDebugOn(enabled);
      toast.push(enabled ? 'Visual debugger on' : 'Visual debugger off', 'success');
      return enabled;
    });

  const openWorkspace = () => {
    if (requirePremium('workspace')) return;
    chrome.runtime.sendMessage({ type: 'OPEN_WORKSPACE', query: '?from=popup' });
  };

  const toggleDebug = () => {
    if (requirePremium('debug')) return;
    void runDebugToggle(analysis?.snapshot.url).catch((e) =>
      toast.push(e instanceof Error ? e.message : 'Overlay failed', 'error'),
    );
  };

  const openOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  if (onboarding) {
    return (
      <div className={shell}>
        <Onboarding
          onDone={async () => {
            await saveSettings({ onboardingComplete: true });
            setOnboarding(false);
            await runAnalysis();
          }}
        />
      </div>
    );
  }

  return (
    <div className={shell}>
      <header className="relative z-30 border-b border-[var(--sp-border)] px-3.5 pt-3 pb-2.5">
        <div className="flex items-center gap-2.5">
          <Logo size={28} />
          <div className="min-w-0 flex-1">
            <h1 className="font-[family-name:var(--font-display)] text-[13px] font-bold tracking-tight text-[var(--sp-text)]">
              SitePulse
            </h1>
            <div className="mt-0.5 flex items-center gap-1 text-[10px] text-[var(--sp-muted)]">
              <Globe2 className="size-2.5 shrink-0 text-[var(--sp-faint)]" />
              <span className="truncate" title={analysis?.snapshot.url}>
                {analysis ? getDomain(analysis.snapshot.url) : 'SEO Detector'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <Tooltip content="Refresh analysis" align="end">
              <IconBtn onClick={() => void runAnalysis()} label="Refresh" disabled={loading}>
                <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              </IconBtn>
            </Tooltip>
            <Tooltip content="Theme" align="end">
              <span className="inline-flex">
                <ThemeToggle theme={theme} onChange={(m) => void setTheme(m)} compact />
              </span>
            </Tooltip>
            <Tooltip content="Settings" align="end">
              <button type="button" aria-label="Settings" onClick={openOptions} className="icon-btn">
                <Settings className="size-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {loading && (
        <div className="sp-scroll space-y-3 px-3.5 pb-3.5">
          <div className="skeleton h-36 w-full" />
          <div className="grid grid-cols-4 gap-2">
            <div className="skeleton h-14" />
            <div className="skeleton h-14" />
            <div className="skeleton h-14" />
            <div className="skeleton h-14" />
          </div>
          <div className="skeleton h-44 w-full" />
        </div>
      )}

      {!loading && error && (
        <div className="animate-rise flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-300">
            <AlertTriangle className="size-6" />
          </div>
          <h2 className="font-[family-name:var(--font-display)] text-sm font-bold">Unable to analyze</h2>
          <p className="max-w-[280px] text-xs leading-relaxed text-[var(--sp-muted)]">{error}</p>
          <button
            type="button"
            onClick={() => void runAnalysis()}
            className="cta-primary rounded-xl px-4 py-2 text-xs font-bold"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && analysis && (
        <>
          <div className="nav-fade border-b border-[var(--sp-border)]">
            <nav className="flex gap-0.5 overflow-x-auto px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className="tab-pill"
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="sp-scroll flex-1 px-3.5 py-3">
            {tab === 'overview' && (
              <div className="animate-rise space-y-3 pb-1">
                <section className="score-hero rounded-[var(--sp-radius)] p-3.5 pl-4">
                  <div className="flex items-center gap-3.5">
                    <ScoreRing score={analysis.score.total} label={analysis.score.label} size={100} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h2 className="font-[family-name:var(--font-display)] text-[13px] font-bold">
                          SEO Health
                        </h2>
                        <Tooltip
                          title="Score methodology"
                          content={analysis.score.methodology}
                          side="bottom"
                          align="start"
                          wide
                        >
                          <button
                            type="button"
                            aria-label="Score methodology"
                            className="inline-flex size-5 cursor-pointer items-center justify-center rounded-full text-[var(--sp-faint)] transition hover:bg-[var(--sp-surface-2)] hover:text-[var(--sp-accent)]"
                          >
                            <Info className="size-3.5" />
                          </button>
                        </Tooltip>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[var(--sp-muted)]">
                        On-device scan ·{' '}
                        <span className="font-semibold text-[var(--sp-text)]">
                          {shortenUrl(analysis.snapshot.url, 26)}
                        </span>
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <span className={cn('rounded-md px-2 py-0.5 text-[10px] font-bold', statusTone(analysis.score.label))}>
                          {analysis.score.label}
                        </span>
                        <span className="rounded-md bg-[var(--sp-surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sp-muted)]">
                          {analysis.score.totalChecks} checks
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="grid grid-cols-4 gap-1.5">
                  <SummaryChip
                    icon={<XCircle className="size-3 text-[var(--sp-danger)]" />}
                    label="Errors"
                    value={analysis.score.errors}
                    accent="danger"
                    onClick={() => {
                      setSummaryFilter('errors');
                      setTab('issues');
                    }}
                  />
                  <SummaryChip
                    icon={<AlertTriangle className="size-3 text-[var(--sp-warning)]" />}
                    label="Warn"
                    value={analysis.score.warnings}
                    accent="warning"
                    onClick={() => {
                      setSummaryFilter('warnings');
                      setTab('issues');
                    }}
                  />
                  <SummaryChip
                    icon={<CheckCircle2 className="size-3 text-[var(--sp-success)]" />}
                    label="Passed"
                    value={analysis.score.passed}
                    accent="success"
                    onClick={() => {
                      setSummaryFilter('passed');
                      setTab('issues');
                    }}
                  />
                  <SummaryChip
                    icon={<FileSearch className="size-3 text-[var(--sp-info)]" />}
                    label="Issues"
                    value={analysis.issues.length}
                    accent="info"
                    onClick={() => {
                      setSummaryFilter('all');
                      setTab('issues');
                    }}
                  />
                </section>

                <section className="sp-card px-3.5 py-3">
                  <div className="mb-1 flex items-center justify-between">
                    <h3 className="font-[family-name:var(--font-display)] text-[11px] font-bold tracking-wide text-[var(--sp-muted)] uppercase">
                      Categories
                    </h3>
                    <span className="text-[10px] text-[var(--sp-faint)]">by weight</span>
                  </div>
                  <CategoryBars categories={analysis.score.categories} />
                </section>

                {analysis.recommendations.length > 0 && (
                  <section className="sp-card p-3.5">
                    <h3 className="mb-2.5 font-[family-name:var(--font-display)] text-[11px] font-bold tracking-wide text-[var(--sp-muted)] uppercase">
                      Next actions
                    </h3>
                    <ul className="space-y-2.5">
                      {analysis.recommendations.slice(0, 3).map((r, i) => (
                        <li key={r} className="flex gap-2.5 text-[11px] leading-relaxed text-[var(--sp-text)]">
                          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-[var(--sp-accent-soft)] text-[10px] font-bold text-[var(--sp-accent)]">
                            {i + 1}
                          </span>
                          <span className="text-[var(--sp-muted)]">{r}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            {tab === 'issues' && (
              <div className="animate-rise">
                <IssueList
                  issues={analysis.issues}
                  pageUrl={analysis.snapshot.url}
                  initialSeverity={summaryFilter === 'all' ? 'all' : summaryFilter}
                  onCopyToast={(m, tone = 'success') => toast.push(m, tone)}
                />
              </div>
            )}

            {tab === 'content' && (
              <div className="animate-rise space-y-3">
                <div className="grid grid-cols-3 gap-1.5">
                  <MiniStat label="H1" value={analysis.snapshot.headings.filter((h) => h.level === 1).length} />
                  <MiniStat label="Headings" value={analysis.snapshot.headings.length} />
                  <MiniStat label="Words" value={analysis.snapshot.wordCount} />
                </div>
                <HeadingTree
                  headings={analysis.snapshot.headings}
                  onCopied={() => toast.push('Heading structure copied', 'success')}
                />
                <MetaBlock analysis={analysis} />
              </div>
            )}

            {tab === 'images' && (
              <div className="animate-rise">
                <ImageTable
                  images={analysis.snapshot.images}
                  onCopied={() => toast.push('Image URL copied', 'success')}
                />
              </div>
            )}

            {tab === 'links' && (
              <div className="animate-rise">
                <LinkTable
                  links={analysis.snapshot.links}
                  onCopied={() => toast.push('Link URL copied', 'success')}
                />
              </div>
            )}

            {tab === 'indexability' && (
              <div className="animate-rise">
                <IndexabilityPanel
                  snapshot={analysis.snapshot}
                  issues={analysis.issues}
                  onCopyToast={(m, tone = 'success') => toast.push(m, tone)}
                />
              </div>
            )}

            {tab === 'keywords' && (
              <div className="animate-rise">
                <KeywordPanel snapshot={analysis.snapshot} />
              </div>
            )}

            {tab === 'technical' && (
              <div className="animate-rise">
                <TechnicalPanel analysis={analysis} />
              </div>
            )}

            {tab === 'export' && (
              <div className="animate-rise space-y-3">
                <div className="sp-card p-3.5">
                  <h3 className="mb-2.5 font-[family-name:var(--font-display)] text-xs font-bold">
                    Export analysis
                  </h3>
                  <ExportMenu analysis={analysis} onDone={(m) => toast.push(m, 'success')} />
                </div>
                <button
                  type="button"
                  onClick={openReport}
                  className="cta-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold"
                >
                  {premiumOn ? (
                    <ExternalLink className="size-3.5" />
                  ) : (
                    <Lock className="size-3.5" />
                  )}
                  {premiumOn ? 'Open full report' : 'Unlock full report'}
                </button>
              </div>
            )}
          </div>

          {tab === 'overview' && (
            <div className="action-dock">
              <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
                <span className="text-[9px] font-bold tracking-[0.08em] text-[var(--sp-faint)] uppercase">
                  Premium
                </span>
                {premiumOn ? (
                  <button
                    type="button"
                    onClick={() =>
                      void lockPremium().then(() =>
                        reloadEntitlements().then(() => {
                          setDebugOn(false);
                          toast.push('Premium locked', 'success');
                        }),
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-semibold text-[var(--sp-muted)] hover:bg-[var(--sp-surface-2)] hover:text-[var(--sp-text)]"
                    title="Lock premium again"
                  >
                    <Lock className="size-2.5" />
                    Lock
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-[var(--sp-muted)]">
                    <Lock className="size-2.5" />
                    Locked
                  </span>
                )}
              </div>

              {!premiumOn ? (
                <button
                  type="button"
                  onClick={() => setUnlockFor('section')}
                  className="cta-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[11px] font-bold"
                >
                  <KeyRound className="size-3.5" />
                  Unlock Full Report, Workspace & Debug
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={openReport}
                    className="cta-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold"
                  >
                    <ExternalLink className="size-3.5" />
                    Open full report
                  </button>

                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={openWorkspace}
                      className="cta-secondary flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2.5 text-[11px] font-bold"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Workflow className="size-3.5" />
                        Workspace
                      </span>
                      <span className="text-[9px] font-medium text-[var(--sp-muted)]">
                        Checklists & audits
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleDebug}
                      className={cn(
                        'flex flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2.5 text-[11px] font-bold',
                        debugOn ? 'cta-primary' : 'cta-secondary',
                      )}
                      aria-pressed={debugOn}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Eye className="size-3.5" />
                        {debugOn ? 'Debug on' : 'Debug'}
                      </span>
                      <span
                        className={cn(
                          'text-[9px] font-medium',
                          debugOn ? 'opacity-80' : 'text-[var(--sp-muted)]',
                        )}
                      >
                        {debugOn ? 'Overlays active' : 'Highlight on page'}
                      </span>
                    </button>
                  </div>
                </>
              )}

              <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
                <button
                  type="button"
                  className="cursor-pointer text-[10px] font-semibold text-[var(--sp-accent)] hover:underline"
                  onClick={() =>
                    void saveSnapshot(analysis, { label: 'From popup' }).then(() =>
                      toast.push('Snapshot saved for diffs / QA', 'success'),
                    )
                  }
                >
                  Save snapshot
                </button>
                <p className="text-[10px] text-[var(--sp-faint)]">
                  {premiumOn ? 'Pro · unlocked' : 'Enter OTP · code in terminal'}
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {unlockFor && (
        <PremiumUnlock
          feature={
            unlockFor === 'report'
              ? 'Full Report'
              : unlockFor === 'workspace'
                ? 'Power Workspace'
                : unlockFor === 'debug'
                  ? 'Visual Debug'
                  : 'Full Report, Workspace & Debug'
          }
          onClose={() => setUnlockFor(null)}
          onUnlocked={() => {
            const pending = unlockFor;
            void reloadEntitlements().then((ents) => {
              setUnlockFor(null);
              toast.push('Premium unlocked', 'success');
              if (pending === 'report' && hasFeature(ents, 'premiumReports')) {
                chrome.runtime.sendMessage({ type: 'OPEN_REPORT', query: '?from=popup' });
                return;
              }
              if (pending === 'workspace' && hasFeature(ents, 'powerWorkspace')) {
                chrome.runtime.sendMessage({ type: 'OPEN_WORKSPACE', query: '?from=popup' });
                return;
              }
              if (pending === 'debug' && hasFeature(ents, 'visualDebug')) {
                void runDebugToggle(analysis?.snapshot.url).catch((e) =>
                  toast.push(e instanceof Error ? e.message : 'Overlay failed', 'error'),
                );
              }
            });
          }}
        />
      )}
    </div>
  );
}

function MetaBlock({ analysis }: { analysis: SeoAnalysis }) {
  const m = analysis.snapshot.meta;
  return (
    <div className="sp-card space-y-2.5 p-3.5 text-[11px]">
      <h3 className="font-[family-name:var(--font-display)] text-xs font-bold">Metadata</h3>
      <Row label="Title" value={`${m.title || '—'} (${m.titleLength})`} />
      <Row label="Description" value={`${m.description || '—'} (${m.descriptionLength})`} />
      <Row label="Canonical" value={m.canonical || '—'} />
      <Row label="Robots" value={m.robots || '—'} />
      <Row label="Lang" value={m.language || '—'} />
      <Row label="Viewport" value={m.viewport || '—'} />
    </div>
  );
}

function TechnicalPanel({ analysis }: { analysis: SeoAnalysis }) {
  const { social, structuredData, technical, meta, performance } = analysis.snapshot;
  return (
    <div className="space-y-3">
      <div className="sp-card space-y-2 p-3.5 text-[11px]">
        <h3 className="font-[family-name:var(--font-display)] text-xs font-bold">Technical</h3>
        <Row label="HTTPS" value={technical.isHttps ? 'Yes' : 'No'} />
        <Row label="URL length" value={String(technical.urlLength)} />
        <Row label="Query params" value={technical.hasQueryParams ? 'Yes' : 'No'} />
        <Row label="Charset" value={meta.charset || '—'} />
        <Row label="Theme color" value={meta.themeColor || '—'} />
      </div>
      <div className="sp-card space-y-2 p-3.5 text-[11px]">
        <h3 className="font-[family-name:var(--font-display)] text-xs font-bold">Performance hints</h3>
        <Row label="LCP" value={performance?.lcpMs != null ? `${performance.lcpMs} ms` : '—'} />
        <Row label="CLS" value={performance?.cls != null ? String(performance.cls) : '—'} />
        <Row label="FCP" value={performance?.fcpMs != null ? `${performance.fcpMs} ms` : '—'} />
        <Row label="TTFB" value={performance?.ttfbMs != null ? `${performance.ttfbMs} ms` : '—'} />
        <p className="text-[10px] text-[var(--sp-muted)]">
          {(performance?.notes || []).join(' ') || 'Best-effort page metrics at analysis time.'}
        </p>
      </div>
      <div className="sp-card space-y-2 p-3.5 text-[11px]">
        <h3 className="font-[family-name:var(--font-display)] text-xs font-bold">Social previews</h3>
        <Row label="og:title" value={social.ogTitle || '—'} />
        <Row label="og:description" value={social.ogDescription || '—'} />
        <Row label="og:image" value={social.ogImage || '—'} />
        <Row label="twitter:card" value={social.twitterCard || '—'} />
      </div>
      <div className="sp-card p-3.5">
        <div className="mb-2 font-[family-name:var(--font-display)] text-xs font-bold">
          Structured data ({structuredData.length})
        </div>
        {structuredData.length === 0 && (
          <p className="text-[11px] text-[var(--sp-muted)]">No structured data detected.</p>
        )}
        <ul className="max-h-40 space-y-2 overflow-auto text-[10px]">
          {structuredData.map((item, i) => (
            <li key={i} className="rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface-2)] p-2.5">
              <div className="font-semibold">
                {item.type} {item.schemaTypes.length ? `· ${item.schemaTypes.join(', ')}` : ''}
              </div>
              {item.parseError && <div className="text-red-600">Parse error: {item.parseError}</div>}
              <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap text-[var(--sp-muted)]">
                {item.raw.slice(0, 500)}
              </pre>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <span className="w-[72px] shrink-0 text-[var(--sp-muted)]">{label}</span>
      <span className="min-w-0 flex-1 break-all font-medium">{value}</span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="sp-card px-2 py-2.5 text-center">
      <div className="font-[family-name:var(--font-display)] text-base font-bold tabular-nums">{value}</div>
      <div className="text-[10px] text-[var(--sp-muted)]">{label}</div>
    </div>
  );
}

function SummaryChip({
  icon,
  label,
  value,
  onClick,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  onClick: () => void;
  accent: 'danger' | 'warning' | 'success' | 'info';
}) {
  const ring =
    accent === 'danger'
      ? 'hover:border-[var(--sp-danger)]/40'
      : accent === 'warning'
        ? 'hover:border-[var(--sp-warning)]/40'
        : accent === 'success'
          ? 'hover:border-[var(--sp-accent)]/40'
          : 'hover:border-[var(--sp-info)]/40';

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'stat-chip flex flex-col items-start gap-1 rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface)] px-2 py-2 text-left',
        ring,
      )}
    >
      <div className="flex items-center gap-1 text-[9px] font-semibold tracking-wide text-[var(--sp-faint)] uppercase">
        {icon}
        {label}
      </div>
      <div className="font-[family-name:var(--font-display)] text-lg leading-none font-bold tabular-nums">
        {value}
      </div>
    </button>
  );
}

function IconBtn({
  children,
  onClick,
  label,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="icon-btn disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <PopupInner />
    </ToastProvider>
  );
}
