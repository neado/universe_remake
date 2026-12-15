import * as T from 'three';
import { ExploreScene } from '../../src/explore/explore-scene.js';
import { ExpeditionLedger } from '../../src/expedition-ledger.js';
import { trackVariants } from './variants.mjs';
const send=(result,error)=>parent.postMessage({result,error},location.origin);
const mark=status=>{document.querySelector('output').textContent=status;parent.postMessage({status},location.origin);};
const now=performance.now.bind(performance), sleep=ms=>new Promise(r=>setTimeout(r,ms)), tick=()=>new Promise(r=>requestAnimationFrame(r));
let renderer, random=7427389;
Math.random=()=>((random=Math.imul(1664525,random)+1013904223>>>0)/4294967296);
try{
 const assets=await (await fetch('/assets.json')).json();
 window.__ATLAS_RING_TERRAIN__=assets.ringTerrain;window.__ATLAS_DRACO_DECODER__=assets.dracoDecoder;
 const canvas=document.querySelector('canvas');
 renderer=new T.WebGLRenderer({canvas,antialias:true});
 const gl=renderer.getContext(), monitor=trackVariants(gl,renderer);
 const scene=new ExploreScene(canvas,{...assets,renderer,initialSystemId:'imperial-core',ledger:new ExpeditionLedger({storage:null})});
 mark('加载真实母港');
 for(let i=0;!scene.cityStats||scene.carrierPending;i++){
   if(i>1400||scene.homeportCityFailed)throw Error('City or carrier load not ready');
   await sleep(30);
 }
 scene.setQualityMode('high');
 renderer.setPixelRatio(1);renderer.setSize(896,504,false);
 scene.composer.setPixelRatio(1);scene.composer.setSize(896,504);scene.bloomPass.setSize(448,252);
 scene.camera.aspect=16/9; scene.camera.updateProjectionMatrix();
 scene.clock.getDelta=()=>0;scene.clock.elapsedTime=120;
 monitor.phase('opening');await tick();const start=now();scene.update({});const open=now()-start;
 scene.skipOpening();
 if(!scene.prepareHomeportArrival()||!scene.launchHomeportArrival())throw Error('No guided approach');
 const r=renderer.render,c=scene.composer,cm=c.render, times=[];
 const first=scene.skyLayer;
 const afterOpening=first?.item?.spec.id ?? null;
 const stateLog=[];
 let paid=0;
 if(afterOpening==='imp-ecum')first.root.traverse(o=>o.material?.addEventListener('dispose',()=>paid++));

 for(const [name,target] of [['outer',3.2],['shield',14.5],['district',23.5],['berth',31]]){
   mark('取样 '+name);
   renderer.render=()=>{};c.render=()=>{};
   let n=0;
   while(scene.homeportArrival.t<target-1e-9){
      scene.clock.getDelta=()=>Math.min(.15,target-scene.homeportArrival.t);
      scene.clock.elapsedTime+=scene.clock.getDelta();
      scene.update({});
      if(++n>250)throw Error('Invalid corridor');
   }
   scene.clock.getDelta=()=>0;
   scene.update({});scene.update({});
   renderer.render=r;c.render=cm;
   monitor.phase(name);
   await tick();
   if(document.hidden || gl.isContextLost())throw Error('Graphics context not observable');
   const time=now();scene.update({});times.push([name,Math.round(now()-time),scene.ringLodState?.tier]);
   const active=scene.skyLayer;
   stateLog.push({name,item:active?.item?.spec.id??null,preserved:active===first,
      drawable:active?.root.visible??null,statusEffect:scene.getStatus().skyEffect,
      matchesInPlanet:active?.item.mesh.children.filter(o=>o.name==='sky-pass-imp-ecum').length??0,paid});

 }
 const collected=monitor.report();
 // Preserve raw features only for each duplicated group. Full source bytes
 // stay in the local renderer; the saved result is small and actionable.
 const ids=new Set(collected.duplicates.flatMap(g=>g.map(p=>p.id)));
 const features=collected.variants.filter(x=>ids.has(x.id));
 const variantCounts=collected.variants.filter(v=>v.firstStage).reduce((all,v)=>{
   const key=v.firstStage+':'+(v.first?.split(' · ')[1]??'(unlabelled)');
   all[key]=(all[key]??0)+1;return all;
 },{});
 const {variants,...counts}=collected;
 if(!counts.total||!counts.used)throw Error('No actual programs recorded');
 const outer=stateLog[0], shield=stateLog[1];
 if(afterOpening!=='imp-ecum' || !outer.preserved || outer.drawable || outer.statusEffect!==null ||
   !shield.preserved || !shield.drawable || shield.matchesInPlanet!==1 || shield.statusEffect!=='imp-ecum' ||
   shield.paid!==0 || counts.duplicates.some(g=>g.some(o=>o.first.includes('sky-pass-imp-ecum'))))
    throw Error('Aurora retention state/program invariant failed: '+JSON.stringify({afterOpening,stateLog}));
 send({...counts,times,open,features,variantCounts,afterOpening,stateLog});
}catch(e){send(null,String(e.stack||e));}
finally{renderer?.dispose();renderer?.forceContextLoss();}
