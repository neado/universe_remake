// Component-only capture: node render-evidence.mjs <new-output-directory>
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
import {DYSON_RELAY,DYSON_RELAY_SHOTS,renderDysonRelay} from '../../../src/celestial-observers/dyson-relay-inner/index.js';
const out=process.argv[2];if(!out)throw Error('Supply an isolated capture output directory');
const w=1280,h=720;
globalThis.OffscreenCanvas??=function(width,height){return createCanvas(width,height);};
await mkdir(out,{recursive:true});
const records=[];
for(const v of DYSON_RELAY_SHOTS){
  const canvas=createCanvas(w,h);renderDysonRelay(canvas.getContext('2d'),{view:v.id});
  const bytes=canvas.toBuffer('image/webp',86), filename=v.id+'.webp';
  await writeFile(join(out,filename),bytes);
  records.push({id:v.id,filename,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
}
console.log(JSON.stringify({route:DYSON_RELAY.route,kind:'component render',resolution:[w,h],records},null,2));
