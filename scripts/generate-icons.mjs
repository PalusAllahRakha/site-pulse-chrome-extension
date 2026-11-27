#!/usr/bin/env node
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="16" fill="#148272"/>
  <path d="M16 40c7.5-16 12.5-22 16-22s8.5 6 16 22" stroke="#E8FAF6" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="32" cy="27" r="5.5" fill="#AEE9DB"/>
  <path d="M20 46h24" stroke="#79D6C3" stroke-width="3.5" stroke-linecap="round"/>
</svg>`;

for (const size of [16, 32, 48, 128]) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
  });
  const png = resvg.render().asPng();
  const path = resolve(outDir, `icon${size}.png`);
  writeFileSync(path, png);
  console.log('wrote', path);
}
