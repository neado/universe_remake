import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {STAR_SYSTEMS,createCygnusBridgeCurve} from '../../../src/explore/explore-scene.js';
import {getBodyShowcaseMeta,sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {exact,ID,SYSTEM,META,surveyFrame} from '../../../src/celestial-observers/bin-desert/model.js';
import {makeMesa} from '../../../src/celestial-observers/bin-desert/globe.js';
import {bake,W,H} from '../../../src/celestial-observers/bin-desert/terrain.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=sys.wonders.find(w=>w.id===ID);
const stars=createCygnusBridgeCurve(new T.Vector3(...sys.starPos));
const center=new T.Vector3(...spec.pos);
const reference=surveyFrame(T,center,stars);
const {group,mesh,update,disposables}=makeMesa(T,spec,stars);
const live=group.userData.mesaLights,u=mesh.material.uniforms;
test('only the exact fictional Cygnus catalog row can activate this instrument',()=>{
 assert.deepEqual(STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w))),[spec]);
 for(const changed of [{id:'dys-desert'},{parentId:'bin-lava'},{terrainSignature:'test'},{procedural:true},{isStation:true},{planetType:'toxic'}])assert.ok(!exact(SYSTEM,{...spec,...changed}));
 assert.ok(!exact('dyson-horizon',spec));
 assert.deepEqual(getBodyShowcaseMeta(spec),META);
});
test('angular flight tracks moving center; no camera or ship intersects the highest point',()=>{
 const positions=mesh.geometry.attributes.position;
 let maximum=0,minimum=Infinity;
 for(let i=0;i<positions.count;i++){
  const r=new T.Vector3().fromBufferAttribute(positions,i).length();
  maximum=Math.max(maximum,r);minimum=Math.min(minimum,r);
 }
 assert.ok(maximum-minimum>.8);
 group.position.add(new T.Vector3(78,4,-200));
 for(const aspect of [.50,1.56,2.1]){
  for(let i=0;i<=200;i++){
   const shot=sampleBodyShowcase(spec,i/200,{THREE:T,systemId:SYSTEM,wonders:[{...spec,mesh:group}],aspect});
   assert.equal(shot.mesaLights,true);
   assert.ok(Math.min(shot.camWorld.distanceTo(group.position),shot.shipWorld.distanceTo(group.position))>maximum+.36);
  }
 }
 group.position.copy(center);
});
test('separate finite sources cast both single and joint shadows across the intact basin',()=>{
 const {a,b,heights,masks}=bake(reference);
 const classes=[0,0,0,0,0];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x;
  if(a[x]<.025||a[x]>.115||Math.abs(b[y])>.04||heights[k]>-.03)continue;
  const red=masks[k*2],blue=masks[k*2+1];
  if(red<10&&blue<10)classes[0]++;
  else if(red>244&&blue<10)classes[1]++;
  else if(red<10&&blue>244)classes[2]++;
  else if(red>244&&blue>244)classes[3]++;
  else classes[4]++;
 }
 console.log('receiver samples: both dark, warm only, cool only, lit, partial:',classes);
 assert.ok(Math.min(...classes)>40);
 assert.ok(Math.abs(live.angle-5.79087)<.0001);
});
test('parked survey angle is fixed while stars move; exits restore current live directions',()=>{
 live.observe(true);
 const before=mesh.geometry.attributes.position,inv=mesh.quaternion.clone().invert();
 group.position.set(20,-5,2210);
 update();
 for(const [i,name] of ['both','warm','cool','neutral'].entries()){
  assert.ok(live.set(name));assert.equal(u.uMesaMode.value,i);
  assert.ok(u.uMesaWarm.value.equals(reference.warm)&&u.uMesaCool.value.equals(reference.cool));
  assert.ok(before===mesh.geometry.attributes.position);
 }
 assert.equal(live.set('constructor'),false);
 live.observe(false);live.set('both');
 for(const [pos,light] of [[stars.redPos,u.uMesaWarm],[stars.bluePos,u.uMesaCool]]){
  assert.ok(light.value.distanceTo(pos.clone().sub(group.position).normalize().applyQuaternion(inv))<1e-10);
 }
 assert.ok(!u.uMesaFixed.value);
 for(const resource of disposables)resource.dispose();
});

