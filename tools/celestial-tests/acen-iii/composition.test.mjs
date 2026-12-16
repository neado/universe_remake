import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BASIN_CENTER,BASIN_SCARPS,sampleBasin} from '../../../src/celestial-observers/acen-iii/basin.mjs';
import {frameTolimanIIIOrbit,isTolimanIIIComposition,tolimanIIIFov} from '../../../src/celestial-observers/acen-iii/composition.js';
const ID={id:'acen-iii',systemId:'alpha-centauri',parentId:'alpha-cen-ab',route:'atlas-orbit:acen-iii',isMoon:true};
test('only exact authored moon gets the compositional frame and lens',()=>{
 assert.ok(isTolimanIIIComposition(ID));
 for (const patch of [{id:'acen-ii'},{isMoon:false},{route:'atlas-orbit:acen-i'},{systemId:'solar'},{parentId:'proxima-c'},{procedural:true}]){
  const stage={get primary(){throw Error('nonmatching stage was accessed');}};
  assert.equal(frameTolimanIIIOrbit(THREE,stage,{...ID,...patch},{}),false);
 }
 const primary=new THREE.Object3D(),parent=new THREE.Object3D(),group=new THREE.Group();
 primary.userData.tolimanIIIRock=true;parent.name='grand-orbit-parent:alpha-cen-ab';group.add(primary,parent);
 const stage={primary,group,scale:{radius:580}};
 assert.ok(frameTolimanIIIOrbit(THREE,stage,ID,{originX:0,originZ:0,aspect:1.6}));
 assert.ok(primary.position.z < -1000 && parent.position.length()>6200);
 const wideAngle=parent.position.x;stage.frameParent(.46);assert.ok(Math.abs(parent.position.x)<Math.abs(wideAngle));
 assert.equal(tolimanIIIFov(stage,true,1.6),null);
 stage.tolimanIIIComposition.mode='geology';assert.equal(tolimanIIIFov(stage,true,1.6),40);
 assert.equal(tolimanIIIFov({},true,1.6),null);
});
test('bright worn floor, off-basin vanishes, five separated scarps develop uneven relief',()=>{
 const c=new THREE.Vector3(...BASIN_CENTER),east=new THREE.Vector3(c.z,0,-c.x).normalize();
 assert.ok(sampleBasin(...c.toArray(),.5,.5,true).albedo>.08);
 assert.equal(sampleBasin(...c.clone().negate().toArray(),.5,.5,true),null);
 const at=(r,az)=>{
  const e=east.clone().applyAxisAngle(c,az);const t=2*Math.asin(r/2);
  const p=c.clone().multiplyScalar(Math.cos(t)).addScaledVector(e,Math.sin(t));
  return sampleBasin(...p.toArray(),.5,.5,true);
 };
 for(const [r] of BASIN_SCARPS){
  const around=Array.from({length:40},(_,j)=>{
   const a=j*2*Math.PI/40;
   const w=1+.055*Math.sin(2*a+.6)+.024*Math.sin(5*a-1.2)+.018*Math.cos(8*a);
   return at(r/w,a).scarp;
  });
  assert.ok(Math.max(...around)>.9 && Math.min(...around)<.43);
 }
 assert.notEqual(at(.342,.2).h,at(.342,2.2).h);
});
