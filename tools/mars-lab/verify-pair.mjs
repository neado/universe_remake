// Verify that the standalone viewer is physically independent of any
// observational rasters and matches the generator used by the comparison lab.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { bake, width, height } from './terrain.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const [standalone,comparison]=process.argv.slice(2);
assert.ok(standalone && comparison,'Expected Mars-Pure.html and Mars-Lab.html');
function readPayloads(html){
  return [...html.matchAll(/<script type="application\/octet-stream" id="([a-z]+)">([a-zA-Z0-9+/=]+)<\/script>/g)];
}
const pureHTML=await readFile(resolve(standalone),'utf8');
const labHTML=await readFile(resolve(comparison),'utf8');
const solo=readPayloads(pureHTML),lab=readPayloads(labHTML);
assert.deepEqual(solo.map(r=>r[1]),['terrain']);
assert.deepEqual(lab.map(r=>r[1]),['terrain','viking','mola','hirise']);
assert.equal(solo[0][2]===lab[0][2],true,'Different synthetic inputs');
assert.ok(!/<img[^>]+src=["'](?:https?:|data:image)/.test(pureHTML));
const packed=Buffer.from(solo[0][2],'base64');
const raw=gunzipSync(packed);
const n=width*height;
assert.equal(raw.length,3*n);
const {data,stats}=bake();
let level=0,tone=0;
for(let i=0;i<n;i++){
  level+=raw.readInt8(n+i)*256+raw[i];
  tone=(tone+raw[2*n+i])%256;
  if(level!==((data[3*i]<<8)+data[3*i+1])||tone!==data[3*i+2])throw Error('Mismatch at '+i);
}
console.log(JSON.stringify({verifiedCells:n,packedBytes:packed.length,rawSHA256:digest(data),
  standaloneSHA256:digest(pureHTML),comparisonSHA256:digest(labHTML),stats},null,2));
