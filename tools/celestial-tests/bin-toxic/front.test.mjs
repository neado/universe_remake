import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ID, SYSTEM, ROUTE, exact, META, SOURCES, MODES, VIEWS, axes, pose, transmission, reading} from '../../../src/celestial-observers/bin-toxic/model.js';
import {buildBinaryFront} from '../../../src/celestial-observers/bin-toxic/globe.js';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';

const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=system.wonders.find(w=>w.id===ID);
const center=new T.Vector3(...spec.pos),star=new T.Vector3(...system.starPos),sun=star.clone().sub(center);
test('Only the registered fixed planet, not other greenhouse planets or binary siblings',()=>{
  assert.deepEqual(STAR_SYSTEMS.flatMap(s=>(s.wonders||[]).filter(w=>exact(s.id,w)).map(w=>w.id)),[ID]);
  assert.equal(META.id,'body:'+ID);
  assert.equal(exact(SYSTEM,{...spec,route:ROUTE}),true);
  for(const obj of [{procedural:true},{parentId:'bin-lava'},{route:'atlas-orbit:bin-toxic'},{planetType:'gas'},{ring:true}])
    assert.equal(exact(SYSTEM,{...spec,...obj}),false);
  assert.equal(exact('dyson-horizon',spec),false);
  assert.match(spec.kind,/虚构/);assert.equal(SOURCES.length,2);
});
test('Disable only the extra optical depth; restore the same cloud mesh and backing field',()=>{
  const deck=buildBinaryFront(T,spec,star),body=deck.group.userData.planetBody;
  const uniforms=body.material.uniforms,tex=uniforms.vorticity.value;
  const controls=deck.group.userData.binaryFront;
  for(const [mode,night,depth] of [['eye',0,0],['full',1,1.6],['half',1,.8],['clear',1,0],['full',1,1.6],['eye',0,0]]){
    assert.equal(controls.setMode(mode),true);assert.equal(controls.mode,mode);
    assert.equal(uniforms.uNightWindow.value,night);assert.equal(uniforms.uFrontTau.value,depth);
    assert.equal(uniforms.vorticity.value,tex);assert.equal(body.geometry.parameters.radius,spec.radius);
  }
  assert.equal(controls.setMode('constructor'),false);assert.equal(controls.mode,'eye');
  assert.deepEqual(deck.disposables,[tex]);
});
test('Extra slant transmission decreases monotonically; removing the bank exactly recovers base transmission',()=>{
  for(const mu of [0,.2,.4,.7,1]){
    const base=.83,t=transmission(base,mu),full=transmission(base+MODES.full[2],mu),half=transmission(base+MODES.half[2],mu);
    assert.ok(t>half&&half>full&&full>0);
    assert.ok(Math.abs(full/t-transmission(MODES.full[2],mu))<1e-12);
    assert.equal(transmission(base+MODES.clear[2],mu),t);
  }
  assert.match(reading('full'),/20%/);assert.match(reading('half'),/45%/);
});
test('Wide and portrait flight stay clear; camera, body chart and sunlight remain co-registered',()=>{
  for(const aspect of [1.5,.5])for(let i=0;i<=300;i++){
    const q=pose(T,center,sun,spec.radius,i/300,aspect);
    assert.ok(q.camWorld.distanceTo(center)>1.8*spec.radius);
    assert.ok(q.shipWorld.distanceTo(center)>1.38*spec.radius);
    assert.ok(Math.abs(q.fwdWorld.dot(q.camUpWorld))<1e-6);
  }
  function probe(light){
    const q=pose(T,center,light,spec.radius,VIEWS.night[0]);
    const {z,east,north}=axes(T,light);
    const r=q.camWorld.sub(center).normalize();
    return [r.dot(z),r.dot(east),r.dot(north)];
  }
  const ref=probe(sun);
  for(const light of [new T.Vector3(1,0,0),new T.Vector3(-2,3,.5),new T.Vector3(0,1,0)])
    assert.ok(probe(light).every((v,i)=>Math.abs(v-ref[i])<1e-7));
});

