// Rebuild the actual deliverable plates in an isolated output directory.
import { mkdir, writeFile,readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
import {DYSON_RELAY,DYSON_RELAY_SHOTS,renderDysonRelay} from '../../../src/celestial-observers/dyson-relay-inner/index.js';
const out=process.argv[2];if(!out)throw Error('Supply an isolated capture output directory');
const w=1280,h=720;
globalThis.OffscreenCanvas??=function(width,height){return createCanvas(width,height);};
await mkdir(out,{recursive:true});
const records=[];
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const proofURL=new URL('../../../docs/celestial/dyson-relay-inner/evidence/arrival.webp',import.meta.url);
const old=await readFile(proofURL);
if(sha256(old)!=='99df5720446c614417e64c2b34f47784e2d2d54e4da94878eb7064f125a990ec')throw Error('Original proof has changed');
for(const v of [...DYSON_RELAY_SHOTS,{id:'arrival',referenceFraming:true}]){
  const canvas=createCanvas(w,h);renderDysonRelay(canvas.getContext('2d'),{view:v.id,referenceFraming:v.referenceFraming});
  const id=v.referenceFraming?'same-camera':v.id,bytes=canvas.toBuffer('image/webp',86),filename=id+'.webp';
  await writeFile(join(out,filename),bytes);
  records.push({id,filename,sha256:sha256(bytes),bytes:bytes.length});
}
// Separate comparison sheet, not another original or another camera angle.
const sheet=createCanvas(960,216),ctx=sheet.getContext('2d');
ctx.fillStyle='#090c14';ctx.fillRect(0,0,960,216);ctx.fillStyle='#f6f2ed';ctx.font='12px monospace';
ctx.imageSmoothingQuality='high';
for(const [i,label] of ['01   OLD / COMPONENT','02   SAME CAMERA / NEW MATERIAL','03   NEW / REFRAMED'].entries()){
  const bytes=i===0?old:await readFile(join(out,i===1?'same-camera.webp':'arrival.webp'));
  ctx.drawImage(await loadImage(bytes),320*i,0,320,180);
  ctx.fillText(label,320*i+9,202);
}
const sheetBytes=sheet.toBuffer('image/webp',93);
await writeFile(join(out,'compare.webp'),sheetBytes);
console.log(JSON.stringify({route:DYSON_RELAY.route,kind:'component render only, schematic fiction',
  resolution:[w,h],records,comparison:{filename:'compare.webp',scale:.25,sha256:sha256(sheetBytes)},
  sourceSHA256:sha256(await readFile(new URL('../../../src/celestial-observers/dyson-relay-inner/index.js',import.meta.url))),
  backend:'@napi-rs/canvas '+require('@napi-rs/canvas/package.json').version},null,2));
