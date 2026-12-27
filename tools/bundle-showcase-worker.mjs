import { build } from 'esbuild';
import { resolve } from 'node:path';

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { bakeShowcaseSurface } from '../src/scene/showcase-worker.js';

// Bake once per source revision. Keep the standalone HTML independent of
// external requests and use the same worker if the web asset is missing.
async function buildOrbitAsset(out, source, id) {
  const revision = createHash('sha256').update(source).digest('hex').slice(0,16);
  const folder = resolve(out, 'assets/orbit');
  const path = 'assets/orbit/' + id + '.bin';
  const file = resolve(out, path);
  const meta = resolve(folder, id + '.json');
  try {
    const cached = JSON.parse(await readFile(meta, 'utf8'));
    if (cached.revision === revision && cached.digest === createHash('sha256').update(await readFile(file)).digest('hex')) return cached;
  } catch { /* First build or invalid cache. */ }
  const {topo, detail, ...surface} = bakeShowcaseSurface(id);
  const raw = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const data = Buffer.concat([raw(topo.data), raw(detail.data)]);
  const describe = ({width,height,type}) => ({width,height,type});
  const record = { revision, path, digest:createHash('sha256').update(data).digest('hex'),
    surface: {...surface, topo:describe(topo), detail:describe(detail)} };
  await mkdir(folder, {recursive:true});
  await writeFile(file, data);
  await writeFile(meta, JSON.stringify(record));
  return record;
}

export async function showcaseWorkerDefines(root, out) {
  const bundle = await build({
    entryPoints: [resolve(root, 'src/scene/showcase-worker.js')],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2020',
    legalComments: 'none',
  });
  const source = bundle.outputFiles[0].text;
  const assets = {};
  if (out) {
    for (const id of ['moon', 'mars']) assets[id] = await buildOrbitAsset(out, source, id);
  }
  return { __SHOWCASE_WORKER__: JSON.stringify(source), __SHOWCASE_ASSETS__: JSON.stringify(assets) };
}
