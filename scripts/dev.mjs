#!/usr/bin/env node
/**
 * Always-on terminal watcher: rebuilds on save and bumps dist/reload.json
 * so the unpacked Chrome extension auto-reloads (Vite + esbuild, not Webpack).
 */
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import chokidar from 'chokidar';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let building = false;
let queued = false;
let timer;

function readEnvFile(filePath) {
  if (!existsSync(filePath)) return {};
  const out = {};
  for (const line of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function getPremiumOtp() {
  const env = {
    ...readEnvFile(resolve(root, '.env')),
    ...readEnvFile(resolve(root, '.env.local')),
  };
  if (env.VITE_SITEPULSE_PREMIUM_OTP?.trim()) {
    return env.VITE_SITEPULSE_PREMIUM_OTP.trim();
  }
  try {
    const raw = readFileSync(resolve(root, 'src/premium/private-code.json'), 'utf8');
    const { code } = JSON.parse(raw);
    if (code) return String(code);
  } catch {
    // fall through
  }
  return '123124';
}

function printPremiumCode() {
  const code = getPremiumOtp();
  console.log('────────────────────────────────────────');
  console.log(`[sitepulse] OTP access code: ${code}`);
  console.log('[sitepulse] Unlock Full Report + Workspace + Debug in the popup');
  console.log('[sitepulse] Source: VITE_SITEPULSE_PREMIUM_OTP in .env');
  console.log('────────────────────────────────────────');
}

function build(reason = 'startup') {
  if (building) {
    queued = true;
    return;
  }
  building = true;
  queued = false;
  const started = Date.now();
  console.log(`\n[sitepulse] building (${reason})…`);
  printPremiumCode();

  const child = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'build', '--mode', 'development', '--bypass-lock'],
    { cwd: root, stdio: 'inherit' },
  );

  child.on('exit', (code) => {
    building = false;
    if (code === 0) {
      console.log(
        `[sitepulse] ready in ${Date.now() - started}ms — auto-reload ready (keep this terminal running)`,
      );
      printPremiumCode();
    } else {
      console.error(`[sitepulse] build failed (exit ${code})`);
    }
    if (queued) build('queued change');
  });
}

function schedule(filename) {
  clearTimeout(timer);
  timer = setTimeout(() => build(filename || 'change'), 300);
}

console.log('[sitepulse] always-on watcher started');
console.log('[sitepulse] 1) keep this terminal open');
console.log('[sitepulse] 2) load unpacked from dist/ once in chrome://extensions');
console.log('[sitepulse] 3) save any file → rebuild + extension auto-reload');

build('startup');

const watcher = chokidar.watch(
  [
    'src',
    'public',
    'popup.html',
    'report.html',
    'options.html',
    'workspace.html',
    'vite.config.ts',
    '.env',
    '.env.local',
  ],
  {
    cwd: root,
    ignoreInitial: true,
    ignored: ['**/node_modules/**', '**/dist/**', '**/.git/**'],
    awaitWriteFinish: { stabilityThreshold: 150, pollInterval: 50 },
  },
);

watcher.on('all', (event, path) => {
  console.log(`[sitepulse] ${event}: ${path}`);
  schedule(path);
});

watcher.on('error', (error) => {
  console.error('[sitepulse] watcher error:', error);
});

function shutdown() {
  console.log('\n[sitepulse] stopping watcher');
  void watcher.close().finally(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
