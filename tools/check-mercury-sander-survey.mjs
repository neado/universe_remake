import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runMercuryAssetWorker} from '../src/scene/mercury-pds-worker.js';
import {buildSanderSurvey} from '../src/scene/mercury-sander-study.js';
import {surveyTile,surveyMetadata} from '../src/scene/mercury-sander-tile.js';
import {MercuryThreadWorker} from './mercury-thread-worker.mjs';
globalThis.Worker=MercuryThreadWorker;
const elapsed=[];
for(let i=0;i<3;i++){
  const t0=performance.now();let last=t0,peak=0;
  const interval=setInterval(()=>{const now=performance.now();peak=Math.max(now-last,peak);last=now;},4);
  const packed=await runMercuryAssetWorker(async()=>surveyTile).promise;
  clearInterval(interval);
  for(const [key,sha] of [['world',surveyMetadata.terrainSHA256],['caloris',surveyMetadata.faceSHA256]]){
    assert.equal(createHash('sha256').update(new Uint8Array(packed[key])).digest('hex'),sha);
  }
  const modelT0=performance.now();
  const native=buildSanderSurvey(packed,surveyTile,surveyMetadata);
  const modelTime=(performance.now()-modelT0).toFixed(2);
  assert.equal(native.geometry.attributes.position.count,26832);
  assert.equal(native.geometry.index.count/3,53010);
  const pos=native.geometry.attributes.position;
  let min=Infinity,max=-Infinity;
  for(let j=0;j<pos.count;j++){
    min=Math.min(min,pos.getY(j));max=Math.max(max,pos.getY(j));
    assert.ok(native.geometry.attributes.normal.getY(j)>.40);
  }
  assert.ok(Math.abs(min+.2904)<.0001 && Math.abs(max-1.5902)<.0001);
  native.aim('oblique',1.55);assert.equal(native.camera.isPerspectiveCamera,true);
  const eye=native.camera.position.clone();
  native.aim('grazing',1.55);assert.notDeepEqual(eye,native.camera.position);
  native.aim('map',.72);assert.equal(native.camera.isOrthographicCamera,true);
  assert.ok(native.camera.top>native.camera.right);
  native.dispose();
  elapsed.push({workerMs:(performance.now()-t0).toFixed(1),max4msPulseGap:peak.toFixed(1),modelTime});
}
let started=false;
const ticket=runMercuryAssetWorker(async()=>{started=true;return surveyTile;});
ticket.abort();
await assert.rejects(ticket.promise,{name:'AbortError'});
assert.equal(started,false);
await assert.rejects(runMercuryAssetWorker(async()=>{throw new Error('404');}).promise,/404/);
const original=globalThis.Worker;
globalThis.Worker=class {constructor(){throw new Error('CSP worker-src');}};
try{
  let loadAttempted=false;
  await assert.rejects(runMercuryAssetWorker(async()=>{loadAttempted=true;return surveyTile;}).promise,/CSP/);
  assert.equal(loadAttempted,false);
}finally{globalThis.Worker=original;}
const main=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
assert.match(main,/state\.view === 'orbit' && !atlasWarpDrive\.isActive\(\)\s*&& scene\?\.data\?\.grandOrbit\?\.primary\?\.userData\?\.mercuryRelief === true/);
assert.match(main,/if\(mercurySanderOpening!==request \|\| !mayOpenMercurySanderSurvey\(\)\) return/);
assert.match(main,/mercurySanderSurvey\?\.close\(\)/);
assert.match(html,/id="orbit-mercury-sander-slot" hidden><button[^>]*id="orbit-mercury-sander-btn"[^>]*data-action="orbit-mercury-sander"/);
console.log(JSON.stringify({checks:'pass',payloadChars:surveyTile.reduce((s,t)=>s+t.encoded.length,0),workerAndMesh:elapsed},null,2));
