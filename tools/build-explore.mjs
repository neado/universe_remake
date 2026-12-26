import {bakeVelaFront,tagID as velaFrontTag} from './bake-vela-front.mjs';
import { buildSync } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { bakeRingTerrain } from '../src/explore/ring-biosphere-layout.js';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname, '..');
const outDir = resolve(root, 'dist/explore');
mkdirSync(outDir, { recursive: true });

const dataUrl = (absPath, mime) => `data:${mime};base64,${readFileSync(absPath).toString('base64')}`;
const glbDataUrl = (rel) => dataUrl(resolve(root, rel), 'model/gltf-binary');
const inlineAssets = {
  ringTerrain: bakeRingTerrain().map(pixels => deflateSync(pixels).toString('base64')),
  starshipUrl: glbDataUrl('assets/combat/starship-explorer.glb'),
  shuttleUrl: glbDataUrl('assets/combat/elysanthem-shuttle.glb'),
  stationUrl: glbDataUrl('assets/combat/atlas-station.glb'),
  stargateUrl: glbDataUrl('assets/combat/ancient-stargate.glb'),
  frigateUrl: glbDataUrl('assets/combat/escort-frigate.glb'),
  colonyFleetUrl: glbDataUrl('assets/combat/colony-fleet.glb'),
  outpostUrl: glbDataUrl('assets/combat/research-outpost.glb'),
  colonyComplexUrl: glbDataUrl('assets/combat/colony-complex.glb'),
  elysanthemUrl: glbDataUrl('assets/combat/elysanthem-habitat.glb'),
  dracoDecoder: {
    wrapperUrl: dataUrl(resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js'), 'application/javascript'),
    wasmUrl: dataUrl(resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm'), 'application/wasm'),
  },
};

const kepIceWorker = buildSync({
  entryPoints: [resolve(root, 'src/celestial-observers/kep-gas-moon/ice.mjs')],
  bundle: true, minify: true, format: 'iife', write: false,
}).outputFiles[0].text;
const bundledJs = buildSync({
  define: { __KEP_NATIVE_ICE_WORKER__: JSON.stringify(kepIceWorker) },
  entryPoints: [resolve(root, 'src/explore/explore-app.js')],
  loader: { '.webp': 'dataurl' },
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
}).outputFiles[0].text;

const css = readFileSync(resolve(root, 'src/explore/explore.css'), 'utf8');
let html = readFileSync(resolve(root, 'explore.html'), 'utf8');

// 将 9MB+ Base64 内联资产放入 application/json 数据标签而非可执行 JS，避免浏览器 JS 词法解析器长时间阻塞主线程
const bootstrapInlineAssets = `
(function(){
  var el = document.getElementById('atlas-inline-assets');
  if (!el) return;
  try {
    var d = JSON.parse(el.textContent || '{}');
    window.__ATLAS_STARSHIP_URL__ = d.starshipUrl;
    window.__ATLAS_LANDING_SHUTTLE_URL__ = d.shuttleUrl;
    window.__ATLAS_STATION_URL__ = d.stationUrl;
    window.__ATLAS_STARGATE_URL__ = d.stargateUrl;
    window.__ATLAS_FRIGATE_URL__ = d.frigateUrl;
    window.__ATLAS_COLONY_FLEET_URL__ = d.colonyFleetUrl;
    window.__ATLAS_OUTPOST_URL__ = d.outpostUrl;
    window.__ATLAS_COLONY_COMPLEX_URL__ = d.colonyComplexUrl;
    window.__ATLAS_RING_TERRAIN__ = d.ringTerrain;
    window.__ATLAS_ELYSANTHEM_URL__ = d.elysanthemUrl;
    window.__ATLAS_DRACO_DECODER__ = d.dracoDecoder;
    el.textContent = '';
  } catch (e) {}
})();
`;

html = html
  .replace('<link rel="stylesheet" href="./src/explore/explore.css" />', () => `<style>${css}</style>`)
  .replace(
    '<script type="module" src="./src/explore/explore-app.js"></script>',
    () => `<script type="application/octet-stream" id="${velaFrontTag}">${bakeVelaFront()}</script>\n<script id="atlas-inline-assets" type="application/json">${JSON.stringify(inlineAssets)}</script>\n<script>${bootstrapInlineAssets}</script>\n<script defer>${bundledJs}</script>`,
  );

const outFile = resolve(outDir, 'atlas-explore.html');
writeFileSync(outFile, html, 'utf8');
console.log(JSON.stringify({ status: 'PASS', outFile, bytes: Buffer.byteLength(html) }));
