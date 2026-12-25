import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Lists every built file in the service worker, so the first visit saves the whole app.
 * Files starting with "_" are settings for the host. They are never served, so they must stay off the list.
 */
function precache(): Plugin {
  let outDir = '';
  return {
    name: 'precache',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'sw.js' && !entry.name.startsWith('_'))
        .map((entry) => join(entry.parentPath, entry.name));
      const hash = createHash('sha256');
      for (const file of files) hash.update(readFileSync(file));

      // Hosts redirect /index.html to /, and browsers refuse a saved redirect when offline. So save / itself.
      const urls = files
        .map((file) => `./${relative(outDir, file).replaceAll('\\', '/')}`)
        .map((url) => (url === './index.html' ? './' : url));
      const workerPath = join(outDir, 'sw.js');
      const worker = readFileSync(workerPath, 'utf8')
        .replace('__BUILD_ID__', hash.digest('hex').slice(0, 12))
        .replace('self.__FILES__ ?? []', JSON.stringify(urls));
      writeFileSync(workerPath, worker);
    },
  };
}

export default defineConfig({
  // Relative paths, so the build runs from any address or folder.
  base: './',
  // The 3D scene is one large file on purpose. It loads after the app is usable.
  build: { chunkSizeWarningLimit: 600 },
  plugins: [react(), tailwindcss(), precache()],
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', restoreMocks: true },
});
