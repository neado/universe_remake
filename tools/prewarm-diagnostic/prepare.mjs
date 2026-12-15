import * as T from 'three';
import { recordGL } from './track-gl.mjs';
import { ExploreScene } from '../../src/explore/explore-scene.js';
import { ExpeditionLedger } from '../../src/expedition-ledger.js';

const params=new URL(location.href).searchParams;
const view=params.get('view')==='narrow'?'narrow':'wide';
const variant=location.pathname==='/before.html'?'before':'after';
const [w,h]=view==='narrow'?[504,896]:[896,504];
const time=performance.now.bind(performance);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tick=()=>new Promise(r=>requestAnimationFrame(r));
const send=body=>parent.postMessage({variant,view,run:params.get('run'),...body},location.origin);
const mark=text=>{document.querySelector('output').textContent=text;send({status:text});};
const rounded=v=>+v.toFixed(3);
let random=7427389;
Math.random=()=>((random=Math.imul(1664525,random)+1013904223>>>0)/4294967296);
let profiler,renderer;
const long=[];
try{profiler=new PerformanceObserver(list=>{for(const e of list.getEntries()) if(long.length<120)long.push([rounded(e.startTime),rounded(e.duration)]);});profiler.observe({type:'longtask',buffered:true});}catch{}
const initial=time();
try{
  const data=await fetch('/assets.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Missing pinned asset build');return r.json();});
  window.__ATLAS_RING_TERRAIN__=data.ringTerrain;
  window.__ATLAS_DRACO_DECODER__=data.dracoDecoder;
  const canvas=document.querySelector('canvas');
  renderer=new T.WebGLRenderer({canvas,antialias:true});
  const gl=renderer.getContext();
  const record=recordGL(gl,time);
  if(record.apiCount<20)throw Error('GL profiling wrappers unavailable');
  // Isolated A/B to determine whether log checks cause the wait or just
  // observe a pending driver link. Never turn this off in the game.
  const checkShaderErrors=true;
  renderer.debug.checkShaderErrors=checkShaderErrors;
  let currentCall='outside draw';
  const ownDraw=renderer.renderBufferDirect;
  record.setLabel(()=>currentCall);
  renderer.renderBufferDirect=function(camera,target,geo,material,object,group){
    const previous=currentCall;
    currentCall=[object.name||object.parent?.name||object.type,material.name||material.type,geo.type].join(' · ');
    try{return ownDraw.call(renderer,camera,target,geo,material,object,group);}
    finally{currentCall=previous;}
  };
  record.start();
  const scene=new ExploreScene(canvas,{...data,renderer,initialSystemId:'imperial-core',ledger:new ExpeditionLedger({storage:null})});
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const backend=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const ext=null; // No added GPU queries during synchrony attribution.
  mark('场景加载');
  for(let n=0;!scene.cityStats || scene.carrierPending;n++){
    if(scene.homeportCityFailed || n>1400)throw Error('City / carrier failed to become ready');
    await sleep(30);
  }
  await sleep(155);
  const prep=rounded(time()-initial), prepGL=record.stop();
  scene.setQualityMode('high');
  renderer.setPixelRatio(1);
  renderer.setSize(w,h,false);
  scene.composer.setPixelRatio(1);
  scene.composer.setSize(w,h);
  scene.bloomPass.setSize(Math.floor(w/2),Math.floor(h/2));
  scene.camera.aspect=w/h;
  scene.camera.updateProjectionMatrix();
  const c=scene.composer;
  const draw=renderer.render, compose=c.render;
  renderer.info.autoReset=false;
  const noRender=avoid=>{renderer.render=avoid?()=>{}:draw;c.render=avoid?()=>{}:compose;};
  scene.clock.getDelta=()=>0;
  scene.clock.elapsedTime=120;
  function update(dt){
    scene.clock.getDelta=()=>dt;scene.clock.elapsedTime+=dt;
    const start=time();scene.update({});return rounded(time()-start);
  }
  // Record the normal opening draw before the rehearsed route. Both sides
  // skip opening the same way after these first two real scene presentations.
  const opening=[];
  for(let i=0;i<2;i++){
    await tick();
    record.start();
    const start=time();
    const submit=update(1/60);gl.finish();
    opening.push({submit,wall:rounded(time()-start),methods:record.stop()});
  }
  scene.skipOpening();
  if(!scene.prepareHomeportArrival() || !scene.launchHomeportArrival())throw Error('No real approach');
  const departure=time();
  const ahead={mode:variant==='after'?'meso-only':'none',started:false,done:false};
  const stats=[];
  for(const at of [3.2,14.5,23.5,31]){
    mark('固定机位 '+at+' s');
    noRender(true);
    let j=0;
    while(scene.homeportArrival.t < at-1e-9) {
      update(Math.min(.15,at-scene.homeportArrival.t));
      if(++j>300)throw Error('Approach state failed to reach '+at);
    }
    const setup=Array.from({length:12},()=>update(0));
    noRender(false);
    const pose=[...scene.camera.position.toArray(),...scene.camera.quaternion.toArray(),scene.camera.fov].map(rounded);
    const samples=[];
    let prev;
    for(let i=0;i<3;i++){
      const raf=await tick();
      if(document.hidden)throw Error('Browser became hidden during sampling; do not compare');
      if(gl.isContextLost() || scene._webglContextLost)throw Error('Graphics context lost');
      gl.finish();
      renderer.info.reset();
      const query=ext?gl.createQuery():null;
      if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      record.start();
      const submit=update(0), beforeFence=time();
      if(query)gl.endQuery(ext.TIME_ELAPSED_EXT);
      gl.finish();
      const fence=rounded(time()-beforeFence), methods=record.stop();
      let elapsedGpu=null;
      if(query) {
        if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT))
          elapsedGpu=rounded(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
        gl.deleteQuery(query);
      }
      const {calls,triangles}=renderer.info.render;
      if(calls<12 || triangles<10000)throw Error('Real scene not drawn at '+at);
      samples.push({i,raf:prev===undefined?null:rounded(raf-prev),submit,fence,total:rounded(submit+fence),gpu:elapsedGpu,calls,triangles,methods});
      prev=raf;
    }
    stats.push({at,pose,lod:scene.ringLodState?.tier,setup,samples,journeyWall:rounded(time()-departure)});
    if(at===3.2){
      // Same next-frame opportunity in both arms; no readiness gate or
      // deliberate extra spin time. Match the actual linear composer target.
      await tick();
      if(variant==='after'){
        const group=scene.cityStats.mesoGroup;
        const savedTarget=renderer.getRenderTarget(), start=time();
        ahead.started=true;ahead.programsBefore=renderer.info.programs.length;
        record.start();
        try{
          renderer.setRenderTarget(c.readBuffer);
          renderer.compileAsync(group,scene.camera,scene.scene).then(()=>{
            ahead.done=true;ahead.promiseMs=rounded(time()-start);
          },error=>{ahead.error=String(error);});
        }finally{
          renderer.setRenderTarget(savedTarget);
          ahead.synchronousMs=rounded(time()-start);ahead.synchronousGL=record.stop();
          ahead.programsAfter=renderer.info.programs.length;
        }
      }
    }
  }
  await sleep(20);
  send({result:{variant,view,w,h,dpr:renderer.getPixelRatio(),quality:scene.qualityMode,
    backend,checkShaderErrors,gpuTimer:!!ext,prep,prepGL,opening,ahead,totalSinceOpen:rounded(time()-initial),apiCount:record.apiCount,hasParallel:!!gl.getExtension('KHR_parallel_shader_compile'),stats,long}});
  mark('完成');
}catch(error){send({error:String(error?.stack||error).slice(0,900)});}
finally{profiler?.disconnect();renderer?.dispose();renderer?.forceContextLoss();}
