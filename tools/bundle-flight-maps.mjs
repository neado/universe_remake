import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { watershedMap } from '../src/scene/earth-watershed.js';
import { makeEarthCloudNoise } from '../src/scene/earth-cloud-model.js';
import { makeRelief } from '../src/scene/mars-entry-view.js';

// The ship physics and flight shader read identical bytes, regardless of
// whether we fetched them in time or regenerated them locally.
export async function flightMapBootstrap(out) {
  const textures=[watershedMap(), makeRelief(), makeEarthCloudNoise()];
  const data=Buffer.concat(textures.map(t=>Buffer.from(t.image.data)));
  textures.forEach(t=>t.dispose());
  const compressed=gzipSync(data,{level:4});
  const tag=createHash('sha256').update(compressed).digest('hex').slice(0,16);
  const path='assets/orbit/flight-'+tag+'.bin';
  await mkdir(resolve(out,'assets/orbit'),{recursive:true});
  await writeFile(resolve(out,path),compressed);
  // Fetch alongside the ESM bundle. Never delay launch if the connection is
  // slow, metered, file-based or lacks streaming decompression.
  return `<script>
    if (/^#(?:fly=|courtyard$)/.test(location.hash) && /^https?:$/.test(location.protocol) &&
        typeof DecompressionStream==='function' && !navigator.connection?.saveData) {
      fetch('./${path}',{priority:'low'}).then(r=>{
        if(!r.ok || !r.body)return;
        return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      }).then(bytes=>{
        if(bytes?.byteLength===${data.length} && !window.__flightMapsConsumed)
          window.__flightMapBytes=new Uint8Array(bytes);
      }).catch(()=>{});
    }
  </script>`;
}
