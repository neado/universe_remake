import assert from 'node:assert/strict';
import * as T from 'three';
import { createMotion, queueMove, advanceMotion, surfaceGravity } from '../src/aurora-motion.js';
import { createEjecta, coatTerrain } from '../src/scene/regolith.js';
import { createExpeditionTerrain, getExpeditionBiome } from '../src/scene/surface-expedition.js';
import { terrainHeight } from '../src/world-data.js';

const flat=()=>0;
function jump(surface,hz){
  const p={x:0,z:0,yaw:0,jetpackHeight:0,jetpackVel:0}, m=createMotion(),held=new Set();
  const g=surfaceGravity(surface,surface.isMoon);
  const tick=()=>advanceMotion(p,m,held,1/hz,g,false,flat,[],false,null,null,surface);
  held.add('KeyW');tick();const walk=m.speed;held.clear();tick();
  queueMove(m,'Space');
  let apex=0,dt=0;
  do{tick();dt+=1/hz;apex=Math.max(apex,p.jetpackHeight);assert(dt<4);}while(m.airborne);
  return {g,walk,apex,dt};
}
const moon={id:'moon',isMoon:true},mars={id:'mars',isMoon:false};
for(const hz of [30,60,120]){
  const l=jump(moon,hz),m=jump(mars,hz);
  assert(l.g===.165 && m.g===.38 && l.walk>m.walk);
  assert(l.apex>1.30 && l.apex<1.38 && m.apex>.55 && m.apex<.61);
  assert(l.dt>2.50 && l.dt<2.62 && m.dt>1.08 && m.dt<1.16);
  const other=jump({id:'moon',isMoon:true,procedural:true},hz);
  assert(other.g===.28 && other.walk===6.4);
  assert.deepEqual(jump({id:'tempest',gravityEarth:.165},hz),jump({id:'tempest',gravityG:.165},hz));
  assert.equal(jump({id:'tempest',gravityG:.165},hz).walk,6.4);
}
const dust=(kit,wind)=>{
  const e=createEjecta(kit,flat);
  const sample={dt:1/60,x:0,z:0,yaw:0,motion:{...createMotion(),speed:2},wind,flight:false,jet:false,height:0};
  const pos=e.points.geometry.attributes.position;
  const active=()=>e.points.geometry.drawRange.count;
  const x=[],y=[];
  for(let i=0;i<125;i++){
    e.update(sample);
    if(i<7){assert(active()>=1);x.push(pos.getX(0));y.push(pos.getY(0));}
    if(i>0)sample.motion.speed=0;
  }
  assert(!active() && !e.points.visible);
  if(kit==='lunar')for(let i=1;i<6;i++)assert(Math.abs((y[i+1]-2*y[i]+y[i-1])*3600+1.62)<.0002);
  sample.flight=true;sample.height=4;
  for(let i=0;i<6;i++)e.update(sample);
  assert.equal(active(),0);
  sample.height=.4;
  for(let i=0;i<180;i++){e.update(sample);assert(active()<=112);}
  assert(active()>30);
  sample.height=8;e.update(sample);assert(active()>0); // afterglow stays at ground, never follows the ship
  for(let i=0;i<120;i++)e.update(sample);
  assert.equal(active(),0);
  sample.height=.4;sample.disabled=true;
  for(let i=0;i<20;i++)e.update(sample);
  assert.equal(active(),0);
  return {x,y};
};
assert.deepEqual(dust('lunar',0),dust('lunar',1));
assert(dust('martian',1).x.at(-1)>dust('martian',0).x.at(-1));
for(const [id,kit] of [['moon','lunar'],['mars','martian'],['earth',null],['generated-world-3',null]]){
  const seed='ATLAS-7:'+id;
  const mesh=createExpeditionTerrain(seed,getExpeditionBiome(seed,id==='mars'),terrainHeight);
  const mat=mesh.material,key=mat.customProgramCacheKey();
  coatTerrain(mat,kit);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  mat.onBeforeCompile(shader);
  assert.equal(shader.fragmentShader.includes('float clast'),kit==='lunar');
  assert.equal(shader.fragmentShader.includes('float ridge='),kit==='martian');
  assert.equal(mat.customProgramCacheKey()!==key,!!kit);
}
console.log(JSON.stringify({status:'PASS',hz:[30,60,120],moon:jump(moon,60),mars:jump(mars,60),particles:112,scope:'CPU flight, motion and shader assembly'}));
