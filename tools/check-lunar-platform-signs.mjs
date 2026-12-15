import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLunarLink, useLunarLink, tickLunarLink, linkPrompt } from '../src/lunar-link.js';
import { createLunarCar } from '../src/scene/lunar-link.js';
import { createSurvey } from '../src/aurora-survey.js';
import { terrainHeight } from '../src/world-data.js';

function make() {
  const target={id:'moon',isMoon:true,seed:'ATLAS-7:moon'};
  const wing={archetype:'vacuum',wingAnchor:{x:19.6,z:-15.4}};
  const ground=(x,z)=>terrainHeight(x,z,target.seed);
  const link=createLunarLink(target,wing,createSurvey(target,new Set()).sites,ground,[]);
  assert.ok(link);
  return { link, ...createLunarCar(link,ground) };
}
function headAt(root,i) {
  return root.children.find(o=>o.name.startsWith('L1 platform 0'+(i+1)+' · '));
}
function mode(root,index) {
  const head=headAt(root,index);
  return head.children.filter(o=>o.visible && o.name.startsWith('L1 ')).map(o=>o.name);
}

test('both real stopping points are numbered, legible toward exits and outside the rail envelope',()=>{
  const {link,root,car}=make();
  root.updateMatrixWorld(true);
  const facing = new THREE.Vector3(0,0,1), outward = new THREE.Vector3(Math.cos(link.yaw),0,-Math.sin(link.yaw));
  const local = new THREE.Vector3();
  // Car points on the station centreline. Test the complete body, not just a label position.
  const base = new THREE.Vector3(car.position.x,0,car.position.z);
  let hull = 0;
  car.traverse(o=>{
    if (!o.isMesh || o.isInstancedMesh) return; // flat inner antislip relief
    const a=o.geometry.attributes.position;
    for(let j=0;j<a.count;j++)hull=Math.max(hull,Math.abs(local.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld).sub(base).dot(outward)));
  });
  for(const i of [0,1]) {
    const head=headAt(root,i), stop=link.stops[i];
    assert.ok(head.name.endsWith(stop.name));
    assert.ok(facing.clone().applyQuaternion(head.quaternion).x<-.99);
    assert.ok(head.getObjectByName('Fixed platform identity').geometry.getAttribute('position').count>36);
    let clearance=Infinity;
    head.traverse(o=>{
      if (!o.isMesh) return;
      const a=o.geometry.attributes.position;
      assert.ok(a.array.every(Number.isFinite));
      for(let j=0;j<a.count;j++)clearance=Math.min(clearance,
        Math.abs(local.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld).sub(base).dot(outward)));
    });
    assert.ok(clearance>hull+.012,'passenger plaque remains outside the car clearance');
    assert.ok(Math.hypot(head.position.x-stop.x,head.position.z-stop.z)<2.8);
    // No culm through the characters or the centre of the actual status slot.
    const supports = root.children.filter(o=>o.name==='Platform culm');
    const from = new THREE.Vector3(link.exits[i].x,head.position.y+.26,link.exits[i].z);
    for (const y of [.09,-.064]) {
      const point=head.localToWorld(new THREE.Vector3(-.009,y,.084));
      const delta=point.clone().sub(from);
      const ray=new THREE.Raycaster(from,delta.clone().normalize(),0,delta.length()-.00001);
      assert.equal(ray.intersectObjects(supports).length,0,'clear label and signal from passenger side');
    }
  }
});

test('sign geometry follows actual call, dock, step on, arrival and step off without advancing route',()=>{
  const {link,root,update}=make(), p={...link.exits[1],yaw:0};
  assert.equal(linkPrompt(link,p).text,'呼叫月面接驳');
  assert.deepEqual(mode(root,0),['L1 stopped · solid bar']);
  assert.deepEqual(mode(root,1),[]);
  function through(phase,limit=700) {
    for(let i=0;i<limit&&link.phase!==phase;i++){tickLunarLink(link,p,1/60);update();}
    assert.equal(link.phase,phase);
  }
  assert(useLunarLink(link,p,{},false)); update();
  assert.deepEqual(mode(root,0),[]);
  assert.deepEqual(mode(root,1),['L1 calling · split bar','L1 calling · split bar']);
  const status=[link.t,link.time,link.dock,link.phase];
  for(let i=0;i<50;i++)update();
  assert.deepEqual([link.t,link.time,link.dock,link.phase],status);
  through('idle');
  assert.equal(link.dock,1);
  assert.deepEqual(mode(root,1),['L1 stopped · solid bar']);
  assert(useLunarLink(link,p,{},false)); update();
  assert.deepEqual(mode(root,1),[]);
  through('arrived');
  assert.deepEqual(mode(root,0),['L1 arrived · downstroke']);
  assert.equal(linkPrompt(link,p).text,'下车 · '+link.stops[0].name);
  assert(useLunarLink(link,p,{},false)); update();
  assert.deepEqual(mode(root,0),[]);
  through('idle');
  assert.deepEqual(mode(root,0),['L1 stopped · solid bar']);
  assert.ok(Math.hypot(p.x-link.exits[0].x,p.z-link.exits[0].z)<1e-7);
});
