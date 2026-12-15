import * as THREE from 'three';
import { ANGLES, DISCLOSURE, SOURCES, STOPS, SAMPLE_RADII, RINGS, ENCKE, sample, depthAt, phaseAt, transmission } from './model.js';
import { createSaturnOccultationInstrument } from './instrument.js';

const $=id=>document.getElementById(id);
const els=Object.fromEntries(['stage','fallback-map','aperture','capability','phase','region','flux','tau','distance','elevation','high','grazing','play','disclosure','uvis','rings','archive','stops'].map(k=>[k,$(k)]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
els.disclosure.textContent=DISCLOSURE;
els.uvis.href=SOURCES.instrument;
els.rings.href=SOURCES.boundaries;
els.archive.href=SOURCES.data;
const rig=createSaturnOccultationInstrument();
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x060d19);
scene.add(rig.root);
const camera=new THREE.PerspectiveCamera(58,1,.05,180);
let renderer;
function fallback(){
  renderer?.dispose();
  renderer?.domElement.remove();
  renderer=null;
  els['fallback-map'].hidden=false;
  els.capability.textContent='此浏览器未启用三维显示。二维环带和光变读数仍可操作。';
}
try {
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio||1));
  renderer.domElement.setAttribute('aria-label','可操作三维土星环扇面');
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();draw();});
  els.stage.prepend(renderer.domElement);
  els.capability.textContent='拖动测点，看看星光穿过环缝时如何恢复。未连接任何实测设备。';
} catch {
  fallback();
}
let mode='high',playing=false,previous=0,raf=0,needsStageResize=true;
const reading=()=>rig.readout;
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
function screen(can) {
  const rect=can.getBoundingClientRect();
  const w=Math.max(4,Math.round(rect.width)),h=Math.max(4,Math.round(rect.height)),d=Math.min(2,devicePixelRatio||1);
  if(can.width!==Math.round(w*d)||can.height!==Math.round(h*d)){can.width=Math.round(w*d);can.height=Math.round(h*d);}
  const ctx=can.getContext('2d');ctx.setTransform(d,0,0,d,0,0);
  return {ctx,w,h};
}
const orderedColors={c:'#638b9f',b:'#bd8d57',cassini:'#5f605a',a:'#6babae',roche:'#293c52',f:'#ac9f79'};
function chart(){
  const {ctx,w,h}=screen(els.aperture),pad=16,x0=pad,y0=h-19,ww=w-pad*2,hh=h-38;
  ctx.fillStyle='#08141e';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#31475a';
  for(let i=0;i<=4;i++){
    const y=y0-hh*i/4;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x0+ww,y);ctx.stroke();
  }
  const lines=mode==='grazing'?[['high','#bc8f66'],['grazing','#9afcec']]:[['high','#9afcec']];
  for(const [channel,color] of lines){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1.25;
    SAMPLE_RADII.forEach((r,i)=>{const x=x0+ww*phaseAt(r),y=y0-hh*transmission(depthAt(r),ANGLES[channel]);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});
    ctx.stroke();
  }
  const v=reading(),x=x0+ww*rig.phase,y=y0-hh*v.transmission;
  ctx.strokeStyle='#edd39a';ctx.beginPath();ctx.moveTo(x,y0-hh);ctx.lineTo(x,y0);ctx.stroke();
  ctx.fillStyle='#e0fff6';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
  ctx.font='11px system-ui';ctx.fillStyle='#bccbd4';ctx.textAlign='left';ctx.fillText('外环侧',x0,h-4);
  ctx.textAlign='right';ctx.fillText('内环侧',w-pad,h-4);
  if (mode==='grazing'){ctx.textAlign='left';ctx.fillStyle='#deb58b';ctx.fillText('琥珀 · 60°参照',x0,12);}
}
function flat(){
  const {ctx,w,h}=screen(els['fallback-map']); const x0=24,ww=w-48,y=h*.52;
  ctx.fillStyle='#081421';ctx.fillRect(0,0,w,h);
  for(const r of RINGS){
    const a=x0+phaseAt(r.outerKm)*ww,b=x0+phaseAt(r.innerKm)*ww;
    ctx.fillStyle=orderedColors[r.id];ctx.fillRect(a,y-25,Math.max(1,b-a),50);
    if(b-a>35){ctx.fillStyle='#e3efe8';ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillText(r.name,(a+b)/2,y+47);}
  }
  const a=x0+phaseAt(ENCKE.outerKm)*ww,b=x0+phaseAt(ENCKE.innerKm)*ww;
  ctx.fillStyle='#081421';ctx.fillRect(a,y-25,Math.max(1,b-a),50);
  const x=x0+rig.phase*ww,offset=Math.max(8,Math.min(60,Math.tan((90-reading().elevationDeg)*Math.PI/180)*18));
  ctx.lineWidth=3;ctx.strokeStyle='#f9d790';ctx.beginPath();ctx.moveTo(x-offset,y+72);ctx.lineTo(x,y);ctx.stroke();
  ctx.strokeStyle='#96f3e9';ctx.globalAlpha=.13+.87*reading().transmission;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+offset,y-72);ctx.stroke();ctx.globalAlpha=1;
  ctx.strokeStyle='#ffdf9b';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.stroke();
}
function writeReadout(){
  const v=reading(),p=v.transmission*100;
  els.region.textContent=v.region;
  els.flux.value=p<.1?p.toFixed(3)+' %':p.toFixed(1)+' %';
  els.tau.value=v.depthNormal.toFixed(3);
  els.distance.value=fmt.format(Math.round(v.radiusKm))+' km';
  els.elevation.value=v.elevationDeg+'°';
  els.phase.setAttribute('aria-valuetext',v.region+'，距土星中心 '+Math.round(v.radiusKm)+' 公里');
  els.high.setAttribute('aria-pressed',String(mode==='high'));
  els.grazing.setAttribute('aria-pressed',String(mode==='grazing'));
}
function draw(){
  writeReadout();chart();
  if(renderer){
    if(needsStageResize){
      const rect=els.stage.getBoundingClientRect();
      renderer.setSize(rect.width,rect.height,false);
      rig.frameCamera(camera,rect.width/Math.max(4,rect.height));needsStageResize=false;
    }
    renderer.render(scene,camera);
  }else flat();
}
function seek(p){rig.setPhase(p);els.phase.value=String(Math.round(rig.phase*2000));draw();}
function pause(){
  playing=false;previous=0;
  if(raf) cancelAnimationFrame(raf);raf=0;
  els.play.textContent='播放扫掠';
}
function tick(now){
  if(!playing) return;
  if(!previous) previous=now;
  seek(rig.phase+Math.min(.06,(now-previous)/1000)/12);previous=now;
  if(rig.phase>=1){pause();return;}
  raf=requestAnimationFrame(tick);
}
for(const stop of STOPS){
  const el=document.createElement('button');el.type='button';el.textContent=stop.label;
  el.addEventListener('click',()=>{pause();seek(stop.phase);});
  els.stops.append(el);
}
for(const channel of ['high','grazing']) els[channel].addEventListener('click',()=>{mode=channel;rig.setAngle(channel);draw();});
els.phase.addEventListener('input',()=>{pause();seek(Number(els.phase.value)/2000);});
els.play.addEventListener('click',()=>{
  if(playing){pause();return;} if(rig.phase>=1) seek(0);
  playing=true;els.play.textContent='暂停';raf=requestAnimationFrame(tick);
});
if (reduce){els.play.disabled=true;els.play.title='已减少动态。仍可拖动滑杆和跳转。';}
new ResizeObserver(()=>{needsStageResize=true; draw();}).observe(els.stage);
window.addEventListener('pagehide',e=>{if(!e.persisted){pause();renderer?.dispose();rig.dispose();}});
draw();
