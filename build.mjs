import { flightMapBootstrap } from './tools/bundle-flight-maps.mjs';
import { marsFlightDefines } from './tools/bundle-mars-flight.mjs';
import { observationWorkerDefines } from './tools/bundle-observation-workers.mjs';
import { build } from 'esbuild';
import { mkdir, copyFile, stat, readdir, rm, writeFile, readFile } from 'node:fs/promises';
import { showcaseWorkerDefines } from './tools/bundle-showcase-worker.mjs';
import { buildCrewMotion, buildGeminiMotion } from './tools/crew-motion.mjs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname);
const out = resolve(root, 'dist');
const gemini = await buildGeminiMotion();
await mkdir(out, { recursive: true });
for (const name of await readdir(out)) {
  if (name.endsWith('.js') || name.endsWith('.css')) {
    await rm(resolve(out, name), { force: true });
  }
}
const result = await build({
  entryPoints: [resolve(root, 'src/main.js')],
  define: { ...await observationWorkerDefines(root), ...await showcaseWorkerDefines(root, out),
    ...await marsFlightDefines(root, out), __HAS_GEMINI__: String(Boolean(gemini)) },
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
const html=await readFile(resolve(root, 'index.html'),'utf8');
const prefetch=await flightMapBootstrap(out);
await writeFile(resolve(out,'index.html'),html.replace('</head>',()=>prefetch+'\n</head>'));
await mkdir(resolve(out, 'assets/combat'), {recursive:true});
await writeFile(resolve(out, 'assets/combat/ClaudeCode.glb'), await buildCrewMotion());
if (gemini) await writeFile(resolve(out, 'assets/combat/Gemini.glb'), gemini);
// Copy lightweight Blender GLBs & Draco decoder for chunked Web enhancement (standalone HTML inlines ancient-stargate.glb directly)
try {
  const combatOutDir = resolve(out, 'assets/combat');
  await mkdir(combatOutDir, { recursive: true });
  for (const name of ['fps-viewmodel.glb', 'ancient-stargate.glb', 'atlas-station.glb', 'eva-explorer.glb', 'future-courtyard.glb', 'colony-complex.glb']) {
    try {
      await copyFile(resolve(root, 'assets/combat', name), resolve(combatOutDir, name));
    } catch { /* Optional GLB asset */ }
  }
} catch { /* Optional GLB directory */ }
try {
  const dracoSrcDir = resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf');
  const dracoOutDir = resolve(out, 'assets/draco');
  await mkdir(dracoOutDir, { recursive: true });
  for (const name of ['draco_wasm_wrapper.js', 'draco_decoder.wasm']) {
    await copyFile(resolve(dracoSrcDir, name), resolve(dracoOutDir, name));
  }
} catch { /* Optional Draco decoder */ }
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
