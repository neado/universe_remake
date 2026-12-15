import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { MercuryThreadWorker } from './mercury-thread-worker.mjs';
import { MERCURY_HEIGHT_RGBA,MERCURY_TEXTURE_DELTA } from '../src/scene/mercury-pds-data.js';
import { MERCURY_REGION_RGBA } from '../src/scene/mercury-pds-caloris.js';
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
const ref=['d401b6a1da7e7bf83b22b49bb1d60912a0fdb3e6286958046055260d3cf9fa27','4626ef9bc7eb67ed93d5b9ac4420d9808e6443d54ef557a7d520ad57e50e3943'];
for(const name of ['dist/app.js','dist/atlas-drift.html']) {
 const js=await readFile(new URL('../'+name,import.meta.url),'utf8');
 const match=js.match(/"([(])"\+([$_a-zA-Z][$_a-zA-Z\d]*)\.toString\(\)\+"\)\(\);"/);
 assert(match,'built Mercury worker Blob not found: rebuild both output modes before testing');
 const workerFun=match[2];
 const start=js.indexOf('function '+workerFun+'(){');
 assert(start>=0);
 let depth=0, opened=false, end=-1;
 for(let i=start;i<js.length;i++){
  if(js[i]==='{'){depth++;opened=true;}else if(js[i]==='}'){depth--;if(opened && depth===0){end=i+1;break;}}
 }
 assert(end>start);
 // These isolated functions contain no brace-string escapes other than
 // ordinary object bodies; the minified Blob must execute with no app globals.
 const url=URL.createObjectURL(new Blob(['('+js.slice(start,end)+')();'],{type:'text/javascript'}));
 const started=performance.now(),gaps=[];
 let previous=started;
 const ticker=setInterval(()=>{let now=performance.now();gaps.push(now-previous);previous=now;},4);
 let worker,timer;
 try {
  const out=await new Promise((resolve,reject)=>{
   worker=new MercuryThreadWorker(url);
   timer=setTimeout(()=>reject(new Error('compiled Worker test timed out')),18000);
   worker.onerror=()=>reject(new Error('compiled Worker threw without exports'));
   worker.onmessage=({data})=>{
    if(data?.error) reject(new Error(data.error));else if(data?.ready){
      worker.postMessage([{width:1024,height:512,encoded:MERCURY_HEIGHT_RGBA,delta:MERCURY_TEXTURE_DELTA},
        {width:1024,height:768,encoded:MERCURY_REGION_RGBA,delta:true}]);
    } else resolve(data);
   };
  });
  gaps.push(performance.now()-previous);
  assert.deepEqual([hash(out.world),hash(out.caloris)],ref);
  console.log(JSON.stringify({file:name,exactCompiledWorker:true,transferBytes:out.world.byteLength+out.caloris.byteLength,wallMs:Math.round(performance.now()-started),worstHeartbeatMs:Math.round(Math.max(...gaps))}));
 } finally {
  clearInterval(ticker);clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url);
 }
}

