import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  Globe2,
  Info,
  XCircle,
} from 'lucide-react';
import type { SeoAnalysis } from '@/types';
import { getLastAnalysis } from '@/storage/history';
import { useTheme } from '@/hooks/useTheme';
import { getEntitlements, hasFeature } from '@/premium/entitlements';
import { Logo } from '@/components/Logo';
import { ScoreRing } from '@/components/ScoreRing';
import { CategoryBars } from '@/components/CategoryBars';
import { IssueList } from '@/components/IssueList';
import { HeadingTree } from '@/components/HeadingTree';
import { ImageTable } from '@/components/ImageTable';
import { LinkTable } from '@/components/LinkTable';
import { ExportMenu } from '@/components/ExportMenu';
import { KeywordPanel } from '@/components/KeywordPanel';
import { IndexabilityPanel } from '@/components/IndexabilityPanel';
import { ToastProvider, useToast } from '@/components/Toast';
import { ThemeToggle } from '@/components/ThemeToggle';
import { PremiumUnlock } from '@/components/PremiumUnlock';
import { analyzeActiveTab } from '@/messaging/analyze';
import { getDomain } from '@/utils/url';
import { cn } from '@/utils/cn';

function ReportInner() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [analysis, setAnalysis] = useState<SeoAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [premiumReady, setPremiumReady] = useState(false);
  const [premiumOn, setPremiumOn] = useState(false);
  const [showUnlock, setShowUnlock] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const ents = await getEntitlements();
        const unlocked = hasFeature(ents, 'premiumReports');
        setPremiumOn(unlocked);
        setPremiumReady(true);
        if (!unlocked) {
          setLoading(false);
          return;
        }
        let data = await getLastAnalysis();
        if (!data) {
          data = await analyzeActiveTab();
        }
        setAnalysis(data);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load report.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading || !premiumReady) {
    return (
      <div className="report-shell flex items-center justify-center p-10">
        <div className="w-full max-w-5xl space-y-4">
          <div className="skeleton h-16 w-full" />
          <div className="skeleton h-44 w-full" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="skeleton h-56" />
            <div className="skeleton h-56" />
          </div>
        </div>
      </div>
    );
  }

  if (!premiumOn) {
    return (
      <div className="report-shell flex items-center justify-center p-10 text-center">
        <div className="sp-card max-w-md p-8">
          <Logo size={40} className="mx-auto" />
          <h1 className="mt-4 font-[family-name:var(--font-display)] text-lg font-bold">
            Unlock Full Report
          </h1>
          <p className="mt-2 text-sm text-[var(--sp-muted)]">
            Full Report is a Pro tool. Enter the OTP access code — it is printed in the terminal on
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
            feature="Full Report"
            onClose={() => setShowUnlock(false)}
            onUnlocked={() => {
              setPremiumOn(true);
              setShowUnlock(false);
              setLoading(true);
              void (async () => {
                try {
                  let data = await getLastAnalysis();
                  if (!data) data = await analyzeActiveTab();
                  setAnalysis(data);
                  toast.push('Full Report unlocked', 'success');
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Could not load report.');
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

  if (error || !analysis) {
    return (
      <div className="report-shell flex items-center justify-center p-10 text-center">
        <div className="sp-card max-w-md p-8">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-[var(--sp-warning-soft)] text-[var(--sp-warning)]">
            <AlertTriangle className="size-6" />
          </div>
          <h1 className="font-[family-name:var(--font-display)] text-lg font-bold">Report unavailable</h1>
          <p className="mt-2 text-sm text-[var(--sp-muted)]">
            {error || 'Run an analysis from the popup first.'}
          </p>
        </div>
      </div>
    );
  }

  const { snapshot, score, issues, recommendations } = analysis;
  const date = new Date(snapshot.analyzedAt).toLocaleString();
  const domain = getDomain(snapshot.url);

  return (
    <div className="report-shell">
      <header className="no-print sticky top-0 z-20 border-b border-[var(--sp-border)] bg-[color-mix(in_oklab,var(--sp-surface)_92%,transparent)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Logo size={34} />
            <div className="min-w-0">
              <div className="font-[family-name:var(--font-display)] text-[15px] font-bold tracking-tight">
                SitePulse Report
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--sp-muted)]">
                <Globe2 className="size-3 shrink-0 text-[var(--sp-faint)]" />
                <span className="truncate">{domain}</span>
                <span className="text-[var(--sp-faint)]">·</span>
                <span className="shrink-0">{date}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ThemeToggle theme={theme} onChange={(m) => void setTheme(m)} />
            <ExportMenu analysis={analysis} onDone={(m) => toast.push(m, 'success')} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 pb-14">
        <section className="score-hero rounded-[var(--sp-radius)] p-5 pl-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <ScoreRing score={score.total} label={score.label} size={128} />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-wide text-[var(--sp-muted)] uppercase">
                SEO Health
              </p>
              <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight">
                {score.label}
              </h1>
              <a
                href={snapshot.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-block max-w-full truncate text-sm font-medium text-[var(--sp-accent)] hover:underline"
              >
                {snapshot.url}
              </a>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <StatPill
                  icon={<XCircle className="size-3.5 text-[var(--sp-danger)]" />}
                  label="Errors"
                  value={score.errors}
                />
                <StatPill
                  icon={<AlertTriangle className="size-3.5 text-[var(--sp-warning)]" />}
                  label="Warnings"
                  value={score.warnings}
                />
                <StatPill
                  icon={<CheckCircle2 className="size-3.5 text-[var(--sp-success)]" />}
                  label="Passed"
                  value={score.passed}
                />
                <StatPill
                  icon={<FileSearch className="size-3.5 text-[var(--sp-info)]" />}
                  label="Checks"
                  value={score.totalChecks}
                />
              </div>
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--sp-faint)]">
                <Info className="mt-0.5 size-3 shrink-0" />
                Proprietary on-device diagnostic. Not an official Google ranking score.
              </p>
            </div>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-5">
          <section className="sp-card p-5 lg:col-span-3">
            <SectionTitle title="Categories" hint="Weighted contribution" />
            <CategoryBars categories={score.categories} />
          </section>

          <section className="sp-card p-5 lg:col-span-2">
            <SectionTitle title="Next actions" />
            {recommendations.length === 0 ? (
              <p className="text-sm text-[var(--sp-muted)]">No recommendations right now.</p>
            ) : (
              <ol className="space-y-3">
                {recommendations.map((r, i) => (
                  <li key={r} className="flex gap-3 text-sm leading-relaxed text-[var(--sp-muted)]">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-[var(--sp-accent-soft)] text-[11px] font-bold text-[var(--sp-accent)]">
                      {i + 1}
                    </span>
                    <span>{r}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <section className="sp-card p-5">
          <SectionTitle title="Issues" hint={`${issues.length} found`} />
          <IssueList issues={issues} onCopyToast={(m) => toast.push(m, 'success')} />
        </section>

        <section className="sp-card p-5">
          <SectionTitle title="Metadata" />
          <div className="divide-y divide-[var(--sp-hairline)]">
            <MetaRow label="Title" value={snapshot.meta.title} />
            <MetaRow label="Description" value={snapshot.meta.description} />
            <MetaRow label="Canonical" value={snapshot.meta.canonical} />
            <MetaRow label="Robots" value={snapshot.meta.robots} />
            <MetaRow label="Language" value={snapshot.meta.language} />
            <MetaRow label="Viewport" value={snapshot.meta.viewport} />
            <MetaRow label="Charset" value={snapshot.meta.charset} />
          </div>
        </section>

        <HeadingTree headings={snapshot.headings} onCopied={() => toast.push('Copied', 'success')} />

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="sp-card p-5">
            <SectionTitle title="Images" hint={`${snapshot.images.length}`} />
            <ImageTable images={snapshot.images} onCopied={() => toast.push('Copied', 'success')} />
          </section>
          <section className="sp-card p-5">
            <SectionTitle title="Links" hint={`${snapshot.links.length}`} />
            <LinkTable links={snapshot.links} onCopied={() => toast.push('Copied', 'success')} />
          </section>
        </div>

        <section className="sp-card p-5">
          <SectionTitle title="Indexability" />
          <IndexabilityPanel snapshot={snapshot} issues={issues} />
        </section>

        <section className="sp-card p-5">
          <SectionTitle title="Keyword intelligence" />
          <KeywordPanel snapshot={snapshot} />
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="sp-card p-5">
            <SectionTitle title="Social metadata" />
            <div className="divide-y divide-[var(--sp-hairline)]">
              <MetaRow label="og:title" value={snapshot.social.ogTitle} />
              <MetaRow label="og:description" value={snapshot.social.ogDescription} />
              <MetaRow label="og:image" value={snapshot.social.ogImage} />
              <MetaRow label="twitter:card" value={snapshot.social.twitterCard} />
            </div>
          </section>

          <section className="sp-card p-5">
            <SectionTitle title="Structured data" hint={`${snapshot.structuredData.length}`} />
            {snapshot.structuredData.length === 0 ? (
              <p className="text-sm text-[var(--sp-muted)]">None detected.</p>
            ) : (
              <ul className="space-y-3">
                {snapshot.structuredData.map((item, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface-2)] p-3"
                  >
                    <div className="text-xs font-semibold">
                      {item.type}
                      {item.schemaTypes.length ? ` · ${item.schemaTypes.join(', ')}` : ''}
                    </div>
                    {item.parseError && (
                      <div className="mt-1 text-xs text-[var(--sp-danger)]">{item.parseError}</div>
                    )}
                    <pre className="mt-2 max-h-40 overflow-auto text-[11px] leading-relaxed text-[var(--sp-muted)]">
                      {item.raw}
                    </pre>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <footer className="pt-2 pb-4 text-center text-[11px] text-[var(--sp-faint)]">
          Generated by SitePulse · Analysis stays on-device in your browser
        </footer>
      </main>
    </div>
  );
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="font-[family-name:var(--font-display)] text-[11px] font-bold tracking-wide text-[var(--sp-muted)] uppercase">
        {title}
      </h2>
      {hint && <span className="text-[10px] font-medium text-[var(--sp-faint)]">{hint}</span>}
    </div>
  );
}

function StatPill({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-[var(--sp-border)] bg-[var(--sp-surface)] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-[var(--sp-faint)] uppercase">
        {icon}
        {label}
      </div>
      <div className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">
        {value}
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[132px_1fr] sm:gap-4">
      <span className="text-[11px] font-semibold text-[var(--sp-faint)]">{label}</span>
      <span className={cn('break-all text-[13px] leading-relaxed', value ? 'text-[var(--sp-text)]' : 'text-[var(--sp-faint)]')}>
        {value || '—'}
      </span>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ReportInner />
    </ToastProvider>
  );
}
