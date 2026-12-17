import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNativeEffect} from '../../../src/celestial-observers/kep-gas-moon/native.mjs';

function fixture() {
  const body = new THREE.Group();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4.5, 56, 36), new THREE.ShaderMaterial({
    uniforms:{uLight:{value:new THREE.Vector3(-.8,.0,.6)}}
  }));
  body.add(moon);
  body.userData.planetBody = moon;
  return {body, id:'kep-gas-moon', radius:4.5, systemId:'kepler-oceanica',route:'deep-approach:kep-gas-moon'};
}

test('reject mismatched system, parent, other route and corrupt radius before attaching',()=>{
  const item=fixture();
  for (const change of [{systemId:'dyson-horizon'},{id:'kep-gas'},{id:'kep-22b'},
    {route:'deep-approach:kep-gas'},{route:'atlas-orbit:kep-gas-moon'},{radius:0},{radius:NaN},{body:null}]) {
    assert.equal(createNativeEffect({...item,...change}),null);
  }
  assert.equal(item.body.userData.planetBody.children.length,0);
});

test('native toggle changes geometry draw list and the surface shader, without moving the target',()=>{
  const item=fixture(), moon=item.body.userData.planetBody;
  const originalGeometry=moon.geometry, originalMaterial=moon.material;
  const api=createNativeEffect(item);
  assert.equal(api,createNativeEffect(item));
  const ice=moon.getObjectByName('kep-gas-moon:ice-ridges');
  const plume=moon.getObjectByName('kep-gas-moon:folded-plume');
  assert.ok(ice.isMesh && plume.isPoints);
  assert.equal(ice.material.uniforms.uLight,moon.material.uniforms.uLight);
  assert.equal(ice.material.depthWrite,true);
  assert.equal(plume.material.depthTest,true);
  assert.equal(plume.material.depthWrite,false);
  assert.equal(plume.visible,false);
  assert.equal(api.getReadout().mode,0);
  assert.equal(api.getReadout().particles,0);
  assert.equal(ice.material.uniforms.uActive.value,0);
  const activePoints=()=>{let n=0; moon.traverseVisible(p=>{if(p.isPoints)n+=p.geometry.attributes.position.count;});return n;};
  assert.equal(activePoints(),0);
  const before=moon.matrix.clone();
  assert.equal(api.toggle(),true);
  assert.equal(plume.visible,true);
  assert.equal(ice.material.uniforms.uActive.value,1);
  assert.equal(activePoints(),16512);
  assert.equal(api.getReadout().particles,activePoints());
  assert.equal(api.getReadout().plumeDraws,0); // no GPU in this graph test
  api.update(.125);
  api.update(Infinity);
  api.update(-1);
  assert.equal(plume.material.uniforms.uClock.value,.125);
  assert.equal(api.setMode(5),false);
  assert.equal(api.getReadout().mode,1);
  assert.equal(api.toggle(),true);
  assert.equal(activePoints(),0);
  assert.equal(api.getReadout().sourceGain,0);
  assert.equal(moon.geometry,originalGeometry);
  assert.equal(moon.material,originalMaterial);
  assert.ok(moon.matrix.equals(before));
  api.dispose();
});

test('3D folded source lies on south cap, with both grains and gas, in rotating coordinates',()=>{
  const item=fixture(), moon=item.body.userData.planetBody;
  const api=createNativeEffect(item);
  api.setMode(1);
  const plume=moon.getObjectByName('kep-gas-moon:folded-plume');
  const ice=moon.getObjectByName('kep-gas-moon:ice-ridges');
  const v=new THREE.Vector3();
  const {position,aMotion,aShape}=plume.geometry.attributes;
  assert.equal(position.count,aMotion.count);
  assert.equal(position.count,aShape.count);
  let maxHeight=0, chunks=0;
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i);
    assert.ok(v.y<-.84);
    assert.ok(Math.abs(v.length()-1.012)<1e-6);
    const x=v.x;
    const z=.052*Math.sin(14*x+.24)+.016*Math.sin(47*x)+.004*Math.cos(80*x)+.27*x;
    assert.ok(Math.abs(v.z-z)<=.00301);
    maxHeight=Math.max(maxHeight,aMotion.getY(i));
    if(aShape.getX(i)===1)chunks++;
  }
  assert.ok(maxHeight>1 && maxHeight<1.1);
  assert.ok(chunks>0 && chunks<position.count);
  const shellRadii=Array.from({length:ice.geometry.attributes.position.count},(_,i)=>
    v.fromBufferAttribute(ice.geometry.attributes.position,i).length());
  assert.ok(Math.min(...shellRadii)>1 && Math.max(...shellRadii)>1.015);
  const origin=v.fromBufferAttribute(position,100).clone();
  const p0=plume.localToWorld(origin.clone());
  moon.rotation.y=Math.PI;
  const p1=plume.localToWorld(origin.clone());
  assert.ok(Math.abs(p0.x+p1.x)<.00001 && Math.abs(p0.z+p1.z)<.00001 && p0.distanceTo(p1)>.01);
  assert.ok(Math.abs(p1.length()-item.radius*1.012)<.0001);
  api.dispose();
});

test('restore stock fountains precisely, preserve other geometry, release once and reset on reopen',()=>{
  const item=fixture(), moon=item.body.userData.planetBody;
  const vents=[true,false,true].map(visible=>{
    const stock=new THREE.Group();
    stock.position.set(0,-.985*item.radius,0);
    const spray=new THREE.BufferGeometry();
    spray.setAttribute('position',new THREE.BufferAttribute(new Float32Array(3*96),3));
    stock.add(new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({uniforms:{uTime:{value:0}}})),
      new THREE.Points(spray,new THREE.PointsMaterial()));
    stock.visible=visible;
    moon.add(stock);
    return stock;
  });
  const extra=new THREE.Mesh();
  moon.add(extra);
  const api=createNativeEffect(item);
  assert.deepEqual(vents.map(q=>q.visible),[false,false,false]);
  assert.equal(extra.visible,true);
  const stage=moon.getObjectByName('kep-gas-moon:fractured-cap');
  let disposed=0;
  for(const q of stage.children)for(const x of [q.material,q.geometry])x.addEventListener('dispose',()=>disposed++);
  api.setMode(1);
  api.dispose();
  api.dispose();
  assert.equal(disposed,4);
  assert.deepEqual(vents.map(q=>q.visible),[true,false,true]);
  assert.equal(stage.parent,null);
  assert.equal(api.toggle(),false);
  assert.equal(api.getReadout().visible,false);
  const again=createNativeEffect(item);
  assert.notEqual(again,api);
  assert.equal(again.getReadout().mode,0);
  assert.equal(again.getReadout().particles,0);
  assert.equal(again.getReadout().elapsed,0);
  again.dispose();
  assert.equal(moon.children.length,4);
});

import {sampleOceanicaPose} from '../../../src/celestial-observers/kep-gas-moon/native.mjs';

test('follow a moving moon, frame both centre and source in wide and narrow view, never override neighbours',()=>{
  const {body,id,radius,systemId}=fixture();
  const spec={id,radius,planetType:'ice',parentId:'kep-gas',pos:[2140,62,-1405]};
  const ctx={systemId,wonders:[{id,mesh:body}]};
  assert.equal(sampleOceanicaPose({...spec,id:'kep-gas'},.2,ctx),null);
  assert.equal(sampleOceanicaPose({...spec,parentId:'dys-gas'},.2,ctx),null);
  assert.equal(sampleOceanicaPose(spec,.2,{...ctx,systemId:'dyson-horizon'}),null);
  for(const aspect of [16/9,1,390/844]){
    const cams=new Set();
    for(let i=0;i<=100;i++){
      const phase=i*.01;
      const center=body.position.set(2240+126*Math.cos(phase),48+14*Math.sin(phase),-1480+126*Math.sin(phase));
      const pose=sampleOceanicaPose(spec,phase,{...ctx,aspect});
      const camera=new THREE.PerspectiveCamera(pose.fov,aspect,.1,5000);
      camera.position.copy(pose.camWorld);
      camera.up.copy(pose.camUpWorld);
      camera.lookAt(pose.lookWorld);
      camera.updateMatrixWorld();
      const source=center.clone().add(new THREE.Vector3(0,-radius*1.012,0));
      for(const point of [center,source]){
        const projected=point.clone().project(camera);
        assert.ok(Math.abs(projected.x)<.91 && Math.abs(projected.y)<.91 && Math.abs(projected.z)<1,
          'target or source lost at '+i+' / '+aspect);
      }
      assert.ok(center.distanceTo(pose.shipWorld)>radius*1.3);
      assert.ok(center.distanceTo(pose.camWorld)>radius*2.3);
      assert.ok(Math.abs(pose.camUpWorld.dot(pose.fwdWorld))<1e-6);
      cams.add(pose.camWorld.clone().sub(center).toArray().map(x=>x.toFixed(2)).join(','));
    }
    assert.ok(cams.size>95);
  }
});
