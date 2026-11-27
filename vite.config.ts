import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { copyFileSync, cpSync, mkdirSync, existsSync, writeFileSync, readFileSync } from 'fs';
import * as esbuild from 'esbuild';

const rootDir = dirname(fileURLToPath(import.meta.url));

async function buildExtensionScript(
  name: 'content' | 'background',
  opts: { minify: boolean; sourcemap: boolean; define: Record<string, string> },
) {
  await esbuild.build({
    absWorkingDir: rootDir,
    entryPoints: [
      name === 'content'
        ? resolve(rootDir, 'src/content/index.ts')
        : resolve(rootDir, 'src/background/index.ts'),
    ],
    outfile: resolve(rootDir, `dist/${name}.js`),
    bundle: true,
    format: 'iife',
    globalName: `sitepulse_${name}`,
    platform: 'browser',
    target: ['chrome110'],
    minify: opts.minify,
    sourcemap: opts.sourcemap,
    logLevel: 'warning',
    alias: { '@': resolve(rootDir, 'src') },
    define: opts.define,
  });
}

function extensionAssets(opts: {
  minify: boolean;
  sourcemap: boolean;
  define: Record<string, string>;
}): Plugin {
  return {
    name: 'extension-assets',
    async closeBundle() {
      const dist = resolve(rootDir, 'dist');
      if (!existsSync(dist)) mkdirSync(dist, { recursive: true });

      await Promise.all([
        buildExtensionScript('content', opts),
        buildExtensionScript('background', opts),
      ]);

      const manifest = JSON.parse(readFileSync(resolve(rootDir, 'public/manifest.json'), 'utf-8'));
      writeFileSync(resolve(dist, 'manifest.json'), JSON.stringify(manifest, null, 2));

      const iconsDir = resolve(dist, 'icons');
      if (!existsSync(iconsDir)) mkdirSync(iconsDir, { recursive: true });
      for (const size of [16, 32, 48, 128]) {
        const src = resolve(rootDir, `public/icons/icon${size}.png`);
        if (existsSync(src)) copyFileSync(src, resolve(iconsDir, `icon${size}.png`));
      }

      const localesDir = resolve(rootDir, 'public/_locales');
      if (existsSync(localesDir)) {
        cpSync(localesDir, resolve(dist, '_locales'), { recursive: true });
      }

      writeFileSync(resolve(dist, 'reload.json'), JSON.stringify({ t: Date.now() }));
      console.log(`[sitepulse] rebuilt ${new Date().toLocaleTimeString()} — auto-reload ready`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const isDev = mode === 'development';
  const env = loadEnv(mode, rootDir, '');
  const premiumOtp = (env.VITE_SITEPULSE_PREMIUM_OTP || '123124').trim();
  const define = {
    'import.meta.env.VITE_SITEPULSE_PREMIUM_OTP': JSON.stringify(premiumOtp),
  };

  return {
    base: './',
    envPrefix: 'VITE_',
    plugins: [
      react(),
      tailwindcss(),
      extensionAssets({ minify: !isDev, sourcemap: isDev, define }),
    ],
    resolve: {
      alias: { '@': resolve(rootDir, 'src') },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      sourcemap: isDev,
      minify: !isDev,
      rollupOptions: {
        input: {
          popup: resolve(rootDir, 'popup.html'),
          sidepanel: resolve(rootDir, 'sidepanel.html'),
          report: resolve(rootDir, 'report.html'),
          options: resolve(rootDir, 'options.html'),
          workspace: resolve(rootDir, 'workspace.html'),
        },
        output: {
          entryFileNames: isDev ? 'assets/[name].js' : 'assets/[name]-[hash].js',
          chunkFileNames: isDev ? 'assets/[name].js' : 'assets/[name]-[hash].js',
          assetFileNames: isDev ? 'assets/[name][extname]' : 'assets/[name]-[hash][extname]',
        },
      },
    },
  };
});
