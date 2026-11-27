# Chrome Web Store Listing

## Short Description

Privacy-first SEO analysis for the active tab, with local audits, scoring, and exportable reports.

## Long Description

SitePulse helps you understand the SEO health of the current page without sending page content to a remote server by default.

Run a local audit for metadata, headings, content structure, images, links, indexability signals, technical SEO, structured data, and social preview tags. SitePulse returns a clear health score, prioritized issues, recommendations, and report exports for review or QA.

Core analysis requires no account. Settings and optional audit history stay in Chrome storage. Optional AI-assisted features require explicit consent before any page content is used for AI.

## Category

Developer Tools

## Permission Justifications

- `activeTab`: Allows SitePulse to analyze the tab where the user opens or runs the extension.
- `scripting`: Injects the local page inspector that collects SEO signals from the active page.
- `storage`: Saves theme, settings, onboarding status, and optional audit history.
- `sidePanel`: Opens the SitePulse side panel for longer audits without the popup height limit.
- `tabs`: Finds the audited webpage tab so Workspace actions (Review on page, overlays) target the correct page.
- Host access (`http://*/*`, `https://*/*`): Required to inject the on-page review highlighter on normal websites from Workspace.

## Keyboard shortcuts

- `Alt+Shift+S` — Open side panel
- `Alt+Shift+A` — Analyze page (UI listens when open)
