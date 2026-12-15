import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LAYOUT, FIXTURES, createJourney, advance, use, interaction } from './journey.mjs';
import { buildLaunchHallArt, launchHallRoofPoint, launchHallRoofBounds, launchHallDaylightBays } from './launch-hall-art.mjs';

const eq=(a,b,msg)=>assert(Math.abs(a-b)<.00001,msg||`${a} versus ${b}`);
const move=(s,x,z,n)=>{for(let i=0;i<n;i++)s=advance(s,{x,z},1/120);return s;};
const find=(r,name)=>r.group.getObjectByName(name);
const box=o=>new THREE.Box3().setFromObject(o);
function hit(root,x,y,z,dx,dy,dz,length) {
  root.group.updateMatrixWorld(true);
  return new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,dy,dz).normalize(),0,length)
    .intersectObjects(root.cameraSolids,false);
}

test('fold roof matches the bounded open bay, real supports and landing fixtures',()=>{
  const art=buildLaunchHallArt();
  art.group.updateMatrixWorld(true);
  const { minX,maxX,minY,maxY,minZ,maxZ }=launchHallRoofBounds;
  for(let i=0;i<=24;i++)for(let j=0;j<=5;j++){
    const [x,y,z]=launchHallRoofPoint(i/24,j/5);
    const top=launchHallRoofPoint(i/24,j/5,true);
    assert(x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ+1e-8);
    assert(y>=minY&&top[1]<=maxY);
    assert(top[1]-y>.168);
  }
  const tip=launchHallRoofPoint(.74,1)[1], core=launchHallRoofPoint(.74,0)[1];
  assert(tip-core>1.12,'roof rises toward the ring bay instead of hiding it');
  for(const [i,s] of FIXTURES.supports.entries()){
    const b=box(find(art,'HallSupport'+i)), xr=(Math.abs(Math.cos(s.lean))*s.w+Math.abs(Math.sin(s.lean))*s.height)/2;
    assert(b.min.x>=s.x-xr-1e-6 && b.max.x<=s.x+xr+1e-6);
    eq(b.min.z,s.z-s.d/2);eq(b.max.z,s.z+s.d/2);
  }
  const c=FIXTURES.counter;
  const top=box(find(art,'HallCounterTop'));
  eq(top.min.x,c.x-c.w/2);eq(top.max.x,c.x+c.w/2);
  eq(top.min.z,c.z-c.d/2);eq(top.max.z,c.z+c.d/2);
  assert(hit(art,1.55,1.70,5,0,1,0,3).some(x=>x.object.name==='HallRoofUnderside'));
  assert.equal(hit(art,0,1.65,5,-1,0,0,5).length,0,'bay view is not occluded by any hall art');
  assert.equal(hit(art,.65,1.65,4,0,0,1,5).length,0,'right side bypass remains an unobstructed corridor');
  art.dispose();
});

test('physical obstruction, reverse route and state follow original journey',()=>{
  const art=buildLaunchHallArt();
  const { gate, gap, panelTravel }=LAYOUT;
  let s=move(createJourney(),0,1,365);
  assert(interaction(s).enabled);
  art.update(s);
  assert(hit(art,.10,1.6,gate-2,0,0,1,3).some(h=>h.object.name==='MovingGate'));
  s=use(s);s=advance(s,{z:1},.05);art.update(s);
  assert(s.z<gate);
  const pin=find(art,'GateAccessStatus'), desk=find(art,'HallDeskStatus');
  assert.equal(pin.material.color.getHexString(),'c39f70');
  s=move(s,0,1,200);assert(s.passed);
  art.update(s);
  assert(!hit(art,.10,1.6,gate-2,0,0,1,3).length);
  assert(hit(art,1.48,1.6,gate-2,0,0,1,3).some(h=>h.object.userData.sections?.includes('HallGateCheeks')));
  eq(find(art,'HallLeafPositive').position.x,gap/4+panelTravel);
  eq(find(art,'HallLeafNegative').position.x,-gap/4-panelTravel);
  assert.equal(pin.material.color.getHexString(),'74b7af');
  assert.equal(desk.material.color.getHexString(),'c39f70');
  s=move(s,0,1,275);assert(interaction(s).enabled);
  s=use(s);art.update(s);
  assert(s.complete);
  assert.equal(desk.material.color.getHexString(),'74b7af');
  s=move(s,0,-1,700);art.update(s);
  assert.equal(s.z,LAYOUT.start);assert(s.complete);
  for(const name of ['entry','return']){
    const label=find(art,'HallWayfinding').userData.labels.find(x=>x.name===name);
    assert(label);assert.equal(label.forward,name==='return');
    assert(name==='entry'?label.z<gate:label.z>gate);
    assert(label.y>2.15);
  }
  const third=hit(art,.42,2.12,gate-.75,0,0,1,1.5);
  assert(!third.length,'an unobstructed third-person center ray clears the open door');
  assert(hit(art,1.32,2.12,gate+.75,0,0,-1,1.5).length,'blocked third-person flank is exposed to camera owner');
  const sign=find(art,'HallWayfinding'), counter=FIXTURES.counter;
  const viewAt=new THREE.Vector3(counter.x,1.23,counter.z-1);
  const faceRay=new THREE.Raycaster(viewAt,new THREE.Vector3(0,0,1),0,1.1);
  const label=faceRay.intersectObject(sign)[0];
  const blocker=faceRay.intersectObjects(art.cameraSolids,false)[0];
  assert(label&&!blocker,'energy readout floats above the physical emitter, not against a terminal case');
  const emitter=box(find(art,'HallDeskStatus'));
  assert(emitter.max.y<1.111 && label.point.y-emitter.max.y>.09,'readout and emitter have a visible separation');
  art.dispose();
});

test('single atlas, local lifetime and bounded opaque batch complexity',()=>{
  const canvases=[], draws=[];
  const art=buildLaunchHallArt({makeCanvas:(w,h)=>{
    const c={width:w,height:h,getContext:()=>({fillRect(){},fillText(text){draws.push(text);},save(){},translate(){},scale(){},restore(){}})};
    canvases.push(c);return c;
  }});
  const mp=art.group;
  const scene=new THREE.Scene();scene.add(mp);
  assert.equal(canvases.length,1);
  assert.equal(canvases[0].width,1024);assert.equal(canvases[0].height,256);
  assert(draws.includes('发射接驳 · 前厅 ↑')&&draws.includes('返回住区 ↑')&&draws.includes('接驳确认'));
  let batches=0,triangles=0, gd=0, md=0, td=0;
  const ms=new Set(), gs=new Set();
  mp.traverse(x=>{
    if(!x.isMesh)return;
    const g=x.geometry, m=x.material;
    batches++;
    assert.equal(m.transparent,false);
    triangles += g.index.count/3;
    ms.add(m);gs.add(g);
  });
  assert(batches<=24&&triangles<=1400, JSON.stringify({batches,triangles}));
  const seal=mp.children.find(child=>child.userData.sections?.includes('HallThresholdWeatherSeal'));
  assert(seal&&!art.cameraSolids.includes(seal),'inlaid weather seam does not change movement or camera blockers');
  for(const g of gs)g.addEventListener('dispose',()=>gd++);
  for(const m of ms)m.addEventListener('dispose',()=>md++);
  find(art,'HallWayfinding').material.map.addEventListener('dispose',()=>td++);
  art.update({panel:.57,door:'opening'});
  art.update({panel:1,door:'open'});
  assert.equal(canvases.length,1);
  art.dispose();art.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(gd,gs.size);assert.equal(md,ms.size);assert.equal(td,1);
});

test('daylight is a real narrow aperture with genuine side illumination, not a lighting bump',()=>{
  const art=buildLaunchHallArt(), shell=find(art,'HallRoofUnderside');
  assert.equal(shell.material.vertexColors,true);
  assert(shell.material.emissiveIntensity<.13);
  assert(shell.geometry.attributes.color.count===shell.geometry.attributes.position.count);
  art.group.traverse(o=>assert(!o.isLight));
  const [x,y,z]=launchHallRoofPoint(.54,.765);
  assert.equal(launchHallDaylightBays.length,3);
  assert.equal(hit(art,x,1.80,z,0,1,0,4).length,0);
  const toSun=new THREE.Vector3(-36,21,-6).normalize();
  const t=(y-2.15)/toSun.y;
  // With the actual city sun vector a ray travels from the inner airside bay
  // through the skylight, rather than through paint pretending to be a gap.
  const origin=new THREE.Vector3(x, y, z).addScaledVector(toSun,-t);
  assert(origin.x>0&&origin.x<LAYOUT.width/2);
  assert.equal(hit(art,...origin.toArray(),...toSun.toArray(),t+2).length,0);
  const [xx,_,zz]=launchHallRoofPoint(.54,.51);
  assert(hit(art,xx,1.8,zz,0,1,0,4).some(h=>h.object.name==='HallRoofUnderside'));
  // At a structural bridge the blade and core are joined by intact roof.
  const [bx,by,bz]=launchHallRoofPoint(10.5/24,.765);
  assert(hit(art,bx,1.8,bz,0,1,0,4).some(h=>h.object.name==='HallRoofUnderside'));
  art.dispose();
});

test('train-family superellipse leaves the human-sized opening and all thin screens help wayfinding',async()=>{
  const {buildMaglevTrainGroup}=await import('../../src/explore/elysanthem-transit.js');
  const train=buildMaglevTrainGroup().getObjectByName('RingRailTrain_PearlHull');
  const art=buildLaunchHallArt(), arch=find(art,'HallContinuousPortal');
  const cs=arch.geometry.attributes.color,ps=arch.geometry.attributes.position;
  const pigment=new THREE.Color();
  const dist=(a,b)=>Math.hypot(a.r-b.r,a.g-b.g,a.b-b.b);
  for(const mat of train.material){
    let nearest=Infinity;
    for(let i=0;i<cs.count;i++)nearest=Math.min(nearest,dist(pigment.fromBufferAttribute(cs,i),mat.color));
    assert(nearest<.33,'ceramic, shadow blue and localized warm trim keep the train family');
  }
  for(let i=0;i<ps.count;i++){
    if(ps.getY(i)<2.16)assert(Math.abs(ps.getX(i))>LAYOUT.gap/2-LAYOUT.avatar,'head/camera clearance at original body edge');
  }
  const labels=find(art,'HallWayfinding');
  assert(labels.userData.medium==='conformal-energy-display'&&labels.userData.labels.length===4);
  assert(art.cameraSolids.includes(arch)&&!art.cameraSolids.includes(labels));
  assert.equal(train.geometry.groups.length,3);
  // In addition to the open door guard, prove there is no hidden arch span
  // through the centre at the original close third-person height.
  art.update({panel:1,door:'open'});
  assert(!hit(art,.53,2.12,LAYOUT.gate-1,0,0,1,2).length);
  art.dispose();train.geometry.dispose();train.material.forEach(m=>m.dispose());
});