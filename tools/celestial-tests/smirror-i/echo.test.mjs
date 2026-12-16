import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {BOUNDARY, echoIdentity, echoPixels, reliefProfile, LIGHT_ANGLE, SECTIONS, sutureCenter} from '../../../src/celestial-observers/smirror-i/terrain.js';
import {createEchoGlobe, frameEchoOrbit, echoFov} from '../../../src/celestial-observers/smirror-i/globe.js';

const system=getStarSystemPreset('elysian-sanctum');
const host=system.planets.find(p=>p.id==='sanctum-mirror');
const body=host.moons.find(m=>m.id==='smirror-i');
const target={id:body.id,isMoon:true,parentId:host.id,systemId:system.id,body};
test('exact canonical natural satellite, not parent or a colliding procedural ID',()=>{
  assert.equal(echoIdentity(system,target),host);
  assert.equal(echoIdentity(system,{...body,isMoon:true,parentId:host.id}),host);
  for(const invalid of [{parentId:'sanctum-ember'},{isMoon:false},{isStar:true},{id:host.id},
    {route:'telescope:smirror-i'},{systemId:'sol'},{procedural:true},{body:{...body,id:'scrown-i'}},
    {body:{...body,parentId:'nowhere'}},{body:{...body,procedural:true}}]){
    assert.equal(echoIdentity(system,{...target,...invalid}),null);
  }
  assert.equal(echoIdentity({id:system.id,planets:system.planets},target),null);
  assert.equal(echoIdentity({...system,planets:[]},target),null);
  assert.match(BOUNDARY,/虚构天然卫星.*不能证明地下海洋或具体成分/);
});
test('model profile has two actual relief crests straddling the lower trough',()=>{
  for(const site of Object.keys(SECTIONS)){
    const p=reliefProfile(site,201), c=p[100];
    const left=p.filter(v=>v.offset>-.035&&v.offset<-.013);
    const right=p.filter(v=>v.offset>.013&&v.offset<.038);
    assert.ok(Math.max(...left.map(v=>v.altitude))>c.altitude+.008);
    assert.ok(Math.max(...right.map(v=>v.altitude))>c.altitude+.008);
    assert.ok(Math.abs(c.offset)<1e-8);
    for(const t of p)assert.ok(Number.isFinite(t.altitude)&&t.albedo>=0&&t.albedo<=1);
  }
  assert.notDeepEqual(reliefProfile('twins'),reliefProfile('crossing'));
  assert.throws(()=>reliefProfile('invalid'),RangeError);
});
test('native globe retains pose across opposite azimuths; scoped responsive framing',()=>{
  const primary=createEchoGlobe(THREE,580);
  const group=new THREE.Group();
  const parent=new THREE.Object3D();parent.name='grand-orbit-parent:sanctum-mirror';
  group.add(primary,parent);
  const stage={primary,group,scale:{radius:580},update(){primary.rotation.y+=.01;}};
  const tex=primary.material.uniforms.uEchoMap.value;
  assert.equal(tex.image.data,echoPixels().pixels);
  frameEchoOrbit(THREE,stage,{originX:0,originZ:0,aspect:1.6});
  assert.ok(primary.position.x<0&&parent.position.x>0);
  const parentWideY=parent.position.y;
  stage.frameParent(.50);
  assert.ok(parent.position.y>parentWideY);
  const echo=stage.echoI;
  assert.ok(echo.apply('detail','east','twins'));
  const first=primary.quaternion.clone();
  const east=primary.material.uniforms.uCompareLight.value.clone();
  assert.equal(echoFov(stage,true,1.6),41);
  const y=SECTIONS.twins.latitudeY,x=sutureCenter(y),n=new THREE.Vector3(x,y,Math.sqrt(1-x*x-y*y));
  assert.ok(Math.abs(east.dot(n)-Math.sin(LIGHT_ANGLE*Math.PI/180))<1e-6);
  assert.ok(echo.apply('detail','west','twins'));
  const west=primary.material.uniforms.uCompareLight.value.clone();
  assert.ok(Math.abs(west.dot(n)-east.dot(n))<1e-6);
  assert.ok(Math.abs(east.clone().add(west).normalize().dot(n)-1)<1e-6);
  assert.ok(first.angleTo(primary.quaternion)<1e-7);
  stage.update();
  assert.ok(first.angleTo(primary.quaternion)<1e-7);
  assert.ok(echo.apply('detail','natural','crossing'));
  assert.ok(first.angleTo(primary.quaternion)>.10);
  assert.ok(echo.apply('wide','natural','twins'));
  assert.equal(echoFov(stage,true,1.6),67);
  assert.equal(echoFov({},true,1.6),null);
  assert.equal(echo.apply('invalid','east','twins'),false);
  let disposed=false;tex.addEventListener('dispose',()=>{disposed=true;});primary.material.dispose();
  assert.equal(disposed,true);
  primary.geometry.dispose();
});
