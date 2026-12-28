import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { makePhotorealMoonGlobe } from '../../src/scene/photoreal-solid-surface.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const sourcePath = resolve(root, 'src/scene/photoreal-solid-surface.js');
const templatePath = resolve(here, 'index.html');
const appPath = resolve(here, 'app.js');
const bakePath = resolve(here, 'bake.js');
const outputPath = process.argv[2] ? resolve(process.argv[2]) : null;

if (!outputPath || !/\.html$/i.test(outputPath) || outputPath.toLowerCase() === templatePath.toLowerCase())
  throw new Error('Usage: node tools/moon-lab/build.mjs <output.html> (choose a separate output file)');

const source = await readFile(sourcePath);
const revision = createHash('sha256').update(source).digest('hex').slice(0, 12);
if (!source.includes('sol-moon-lro-mineral-v43')) throw new Error('This comparison requires the V43 source.');
const template = await readFile(templatePath, 'utf8');
if (!template.includes('<!--LAB_APP-->')) throw new Error('index.html is missing <!--LAB_APP-->');

const bundleOptions = {
  bundle: true,
  write: false,
  minify: true,
  target: 'es2020',
  charset: 'utf8',
  format: 'iife',
  legalComments: 'inline',
  supported: { 'inline-script': false },
};
const [appBundle, workerBundle] = await Promise.all([
  build({ ...bundleOptions, entryPoints: [appPath], platform: 'browser' }),
  build({ ...bundleOptions, entryPoints: [bakePath], platform: 'browser' }),
]);

async function mapDataUri(fileName) {
  try {
    const bytes = await readFile(resolve(root, 'assets/gallery-moon', fileName));
    return `data:image/webp;base64,${bytes.toString('base64')}`;
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

// Precompute once for the offline viewer. --live forces the original CPU bake
// at page load and is also used for checking the two paths against each other.
async function precompute() {
  if (process.argv.includes('--live')) return null;
  const cacheArg = process.argv.find(a=>a.startsWith('--cache='));
  const cache = cacheArg && resolve(cacheArg.slice(8), `v43-${revision}-r${THREE.REVISION}.json`);
  if (cache) {
    try { return JSON.parse(await readFile(cache,'utf8')); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  const { mesh, uniforms } = makePhotorealMoonGlobe(THREE,1,{alignGalleryCamera:false});
  const tex = uniforms.uTopoTex.value;
  const pack = arr => gzipSync(Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength),{level:4}).toString('base64');
  const result = {
    vertex:mesh.material.vertexShader, fragment:mesh.material.fragmentShader,
    width:tex.image.width, height:tex.image.height, half:tex.type===THREE.HalfFloatType,
    topo:pack(tex.image.data), detail:pack(uniforms.uDetailTex.value.image.data),
  };
  if (cache) {
    await mkdir(dirname(cache),{recursive:true});
    await writeFile(cache,JSON.stringify(result));
  }
  return result;
}
const config = {
  precomputed: await precompute(),
  worker: workerBundle.outputFiles[0].text,
  maps: {
    'lroc-4096': await mapDataUri('lroc-4096.webp'),
    'lola-5760': await mapDataUri('lola-5760.webp'),
  },
  revision,
};
// Escape serialized data only. esbuild escapes closing script tags in JS literals.
const setup = `window.MOON_LAB=${JSON.stringify(config).replaceAll('<', '\\u003c')};`;
const product = template.replace('<!--LAB_APP-->', () =>
  `<script>${setup}<\/script>\n<script>${appBundle.outputFiles[0].text}<\/script>`);

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, product.replaceAll('\r\n', '\n'), 'utf8');
console.log(JSON.stringify({ outputPath, revision, mapAssets: Object.fromEntries(Object.entries(config.maps).map(([k, v]) => [k, Boolean(v)])) }));
