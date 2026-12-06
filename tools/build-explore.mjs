import { buildSync } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname, '..');
const outDir = resolve(root, 'dist/explore');
mkdirSync(outDir, { recursive: true });

const dataUrl = (absPath, mime) => `data:${mime};base64,${readFileSync(absPath).toString('base64')}`;
const glbDataUrl = (rel) => dataUrl(resolve(root, rel), 'model/gltf-binary');
const starshipData = glbDataUrl('assets/combat/starship-explorer.glb');
const shuttleData = glbDataUrl('assets/combat/elysanthem-shuttle.glb');
const stationData = glbDataUrl('assets/combat/atlas-station.glb');
const stargateData = glbDataUrl('assets/combat/ancient-stargate.glb');
const frigateData = glbDataUrl('assets/combat/escort-frigate.glb');
const colonyFleetData = glbDataUrl('assets/combat/colony-fleet.glb');
const outpostData = glbDataUrl('assets/combat/research-outpost.glb');
const colonyComplexData = glbDataUrl('assets/combat/colony-complex.glb');
const portDockArmData = glbDataUrl('assets/combat/port-dock-arm.glb');
const portBearingHubData = glbDataUrl('assets/combat/port-bearing-hub.glb');
const elysanthemData = glbDataUrl('assets/combat/elysanthem-habitat.glb');
const biosphereTerrainPayload = {
  color: dataUrl(resolve(root, 'assets/combat/biosphere-terrain-color.webp'), 'image/webp'),
  normal: dataUrl(resolve(root, 'assets/combat/biosphere-terrain-normal.webp'), 'image/webp'),
  rough: dataUrl(resolve(root, 'assets/combat/biosphere-terrain-rough.webp'), 'image/webp'),
};

const dracoDir = resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf');
const dracoDecoderPayload = {
  wrapperUrl: dataUrl(resolve(dracoDir, 'draco_wasm_wrapper.js'), 'application/javascript'),
  wasmUrl: dataUrl(resolve(dracoDir, 'draco_decoder.wasm'), 'application/wasm'),
};

const bundledJs = buildSync({
  entryPoints: [resolve(root, 'src/explore/explore-app.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
}).outputFiles[0].text;

const css = readFileSync(resolve(root, 'src/explore/explore.css'), 'utf8');
let html = readFileSync(resolve(root, 'explore.html'), 'utf8');

html = html
  .replace('<link rel="stylesheet" href="./src/explore/explore.css" />', () => `<style>${css}</style>`)
  .replace(
    '<script type="module" src="./src/explore/explore-app.js"></script>',
    () => `<script>window.__ATLAS_STARSHIP_URL__="${starshipData}";window.__ATLAS_LANDING_SHUTTLE_URL__="${shuttleData}";window.__ATLAS_STATION_URL__="${stationData}";window.__ATLAS_STARGATE_URL__="${stargateData}";window.__ATLAS_FRIGATE_URL__="${frigateData}";window.__ATLAS_COLONY_FLEET_URL__="${colonyFleetData}";window.__ATLAS_OUTPOST_URL__="${outpostData}";window.__ATLAS_COLONY_COMPLEX_URL__="${colonyComplexData}";window.__ATLAS_PORT_DOCK_ARM_URL__="${portDockArmData}";window.__ATLAS_PORT_BEARING_HUB_URL__="${portBearingHubData}";window.__ATLAS_ELYSANTHEM_URL__="${elysanthemData}";window.__ATLAS_BIOSPHERE_TERRAIN__=${JSON.stringify(biosphereTerrainPayload)};window.__ATLAS_DRACO_DECODER__=${JSON.stringify(dracoDecoderPayload)};</script>\n<script>${bundledJs}</script>`,
  );

const outFile = resolve(outDir, 'atlas-explore.html');
writeFileSync(outFile, html, 'utf8');
console.log(JSON.stringify({ status: 'PASS', outFile, bytes: Buffer.byteLength(html) }));
