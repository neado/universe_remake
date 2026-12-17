import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
import {createDysonRelayObserver,DYSON_RELAY,DYSON_RELAY_SHOTS} from '../../../src/celestial-observers/dyson-relay-inner/index.js';
let newSurfaces=0;
globalThis.OffscreenCanvas=function(w,h){newSurfaces++;return createCanvas(w,h);};
const canvas=createCanvas(1280,720), c=canvas.getContext('2d');
const obs=createDysonRelayObserver();
obs.enter(DYSON_RELAY.route,null);
const digest=()=>createHash('sha256').update(c.getImageData(0,0,1280,720).data).digest('hex');
function time(view,phase=0,retained=false){
  const t=performance.now();obs.observe(c,{view,phase,retained});return +(performance.now()-t).toFixed(2);
}
const coldByView={};
for(const v of DYSON_RELAY_SHOTS)coldByView[v.id]=time(v.id);
time('transit');
const untouched=digest(), n=newSurfaces;
const cached=Array.from({length:17},()=>time('transit'));
time("transit",0,true);
const idle=Array.from({length:17},()=>time("transit",0,true));
const moved=Array.from({length:40},(_,i)=>time('transit',(i+1)/40));
assert.notEqual(digest(),untouched);time('transit',0);assert.equal(digest(),untouched);
assert.equal(n,newSurfaces);
const stats=a=>{
  const sorted=[...a].sort((a,b)=>a-b);
  return {ms:a,median:sorted[Math.floor(a.length*.5)],p95:sorted[Math.ceil(a.length*.95)-1]};
};
obs.exit();
console.log(JSON.stringify({node:process.version,description:'Isolated Canvas CPU submission only; no game FPS or native GPU claim.',
  size:[1280,720],coldByView,staticHit:stats(cached),retainedIdle:stats(idle),movingCollector:stats(moved),scrubCanvasAllocations:newSurfaces-n,
  returnedPixelsIdentical:true,serviceGoalsMs:{coldMax:1300,cachedMedian:8,retainedMedian:.1,phaseMedian:30}},null,2));
