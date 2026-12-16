import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ID, SYSTEM, PARENT, DISTANCES, ELEVATIONS, encounter, planeProject, lanePosition, heliosIdentity, surfaceRadius } from '../../../src/celestial-observers/dshep-i/model.mjs';
import { createHeliosGlobe, frameHeliosOrbit, setHeliosView } from '../../../src/celestial-observers/dshep-i/globe.mjs';
import { STAR_SYSTEMS_CATALOG } from '../../../src/data/star-systems-catalog.js';

const system=STAR_SYSTEMS_CATALOG.find(x=>x.id===SYSTEM);
const exact={id:ID,isMoon:true,parentId:PARENT,systemId:SYSTEM};
test('exact authored satellite-parent system only; excludes sister or array',()=>{
  assert.equal(heliosIdentity(system,exact).id,PARENT);
  for(const d of [{...exact,id:'dshep-ii'}, {...exact,isMoon:false}, {...exact,systemId:'sol'}, {...exact,parentId:'dyson-garden'}]){
    assert.equal(heliosIdentity(system,d),null);
  }
  assert.equal(heliosIdentity({...system,id:'sol'},exact),null);
});
test('weak straight-line impulse follows the physical integral and adjacent lane difference',()=>{
  for(const b of DISTANCES){
    let sum=0;
    for(let k=-50000;k<=50000;k++) sum+= .002*b/(b*b+(k*.002)**2)**1.5;
    assert.ok(Math.abs(sum/2-encounter(b).impulse)<.0002);
  }
  assert.equal(encounter(1).contrast,1);
  assert.ok(DISTANCES.every((b,i)=>i===0||encounter(DISTANCES[i-1]).contrast>encounter(b).contrast));
  assert.ok(encounter(3).contrast>.108&&encounter(3).contrast<.111);
  assert.throws(()=>encounter(.1));
});
test('view projection does not alter ring material or computed impulse',()=>{
  assert.equal(lanePosition(.26,-.19,1),-.19);
  assert.ok(lanePosition(.5,-.19,1)<lanePosition(.5,-.19,3));
  for(const e of ELEVATIONS){
    const p=planeProject(.5,lanePosition(.5,.3,1),e);
    assert.equal(p[0],.5);
    assert.ok(Math.abs(p[1]-lanePosition(.5,.3,1)*Math.sin(e*Math.PI/180))<1e-12);
  }
  assert.throws(()=>planeProject(.5,.5,0));
});
test('irregular radial topology displaces geometry, normals and silhouette',()=>{
  const p=createHeliosGlobe(THREE,250), g=p.geometry, a=g.getAttribute('position');
  const d=new THREE.Vector3();
  let min=Infinity,max=0;
  for(let i=0;i<a.count;i+=17){
    d.fromBufferAttribute(a,i);
    min=Math.min(min,d.length());max=Math.max(max,d.length());
    assert.ok(Math.abs(surfaceRadius(...d.clone().normalize())*250-d.length())<.003);
  }
  assert.ok(min<207&&max>265&&g.getAttribute('hRim').count===a.count);
});
test('raking light restores actual post-stage sunlight; selected orientation is stationary',()=>{
  const p=createHeliosGlobe(THREE,10);
  const a=p.material.uniforms.uLight.value.set(-.66,.42,.55).normalize().clone();
  const parent=new THREE.Mesh();parent.name='grand-orbit-parent:'+PARENT;parent.position.set(-7,2,-300);
  const group=new THREE.Group();group.add(p,parent);
  const stage={primary:p,scale:{radius:10},group,update:()=>{p.rotation.y+=.9;parent.rotateY(.4);}};
  frameHeliosOrbit(stage,{originX:0,originZ:0,aspect:1.5});
  assert.equal(setHeliosView(p,'scar','rake'),true);
  const angle=p.rotation.y;
  assert.ok(p.material.uniforms.uLight.value.distanceTo(a)>.2);
  stage.update(1,.1);assert.equal(p.rotation.y,angle);assert.ok(parent.rotation.y>.3);
  setHeliosView(p,'scar','natural');
  assert.equal(p.material.uniforms.uLight.value.distanceTo(a),0);
  assert.equal(setHeliosView({},'scar','natural'),false);
});
