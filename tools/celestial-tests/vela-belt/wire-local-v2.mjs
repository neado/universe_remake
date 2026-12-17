// Apply once, only in an isolated integration checkout of 4f732aed.
import fs from 'node:fs';import{createHash}from'node:crypto';import{resolve}from'node:path';import assert from'node:assert/strict';
const dir=resolve(process.argv[2]||'.','src/explore');
function patch(file,sum,importLine,pairs){
 const name=resolve(dir,file);let raw=fs.readFileSync(name,'utf8');assert.equal(createHash('sha256').update(raw).digest('hex'),sum);
 for(const [a,b] of pairs){assert.equal(raw.split(a).length,2,'missing or ambiguous anchor: '+a);raw=raw.replace(a,()=>b);}return [name,importLine+'\n'+raw];
}
const star="scene.wonderMeshes.find(x=>x.spec.id==='vela-ns')?.mesh";
const patches=[
 patch('native-six-flight.js','64ea3159d3954179584d6fa6598702da03dbe1d7944d704337918b310738d457',"import {createNativeEffect as velaFilaments} from '../celestial-observers/vela-belt/native.mjs';",[
 ['const targets = new Map([',"const targets = new Map([\n  ['vela-belt',['vela-pulsar',velaFilaments,'激波冷却前缘',null]],"],
 ['let mounted = null;', 'let mounted = null; let velaArrival = null;'],
 ['const effect = config[1]({body: item.mesh, id, radius,',"const effect = velaArrival || config[1]({body: item.mesh, id, radius, pulsar:id==='vela-belt'?"+star+":undefined,"],
 ['mounted = effect;', 'velaArrival=null; mounted = effect;'],
 ['const wasOpen = open;', 'velaArrival?.dispose(); velaArrival=null; const wasOpen = open;'],
 ['study?.api?.sync?.();',"if(scope?.id==='vela-belt' && !open && !velaArrival) velaArrival = velaFilaments({body:scope.item.mesh,id:scope.id,radius:(scope.item.spec.innerR+scope.item.spec.outerR)/2,systemId:scope.systemId,route:'deep-approach:vela-belt',pulsar:"+star+"});\n    study?.api?.sync?.();"]]),
 patch('explore-scene.js','f3b808899fbfd74d2af1aa9c6c037e663bb8662fd13b548529257f000bb28e4c',"import {renderHeldVela} from '../celestial-observers/vela-belt/hold.mjs';",[['drawHeldArrMoonFrame(this)) return;', 'drawHeldArrMoonFrame(this) || renderHeldVela(this)) return;']])];
for(const [p,s] of patches)fs.writeFileSync(p,s);
