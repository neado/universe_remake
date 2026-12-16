// Local component-only frame capture. Run with Node and @napi-rs/canvas installed.
// Usage: node render-evidence.mjs /path/to/new-output-dir [view-id]
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { ACEN_III, ACEN_III_VIEWS, renderAcenIII, resolveAcenIIIView } from '../../../src/celestial-observers/acen-iii/index.js';

const destination=process.argv[2];
if(!destination) throw new Error('Supply a separate destination for component evidence');
const selection=process.argv[3]?[resolveAcenIIIView(process.argv[3])]:ACEN_III_VIEWS;
const width=1280,height=720;
globalThis.OffscreenCanvas ??= function(width,height){return createCanvas(width,height);};
await mkdir(destination,{recursive:true});
const evidence=[];
for(const view of selection){
  const canvas=createCanvas(width,height);
  renderAcenIII(canvas.getContext('2d'),{view:view.id});
  const encoded=canvas.toBuffer('image/webp', 91);
  const filename=view.id+'.webp';
  const sha256=createHash('sha256').update(encoded).digest('hex');
  await writeFile(join(destination,filename),encoded);
  evidence.push({filename,sha256,view:view.id,width,height});
}
console.log(JSON.stringify({target:ACEN_III.id,route:ACEN_III.route,kind:'component render',evidence},null,2));
