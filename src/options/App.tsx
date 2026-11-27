import { useEffect, useState } from 'react';
import type { Entitlements, ExtensionSettings, PlanId, SeoProject } from '@/types';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '@/storage/settings';
import { clearHistory, deleteAudit, getHistory } from '@/storage/history';
import type { AuditRecord } from '@/types';
import { createProject, deleteProject, getProjects, saveProject } from '@/storage/projects';
import { getEntitlements, hasFeature, setDevPlan } from '@/premium/entitlements';
import { lockPremium } from '@/premium/accessCode';
import { detectPotentialCannibalization } from '@/premium/cannibalization';
import { createBulkJob, getBulkLimitationMessage, parseCsvUrls } from '@/premium/bulk';
import { requestAiAdvice } from '@/premium/aiAdvisor';
import { getLastAnalysis } from '@/storage/history';
import { useTheme } from '@/hooks/useTheme';
import { Logo } from '@/components/Logo';
import { ToastProvider, useToast } from '@/components/Toast';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Select } from '@/components/Select';
import { PremiumUnlock } from '@/components/PremiumUnlock';

function OptionsInner() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<AuditRecord[]>([]);
  const [projects, setProjects] = useState<SeoProject[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [bulkText, setBulkText] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectDomain, setProjectDomain] = useState('');
  const [aiOutput, setAiOutput] = useState<string | null>(null);
  const [showUnlock, setShowUnlock] = useState(false);

  const reload = async () => {
    const [s, h, p, e] = await Promise.all([
      getSettings(),
      getHistory(),
      getProjects(),
      getEntitlements(),
    ]);
    setSettings(s);
    setHistory(h);
    setProjects(p);
    setEntitlements(e);
  };

  useEffect(() => {
    void reload();
  }, []);

  const update = async (patch: Partial<ExtensionSettings>) => {
    const next = await saveSettings(patch);
    setSettings(next);
    toast.push('Settings saved', 'success');
  };

  const isDev = entitlements?.billingStatus === 'development' || entitlements?.plan !== undefined;

  return (
    <div className="options-shell">
      <header className="border-b border-[var(--sp-border)] bg-[var(--sp-surface)]">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <Logo size={36} />
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-xl font-bold">SitePulse Settings</h1>
            <p className="text-xs text-[var(--sp-muted)]">Privacy-first SEO intelligence</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <section className="sp-card space-y-4 p-5">
          <h2 className="text-sm font-bold">Preferences</h2>
          <div className="flex items-center justify-between gap-4 text-sm">
            <div>
              <div className="font-medium">Theme</div>
              <div className="text-xs text-[var(--sp-muted)]">Light, dark, or match system</div>
            </div>
            <ThemeToggle theme={theme} onChange={(m) => void setTheme(m)} />
          </div>
          <Toggle
            label="Automatically analyze when opening the extension"
            checked={settings.autoAnalyze}
            onChange={(v) => void update({ autoAnalyze: v })}
          />
          <Toggle
            label="Save audit history locally"
            checked={settings.saveHistory}
            onChange={(v) => void update({ saveHistory: v })}
          />
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>History limit</span>
            <input
              type="number"
              min={5}
              max={100}
              value={settings.historyLimit}
              onChange={(e) => void update({ historyLimit: Number(e.target.value) || 25 })}
              className="w-20 rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] px-2 py-1.5 text-sm"
            />
          </label>
          <Toggle
            label="Allow AI advisor to use analysis context (local/backend)"
            checked={settings.aiConsent}
            onChange={(v) => void update({ aiConsent: v })}
          />
          <Toggle
            label="Open side panel when clicking the toolbar icon"
            checked={settings.openSidePanelOnAction}
            onChange={(v) =>
              void update({ openSidePanelOnAction: v }).then(() =>
                chrome.runtime.sendMessage({ type: 'SYNC_SIDE_PANEL_BEHAVIOR' }),
              )
            }
          />
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Preferred CMS for fix templates</span>
            <Select
              className="w-44"
              size="sm"
              aria-label="Preferred CMS"
              value={settings.preferredCms}
              onChange={(v) => void update({ preferredCms: v as ExtensionSettings['preferredCms'] })}
              options={[
                { value: 'generic', label: 'Generic HTML' },
                { value: 'wordpress', label: 'WordPress' },
                { value: 'shopify', label: 'Shopify' },
                { value: 'nextjs', label: 'Next.js' },
              ]}
            />
          </label>
        </section>

        <section className="sp-card space-y-3 p-5">
          <h2 className="text-sm font-bold">Backend (optional)</h2>
          <p className="text-xs text-[var(--sp-muted)]">
            HTTPS API for robots.txt / headers / redirects, GSC OAuth, billing, and cloud AI. Secrets stay on
            the server — never embed API keys in the extension.
          </p>
          <label className="block space-y-1 text-sm">
            <span>API base URL</span>
            <input
              type="url"
              placeholder="https://api.example.com"
              value={settings.backendBaseUrl}
              onChange={(e) => void update({ backendBaseUrl: e.target.value.trim() })}
              className="w-full rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] px-2 py-1.5 text-sm"
            />
          </label>
          <button
            type="button"
            className="rounded-lg border border-[var(--sp-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--sp-surface-2)]"
            onClick={() => {
              void (async () => {
                const { saveBackendConfig, getBillingStatus, getGscStatus, BACKEND_ENDPOINTS_DOC } =
                  await import('@/backend/client');
                await saveBackendConfig(
                  settings.backendBaseUrl
                    ? { baseUrl: settings.backendBaseUrl }
                    : null,
                );
                const [billing, gsc] = await Promise.all([getBillingStatus(), getGscStatus()]);
                toast.push(
                  settings.backendBaseUrl
                    ? `Saved. Billing: ${billing.plan}/${billing.status}. GSC: ${gsc.connected ? 'connected' : 'not connected'}.`
                    : 'Backend cleared.',
                  'success',
                );
                console.info(BACKEND_ENDPOINTS_DOC);
              })();
            }}
          >
            Save backend config
          </button>
        </section>

        <section className="sp-card space-y-3 p-5">
          <h2 className="text-sm font-bold">Subscription & entitlements</h2>
          {entitlements && (
            <div className="text-sm text-[var(--sp-muted)]">
              <p>
                Plan: <strong className="text-[var(--sp-text)]">{entitlements.plan}</strong> · Billing:{' '}
                {entitlements.billingStatus}
              </p>
              <p className="mt-1 text-xs">
                Basic analysis is free. Workspace and Visual Debug unlock with a private access code
                (printed in the terminal during <code className="text-[var(--sp-text)]">npm run dev</code>
                ). Unpacked builds can unlock with one click from the popup.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {hasFeature(entitlements, 'powerWorkspace') ? (
                  <button
                    type="button"
                    className="cta-secondary cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold"
                    onClick={() =>
                      void lockPremium()
                        .then(() => reload())
                        .then(() => toast.push('Pro tools locked', 'success'))
                    }
                  >
                    Lock Pro tools
                  </button>
                ) : (
                  <button
                    type="button"
                    className="cta-primary cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold"
                    onClick={() => setShowUnlock(true)}
                  >
                    Unlock Pro tools
                  </button>
                )}
              </div>
              {isDev && !('update_url' in chrome.runtime.getManifest()) && (
                <label className="mt-3 flex items-center justify-between gap-4 text-sm">
                  <span>Dev plan override</span>
                  <Select
                    className="w-36"
                    size="sm"
                    aria-label="Dev plan"
                    value={entitlements.plan}
                    onChange={(plan) =>
                      void setDevPlan(plan as PlanId).then(() => reload()).then(() =>
                        toast.push('Dev plan updated', 'success'),
                      )
                    }
                    options={[
                      { value: 'free', label: 'Free' },
                      { value: 'pro', label: 'Pro' },
                      { value: 'agency', label: 'Agency' },
                    ]}
                  />
                </label>
              )}
            </div>
          )}
        </section>

        {showUnlock && (
          <PremiumUnlock
            feature="Workspace + Visual Debug"
            onClose={() => setShowUnlock(false)}
            onUnlocked={() => {
              setShowUnlock(false);
              void reload().then(() => toast.push('Premium unlocked', 'success'));
            }}
          />
        )}

        <section className="sp-card space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Audit history</h2>
            <button
              type="button"
              className="text-xs text-red-600"
              onClick={() =>
                void clearHistory().then(() => {
                  setHistory([]);
                  toast.push('History cleared', 'success');
                })
              }
            >
              Clear all
            </button>
          </div>
          {history.length === 0 ? (
            <p className="text-sm text-[var(--sp-muted)]">No saved audits yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--sp-border)]">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{h.domain}</div>
                    <div className="text-xs text-[var(--sp-muted)]">
                      Score {h.score} · {new Date(h.analyzedAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-red-600"
                    onClick={() =>
                      void deleteAudit(h.id).then(() => setHistory((prev) => prev.filter((x) => x.id !== h.id)))
                    }
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="sp-card space-y-3 p-5">
          <h2 className="text-sm font-bold">Projects</h2>
          <div className="flex flex-wrap gap-2">
            <input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Project name"
              className="flex-1 rounded-lg border border-[var(--sp-border)] px-2 py-1.5 text-sm"
            />
            <input
              value={projectDomain}
              onChange={(e) => setProjectDomain(e.target.value)}
              placeholder="Domain"
              className="flex-1 rounded-lg border border-[var(--sp-border)] px-2 py-1.5 text-sm"
            />
            <button
              type="button"
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white"
              onClick={() => {
                if (!projectName || !projectDomain) return;
                const limit = entitlements?.limits.projects ?? 3;
                if (projects.length >= limit) {
                  toast.push(`Project limit (${limit}) reached for current plan`, 'error');
                  return;
                }
                const project = createProject({ name: projectName, domain: projectDomain });
                void saveProject(project).then(() => {
                  setProjects((p) => [project, ...p]);
                  setProjectName('');
                  setProjectDomain('');
                  toast.push('Project created', 'success');
                });
              }}
            >
              Create
            </button>
          </div>
          <ul className="space-y-2">
            {projects.map((p) => {
              const flags = detectPotentialCannibalization(p);
              return (
                <li key={p.id} className="rounded-lg border border-[var(--sp-border)] p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{p.name}</div>
                      <div className="text-xs text-[var(--sp-muted)]">{p.domain}</div>
                      {flags.length > 0 && (
                        <div className="mt-1 text-xs text-amber-600">
                          {flags.length} potential cannibalization flag(s)
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="text-xs text-red-600"
                      onClick={() =>
                        void deleteProject(p.id).then(() =>
                          setProjects((prev) => prev.filter((x) => x.id !== p.id)),
                        )
                      }
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="sp-card space-y-3 p-5">
          <h2 className="text-sm font-bold">Bulk audit (premium workflow)</h2>
          <p className="text-xs text-[var(--sp-muted)]">{getBulkLimitationMessage()}</p>
          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder="Paste URLs (one per line) or CSV containing http(s) URLs"
            className="h-28 w-full rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface)] p-2 text-sm"
          />
          <button
            type="button"
            className="rounded-lg border border-[var(--sp-border)] px-3 py-1.5 text-sm font-medium"
            onClick={() => {
              const max = entitlements?.limits.bulkUrls ?? 0;
              if (max <= 0) {
                toast.push('Bulk audit requires Pro/Agency entitlement', 'error');
                return;
              }
              const urls = parseCsvUrls(bulkText).length
                ? parseCsvUrls(bulkText)
                : bulkText.split(/\n/).map((l) => l.trim());
              const job = createBulkJob(urls, max);
              toast.push(`Job prepared: ${job.urls.length} URL(s) validated`, 'success');
            }}
          >
            Validate & prepare job
          </button>
        </section>

        <section className="sp-card space-y-3 p-5">
          <h2 className="text-sm font-bold">AI SEO Advisor</h2>
          <p className="text-xs text-[var(--sp-muted)]">
            Uses your last local analysis. Backend LLM integration can replace local rules without exposing API keys
            in the extension.
          </p>
          <button
            type="button"
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
            disabled={!settings.aiConsent}
            onClick={() =>
              void (async () => {
                const analysis = await getLastAnalysis();
                if (!analysis) {
                  toast.push('Run an analysis first', 'error');
                  return;
                }
                try {
                  const advice = await requestAiAdvice({ analysis, consent: settings.aiConsent });
                  setAiOutput(
                    [
                      advice.disclaimer,
                      '',
                      'Titles:',
                      ...advice.titles.map((t) => `• ${t}`),
                      '',
                      'Meta descriptions:',
                      ...advice.metaDescriptions.map((t) => `• ${t}`),
                      '',
                      'Content brief:',
                      advice.contentBrief,
                    ].join('\n'),
                  );
                } catch (e) {
                  toast.push(e instanceof Error ? e.message : 'AI advisor failed', 'error');
                }
              })()
            }
          >
            Generate local advice
          </button>
          {aiOutput && (
            <pre className="max-h-64 overflow-auto rounded-lg border border-[var(--sp-border)] bg-[var(--sp-surface-2)] p-3 text-xs whitespace-pre-wrap">
              {aiOutput}
            </pre>
          )}
        </section>

        <section className="sp-card space-y-2 p-5 text-sm">
          <h2 className="text-sm font-bold">Privacy</h2>
          <p className="text-xs leading-relaxed text-[var(--sp-muted)]">
            SitePulse performs basic SEO analysis locally in your browser. Webpage content is not sent to a remote
            server by default. We do not collect browsing history or personal information from pages. Optional AI
            features require explicit consent. Audit history is stored in Chrome local storage on your device.
          </p>
          <h3 className="pt-2 text-xs font-semibold">Permissions</h3>
          <ul className="list-disc pl-5 text-xs text-[var(--sp-muted)]">
            <li>
              <strong>activeTab</strong> — access the current tab when you open the extension
            </li>
            <li>
              <strong>scripting</strong> — inject the page inspector for analysis
            </li>
            <li>
              <strong>storage</strong> — save settings, theme, and optional audit history
            </li>
          </ul>
        </section>

        <section className="sp-card space-y-2 p-5 text-sm">
          <h2 className="text-sm font-bold">About</h2>
          <p className="text-xs text-[var(--sp-muted)]">
            SEO Detector — SitePulse v{chrome.runtime.getManifest().version}
          </p>
          <p className="text-xs text-[var(--sp-muted)]">
            Feedback: <span className="underline">feedback@sitepulse.example</span> (placeholder)
          </p>
          <p className="text-xs text-[var(--sp-muted)]">
            Google Search Console OAuth and paid billing are architected for a secure backend — not embedded here.
          </p>
        </section>
      </main>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 text-sm">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-10 rounded-full transition ${checked ? 'bg-brand-600' : 'bg-[var(--sp-border)]'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition ${checked ? 'translate-x-4' : ''}`}
        />
      </button>
    </label>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <OptionsInner />
    </ToastProvider>
  );
}
