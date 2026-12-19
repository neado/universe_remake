// Factory only: not GPU, not the game loop, not a substitute for the native timing run.
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {writeFileSync} from 'node:fs';
const inputs=await Promise.all(process.argv.slice(2).map(async dir=>{
 const T=await import(pathToFileURL(resolve(dir,'node_modules/three/build/three.module.js'))), api=await import(pathToFileURL(resolve(dir,'src/celestial-observers/bet-comet/native.mjs')));
 return {dir,T,create:api.createNativeEffect};})); const rows={};
function run({T,create}){global.gc();const body=new T.Group(),geo=[new T.IcosahedronGeometry(1,0),new T.PlaneGeometry(),new T.CylinderGeometry(),new T.CylinderGeometry()];
 for(const g of geo)body.add(new T.Mesh(g));
 const start=performance.now(),effect=create({id:'bet-comet',body,radius:5.8,systemId:'betelgeuse-supergiant',route:'deep-approach:bet-comet'});
 const mounted=performance.now(),t=new Float64Array(12);
 for(let i=0;i<12;i++){const a=performance.now();effect.toggle();const b=performance.now();t[i]=b-a;}
 const h=performance.now();for(let i=0;i<1000;i++)effect.update(.0167);const dt=performance.now()-h;
 const snap=effect.getReadout();effect.dispose();geo.forEach(g=>g.dispose());return {mountMs:mounted-start,toggleMs:Array.from(t),thousandUpdatesMs:dt,grains:snap.grains,ions:snap.ions};}
for(const inp of inputs){rows[inp.dir]=[];run(inp)}for(let j=0;j<10;j++){for(const inp of j%2?[...inputs].reverse():inputs)rows[inp.dir].push(run(inp));}
writeFileSync('scratch/factory-cpu.json',JSON.stringify({label:'V8 CPU only, not browser rendering or player latency',order:'one warm up/version; ten measured pairs alternating AB and BA; GC before each mount',rows},null,2));
