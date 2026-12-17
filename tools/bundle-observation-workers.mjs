import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Native Atlas serves the same self-contained workers in the web and offline
// bundles. Keep the worker sources canonical; never fetch a relative file.
export async function observationWorkerDefines(root) {
  const base = resolve(root, 'src/celestial-observers');
  const entries = {
    __EOS_WORKER__: 't1e-i/prepare.mjs',
    __GLACIES_WORKER__: 't1g-i/ice-worker.mjs',
    __CANIS2_WORKER__: 'sir3-ii/terrain.mjs',
  };
  const result = await Promise.all(Object.entries(entries).map(async ([key, file]) => {
    const bundle = await build({
      entryPoints: [resolve(base, file)], bundle: true, platform: 'browser',
      format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none',
    });
    return [key, JSON.stringify(bundle.outputFiles[0].text)];
  }));
  result.push(['__GLACIES_CSS__', JSON.stringify(await readFile(resolve(base, 't1g-i/glacies.css'), 'utf8'))]);
  return Object.fromEntries(result);
}
