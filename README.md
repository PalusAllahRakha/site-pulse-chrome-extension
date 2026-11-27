# SEO Detector — SitePulse

**Understand your page. Improve your SEO.**

SitePulse is a privacy-first Chrome extension (Manifest V3) that analyzes the active webpage locally and surfaces actionable SEO diagnostics: health score, metadata, content structure, images, links, indexability signals, structured data, social tags, keyword placement, and exportable reports.

## Features

- Real SEO health score (0–100) with documented weighted methodology
- Metadata, headings, images, links, technical & social SEO checks
- Side panel UI + keyboard shortcuts (`Alt+Shift+S` / `Alt+Shift+A`)
- CMS how-to-fix templates (WordPress, Shopify, Next.js)
- Same-origin multi-tab crawl + performance hints (LCP/CLS/FCP/TTFB)
- Indexability intelligence with clear browser vs server-side limits
- Local keyword intelligence (placement, phrases, intent, clusters)
- Full report tab + CSV / JSON / print-to-PDF export
- Light & dark themes, audit history, settings, onboarding, i18n (`_locales`)
- Backend scaffolding: fetch/headers/robots, GSC, billing, cloud AI (HTTPS API)
- Unit tests (`npm test`) + Web Store docs in `store/`
- No account required for core analysis · analysis stays in your browser by default

## Tech stack

React · TypeScript · Vite · Tailwind CSS · Lucide · Chrome Extension Manifest V3

## Local development (always-on terminal watch + auto reload)

This project uses **Vite** (not Webpack). Keep a watch process running in the terminal; every save rebuilds `dist/` and the unpacked extension **auto-reloads**.

```bash
npm install
cp .env.example .env   # once — sets the premium OTP
npm run dev
# alias: npm run watch
```

Leave that terminal running. On every save it rebuilds UI + content + background, writes `dist/reload.json`, and the unpacked extension auto-reloads.

**Cursor / VS Code:** opening this folder auto-starts `SitePulse: always watch & auto-reload` (`.vscode/tasks.json`). Allow automatic tasks when prompted, or **Terminal → Run Task…** → that label.

### Environment

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `VITE_SITEPULSE_PREMIUM_OTP` | No | `123124` | Static OTP that unlocks Full Report, Workspace, and Visual Debug |

Copy `.env.example` → `.env` and change the value if you want a different code. On every rebuild, `npm run dev` prints:

```text
[sitepulse] OTP access code: 123124
```

In the popup, locked Premium shows **Enter OTP to unlock**. After unlock you can **Lock** again from the Premium header. A one-shot “Send OTP” flow also logs a short-lived code to the extension service worker console.

`.env` is gitignored; commit only `.env.example`.

### First-time load in Chrome

1. Run `npm run dev` once (wait until you see `auto-reload ready`)
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. Click **Load unpacked** → select the `dist/` folder
5. Leave `npm run dev` running while you edit code
6. Re-open the popup / refresh the page after each auto-reload

### Production build

```bash
npm run build
```

### Dev notes

- Auto-reload only runs for **unpacked** installs (not Web Store builds)
- Popup closes on reload — click the icon again to see UI changes
- For page overlays/content script changes, refresh the webpage once after reload
- Premium OTP is read from `.env` at build time (`VITE_SITEPULSE_PREMIUM_OTP`)
- Unpacked builds allow a **dev plan override** in Settings
- Production Web Store builds always start on Free unless a backend subscription is wired in

## Permissions

| Permission   | Why |
|-------------|-----|
| `activeTab` | Analyze the tab you open the extension on |
| `scripting` | Inject the local page inspector |
| `storage`   | Save theme, settings, and optional audit history |

No broad host permissions are requested by default.

## Scoring methodology

Weights: Metadata 20% · Content 20% · Images 15% · Links 15% · Indexability 15% · Technical 10% · Social 5%.

Failed checks deduct points by severity. The same underlying issue is not double-penalized. Critical issues also apply a global penalty (up to 40). Score is clamped 0–100.

Labels: Excellent (90+) · Good (75–89) · Needs improvement (50–74) · Poor (&lt;50).

This is a **proprietary diagnostic score**, not a Google ranking score.

## Privacy

- Basic SEO analysis runs locally
- Page content is not sent to a remote server by default
- Optional AI advisor requires explicit consent
- No tracking · no embedded API secrets
- Server-side checks (HTTP headers, robots.txt crawl, bulk remote fetch, GSC, paid LLM) require a secure backend — scaffolding only in the extension

## Project structure

```
src/
  analysis/     SEO rules, issues, scoring engine
  background/   Service worker
  components/   UI components
  content/      Page extraction
  messaging/    Tab analysis orchestration
  popup/        Extension popup
  report/       Full report page
  options/      Settings & premium workflows
  premium/      Entitlements, keywords, indexability, bulk, AI, projects
  storage/      Chrome local storage helpers
  types/        TypeScript models
```

## Advanced workflows (Workspace)

Open **Workspace** from the popup for advanced tools (kept out of the compact popup):

| Feature | What it does |
|--------|----------------|
| Visual SEO Debugger | Temporary page overlays for alts, headings, links, canonical, robots, structured data |
| Impact Simulator | Simulate title/description/H1/canonical/robots changes and recalculate local checks |
| Snapshot Diff | Compare saved audits (score, metadata, headings, issues introduced/resolved) |
| Deployment QA | Staging vs production SEO comparison + high-risk checklist |
| International SEO | hreflang / lang diagnostics for the current page |
| Internal links | Suggest related internal links from saved snapshots |
| Orphan detection | Find pages with no inbound links **within the saved crawl set** |
| Topic map | Local topical coverage / entities / suggested sections |
| Fix workspace | Tasks from issues with status workflow |
| Freshness monitor | Snapshot checkpoints + review reminders |
| Evidence center | Evidence, method, confidence, limitations per finding |
| AI readiness | Diagnostic signals for answer-oriented / structured content (not an official AI score) |

## Limitations (by design)

- Restricted Chrome pages / Web Store cannot be inspected
- HTTP status, X-Robots-Tag, robots.txt, redirect chains need server-side fetch
- Google indexation status is never claimed from the page alone
- Bulk remote audits and GSC OAuth need a backend
- Local keyword suggestions do **not** invent search volume, CPC, or difficulty

## License

Private / proprietary unless otherwise specified.
# site-pulse-chrome-extension
