import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { injectOfflineSwAssets } from '../vite.config.js';

describe('Offline Service Worker precache injection', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('injects all built asset paths and deterministic cache version into sw.js', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-test-'));
    tempDirs.push(dir);
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), '<html></html>');
    fs.writeFileSync(path.join(dir, 'assets', 'index-abc.js'), 'console.log(1);');
    fs.writeFileSync(path.join(dir, 'assets', 'index-abc.js.map'), '{}');
    fs.writeFileSync(
      path.join(dir, 'sw.js'),
      "const CACHE = '__SOFA_CRAFT_CACHE_VERSION__';\nconst BUILT_ASSETS = /* __PRECACHE_ASSETS__ */ [];\n"
    );

    injectOfflineSwAssets(dir);

    const outSw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
    expect(outSw).not.toContain('__SOFA_CRAFT_CACHE_VERSION__');
    expect(outSw).toMatch(/sofa-craft-[a-f0-9]{10}/);
    expect(outSw).toContain('"/assets/index-abc.js"');
    expect(outSw).toContain('"/index.html"');
    expect(outSw).not.toContain('index-abc.js.map');
    expect(outSw).not.toContain('"/sw.js"');
  });
});
