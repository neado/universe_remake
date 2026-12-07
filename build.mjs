import { build } from 'esbuild';
import { mkdir, copyFile, stat, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname);
const out = resolve(root, 'dist');
await mkdir(out, { recursive: true });
for (const name of await readdir(out)) {
  if (name.endsWith('.js') || name.endsWith('.css')) {
    await rm(resolve(out, name), { force: true });
  }
}
const result = await build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true,
  splitting: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outdir: out,
  entryNames: 'app',
  assetNames: 'assets/[name]-[hash]',
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true
});
await copyFile(resolve(root, 'index.html'), resolve(out, 'index.html'));
// Copy lightweight Blender GLBs for chunked Web enhancement (standalone HTML keeps procedural fallback)
try {
  const fpsSrc = resolve(root, 'assets/combat/fps-viewmodel.glb');
  const fpsOutDir = resolve(out, 'assets/combat');
  await mkdir(fpsOutDir, { recursive: true });
  await copyFile(fpsSrc, resolve(fpsOutDir, 'fps-viewmodel.glb'));
} catch { /* Optional GLB asset */ }
try {
  const solarOutDir = resolve(out, 'assets/solar');
  await mkdir(solarOutDir, { recursive: true });
  for (const name of ['earth-epic.glb', 'asteroid-pack.glb', 'nebula-skybox.glb', 'deep-space-observatory.glb']) {
    await copyFile(resolve(root, 'assets/solar', name), resolve(solarOutDir, name));
  }
} catch { /* Optional solar GLB assets */ }
const js = await stat(resolve(out, 'app.js'));
const css = await stat(resolve(out, 'app.css'));
process.stdout.write(JSON.stringify({ status: 'PASS', html: resolve(out, 'index.html'), jsBytes: js.size, cssBytes: css.size, outputs: Object.keys(result.metafile.outputs) }, null, 2) + '\n');
