import { observationWorkerDefines } from './tools/bundle-observation-workers.mjs';
import { showcaseWorkerDefines } from './tools/bundle-showcase-worker.mjs';
import { marsFlightDefines } from './tools/bundle-mars-flight.mjs';
import { buildCrewMotion, buildGeminiMotion } from './tools/crew-motion.mjs';
import { build } from 'esbuild';
import { mkdir, readFile, writeFile, rm, rename } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname);
const out = resolve(root, 'dist');
const gemini = await buildGeminiMotion();
const jsPath = resolve(out, 'standalone-app.js');
const cssPath = resolve(out, 'standalone-app.css');
const htmlPath = resolve(out, 'atlas-drift.html');
await mkdir(out, { recursive: true });

await build({
  entryPoints: [resolve(root, 'src/main.js')],
  define: { ...await observationWorkerDefines(root), ...await showcaseWorkerDefines(root),
    ...await marsFlightDefines(root), __HAS_GEMINI__: String(Boolean(gemini)) },
  bundle: true,
  splitting: false,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outfile: jsPath,
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true
});

let html = await readFile(resolve(root, 'index.html'), 'utf8');
const js = await readFile(jsPath, 'utf8');
const css = await readFile(cssPath, 'utf8');

// 内联深空探索同源白玉星门 GLB（80.9 KB）与 Draco 解码器至 JSON 数据块，离线单文件保持 0 外部资产依赖
const toDataUrl = async (absPath, mime) => `data:${mime};base64,${(await readFile(absPath)).toString('base64')}`;
const inlineAssets = {
  stationUrl: await toDataUrl(resolve(root, 'assets/combat/atlas-station.glb'), 'model/gltf-binary'),
  stargateUrl: await toDataUrl(resolve(root, 'assets/combat/ancient-stargate.glb'), 'model/gltf-binary'),
  // Ground assets are authored Blender/rigged exports. They remain inline so
  // the standalone file keeps working when opened directly from disk.
  evaGroundUrl: 'data:model/gltf-binary;base64,' + (await buildCrewMotion()).toString('base64'),
  geminiUrl: gemini && 'data:model/gltf-binary;base64,' + gemini.toString('base64'),
  futureCourtyardUrl: await toDataUrl(resolve(root, 'assets/combat/future-courtyard.glb'), 'model/gltf-binary'),
  dracoDecoder: {
    wrapperUrl: await toDataUrl(resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js'), 'application/javascript'),
    wasmUrl: await toDataUrl(resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm'), 'application/wasm'),
  },
};
const bootstrapInlineAssets = `(function(){var e=document.getElementById('atlas-inline-assets');if(!e)return;try{var d=JSON.parse(e.textContent||'{}');if(d.stationUrl)window.__ATLAS_STATION_URL__=d.stationUrl;if(d.stargateUrl)window.__ATLAS_STARGATE_URL__=d.stargateUrl;if(d.geminiUrl)window.__ATLAS_GEMINI_URL__=d.geminiUrl;if(d.evaGroundUrl)window.__ATLAS_EVA_GROUND_URL__=d.evaGroundUrl;if(d.futureCourtyardUrl)window.__ATLAS_FUTURE_COURTYARD_URL__=d.futureCourtyardUrl;if(d.dracoDecoder)window.__ATLAS_DRACO_DECODER__=d.dracoDecoder;e.textContent='';}catch(_){}})();`;

if (!html.includes('id="web-style"') || !html.includes('id="web-entry"')) throw new Error('Missing offline entry markers');
html = html.replace(/<script id="web-style">[\s\S]*?<\/script>/, () => `<style>\n${css}\n  </style>`);
html = html.replace(
  /\s*<script type="module" id="web-entry">[\s\S]*?<\/script>/,
  () => `\n  <script id="atlas-inline-assets" type="application/json">${JSON.stringify(inlineAssets)}</script>\n  <script>${bootstrapInlineAssets}</script>\n  <script type="module">\n${js}\n  </script>`,
);
const tmpHtmlPath = resolve(out, 'atlas-drift.html.tmp');
await writeFile(tmpHtmlPath, html, 'utf8');
await rename(tmpHtmlPath, htmlPath);
await rm(jsPath, { force: true });
await rm(cssPath, { force: true });
const bytes = Buffer.byteLength(html);
process.stdout.write(JSON.stringify({ status: 'PASS', standalone: htmlPath, bytes, externalAssets: 0 }, null, 2) + '\n');
