import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

function collectDistFiles(dir, baseDir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectDistFiles(full, baseDir));
    } else if (entry.isFile()) {
      const rel = `/${path.relative(baseDir, full).replace(/\\/g, '/')}`;
      if (rel !== '/sw.js' && !rel.endsWith('.map')) {
        out.push(rel);
      }
    }
  }
  return out.sort();
}

/**
 * Injects all built Vite assets (JS/CSS lazy chunks, HTML, icons, manifest)
 * and a deterministic build hash into dist/sw.js for full offline availability.
 */
export function injectOfflineSwAssets(outDir) {
  const swPath = path.join(outDir, 'sw.js');
  if (!fs.existsSync(swPath)) return;

  const assets = collectDistFiles(outDir, outDir);
  const hash = crypto
    .createHash('sha256')
    .update(assets.join('|'))
    .digest('hex')
    .slice(0, 10);

  let swCode = fs.readFileSync(swPath, 'utf8');
  swCode = swCode.replace('__SOFA_CRAFT_CACHE_VERSION__', `sofa-craft-${hash}`);
  swCode = swCode.replace(
    '/* __PRECACHE_ASSETS__ */ []',
    JSON.stringify(assets)
  );
  fs.writeFileSync(swPath, swCode, 'utf8');
}

function offlinePrecacheSwPlugin() {
  let outDir = 'dist';
  return {
    name: 'offline-precache-sw',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      injectOfflineSwAssets(outDir);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), offlinePrecacheSwPlugin()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-auth',
              test: /@firebase\/auth|firebase\/auth/,
            },
            {
              name: 'firebase-firestore',
              test: /@firebase\/firestore|firebase\/firestore/,
            },
            {
              name: 'firebase-core',
              test: /@firebase\/app|@firebase\/util|@firebase\/component|@firebase\/logger|firebase\/app/,
            },
            {
              name: 'react-vendor',
              test: /node_modules\/(react|react-dom|scheduler)\//,
            },
          ],
        },
      },
    },
  },
});
