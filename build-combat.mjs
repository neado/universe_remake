import { build } from 'esbuild';
import { mkdir, copyFile, readFile, writeFile, rm, rename, stat, readdir, cp } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname);
const out = resolve(root, 'dist/combat');
await mkdir(out, { recursive: true });

for (const name of await readdir(out)) {
  if (name.endsWith('.js') || name.endsWith('.css')) {
    await rm(resolve(out, name), { force: true });
  }
}

// Copy Draco glTF decoders for compressed GLB support
const dracoOut = resolve(out, 'draco');
await mkdir(dracoOut, { recursive: true });
const dracoSrc = resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf');
for (const fname of ['draco_decoder.wasm', 'draco_wasm_wrapper.js', 'draco_decoder.js']) {
  await copyFile(resolve(dracoSrc, fname), resolve(dracoOut, fname));
}

// Copy user combat assets folder (manifest + any .glb files) into dist/combat/assets/
const assetsSrc = resolve(root, 'assets/combat');
const assetsOut = resolve(out, 'assets');
try {
  await cp(assetsSrc, assetsOut, { recursive: true });
} catch { /* Optional folder */ }

// 1. Web split/chunked build under dist/combat/
const webResult = await build({
  entryPoints: [resolve(root, 'src/combat/combat-app.js')],
  bundle: true,
  splitting: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outdir: out,
  entryNames: 'combat-app',
  assetNames: 'assets/[name]-[hash]',
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true,
});
await copyFile(resolve(root, 'combat.html'), resolve(out, 'index.html'));
const jsStat = await stat(resolve(out, 'combat-app.js'));
const cssStat = await stat(resolve(out, 'combat-app.css'));

// 2. Standalone zero-external-asset HTML under dist/combat/atlas-combat.html
const standaloneJs = resolve(out, 'standalone-combat.js');
const standaloneCss = resolve(out, 'standalone-combat.css');
const standaloneHtml = resolve(out, 'atlas-combat.html');

await build({
  entryPoints: [resolve(root, 'src/combat/combat-app.js')],
  bundle: true,
  splitting: false,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outfile: standaloneJs,
  legalComments: 'none',
  logLevel: 'warning',
});

const inlinePayload = { version: 1, slots: {} };
try {
  const manifestRaw = await readFile(resolve(assetsSrc, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw);
  for (const [slot, cfg] of Object.entries(manifest?.slots ?? {})) {
    if (!cfg?.enabled || !cfg?.file) continue;
    try {
      const glbBuf = await readFile(resolve(assetsSrc, cfg.file));
      inlinePayload.slots[slot] = { ...cfg, base64: glbBuf.toString('base64') };
    } catch { /* Optional missing asset */ }
  }
} catch { /* Optional manifest */ }
const inlineJson = Object.keys(inlinePayload.slots).length > 0
  ? JSON.stringify(inlinePayload).replace(/<\//g, '<\\/')
  : '';
const inlineTag = inlineJson
  ? `\n  <script id="atlas-combat-inline-assets" type="application/json">${inlineJson}</script>`
  : '';

let html = await readFile(resolve(root, 'combat.html'), 'utf8');
const js = await readFile(standaloneJs, 'utf8');
const css = await readFile(standaloneCss, 'utf8');
html = html.replace(/\s*<link rel="stylesheet" href="\.\/combat-app\.css">/, () => `\n  <style>\n${css}\n  </style>`);
html = html.replace(/\s*<script type="module" src="\.\/combat-app\.js"><\/script>/, () => `${inlineTag}\n  <script type="module">\n${js}\n  </script>`);
const tmpHtml = resolve(out, 'atlas-combat.html.tmp');
await writeFile(tmpHtml, html, 'utf8');
await rename(tmpHtml, standaloneHtml);
await rm(standaloneJs, { force: true });
await rm(standaloneCss, { force: true });

const standaloneBytes = Buffer.byteLength(html);
process.stdout.write(JSON.stringify({
  status: 'PASS',
  webHtml: resolve(out, 'index.html'),
  jsBytes: jsStat.size,
  cssBytes: cssStat.size,
  outputs: Object.keys(webResult.metafile.outputs),
  standalone: standaloneHtml,
  standaloneBytes,
  inlineSlots: Object.keys(inlinePayload.slots),
  externalAssets: 0,
}, null, 2) + '\n');
