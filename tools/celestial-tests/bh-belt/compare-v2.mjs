// Diagnostic only. Never import legacy component frames into native proof.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {PNG}=createRequire(import.meta.url)('pngjs');
const [oldDir,newDir]=process.argv.slice(2);
assert(oldDir && newDir,'node compare-v2.mjs <old evidence> <new evidence>');
const sha=data=>createHash('sha256').update(data).digest('hex');
const frame=(dir,file)=>{
  const bytes=readFileSync(resolve(dir,file.file));
  assert.equal(file.sha256,sha(bytes));
  const {width,height,data}=PNG.sync.read(bytes);
  assert.deepEqual([width,height],[1440,900]);
  // Exclude the native-only title, Exit label and all footer controls.
  return data.subarray(width*4*180,width*4*580);
};
const original=JSON.parse(readFileSync(resolve(oldDir,'component.json'),'utf8'));
const native=JSON.parse(readFileSync(resolve(newDir,'native-proof.json'),'utf8'));
const matches=[3,5,6,7,8,11,12,13].map((id,i)=>{
  const a=original.steps[i],b=native.frames[id-1];
  const l=frame(oldDir,a),r=frame(newDir,b);
  let changed=0;
  for(let j=0;j<l.length;j+=4)if(l.readUInt32LE(j)!==r.readUInt32LE(j))changed++;
  return {standalone:a.file,game:b.file,standaloneArea:sha(l),gameArea:sha(r),changed};
});
console.log(JSON.stringify({kind:'historical-reference-only',roiXYWH:[0,180,1440,400],matches},null,2));
