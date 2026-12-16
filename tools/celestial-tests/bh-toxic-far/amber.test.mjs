import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,exact,frame,pose,META,MODES,VIEWS,SOURCES,BOUNDARY} from '../../../src/celestial-observers/bh-toxic-far/model.js';
import {buildAmber} from '../../../src/celestial-observers/bh-toxic-far/globe.js';

const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM),w=sys.wonders.find(b=>b.id===ID);
const star=new T.Vector3(...sys.starPos),center=new T.Vector3(...w.pos),light=star.clone().sub(center);
const ctx={THREE:T,systemId:SYSTEM,starPos:sys.starPos,wonders:[]};

test('only the registered fictional toxic globe receives the flyby',()=>{
  assert.equal(STAR_SYSTEMS.flatMap(s=>s.wonders.filter(b=>exact(s.id,b))).length,1);
  assert(exact(SYSTEM,w));
  assert.equal(META.bodyId,ID);assert.equal(META.name,w.name);
  assert.equal(sampleBodyShowcase(w,.22,ctx).amberClouds,true);
  for(const other of [{id:'car-toxic'},{ring:true},{parentId:'bh-gas'},{procedural:true},{planetType:'gas'}]){
    assert.equal(exact(SYSTEM,{...w,...other}),false);
  }
  assert(!exact('carina-pillars',w));
  for(const [system,target] of [[SYSTEM,'bh-ice'],[SYSTEM,'bh-gas'],['carina-pillars','car-toxic']]){
    const s=STAR_SYSTEMS.find(x=>x.id===system),body=s.wonders.find(b=>b.id===target);
    assert(!sampleBodyShowcase(body,.23,{...ctx,systemId:s.id,starPos:s.starPos}).amberClouds);
  }
  assert.equal(SOURCES.length,3);assert.match(BOUNDARY,/不能推断成分/);
  assert.match(w.kind,/虚构/);assert.match(w.desc,/不是成分/);
});

test('same sphere, fixed advection field, single reversible uniform and no neighbor leakage',()=>{
  const a=buildAmber(T,w,star),b=buildAmber(T,w,star),c=a.group.userData.amberClouds;
  const {body}=c,{uniforms}=body.material;
  assert.equal(a.group.children.length,1);
  assert.equal(body.geometry.parameters.radius,w.radius);
  const fields=uniforms.weather.value,other=b.group.userData.amberClouds.body.material.uniforms;
  assert.equal(fields.image.data.length,256*256*4);
  assert.deepEqual(fields.image.data,other.weather.value.image.data);
  assert.equal(fields.minFilter,T.LinearMipmapLinearFilter);
  assert(a.disposables.includes(fields));
  const ori=body.quaternion.clone();
  for(const [next,v] of [['uv283',1],['uv365',2],['amber',0]]){
    assert(c.setMode(next));
    assert.equal(MODES[next][2],v);assert.equal(c.mode,next);
    assert.equal(uniforms.uAmberBand.value,v);assert.equal(other.uAmberBand.value,0);
    assert.equal(fields,uniforms.weather.value);assert.equal(body,c.body);
    assert(ori.equals(body.quaternion));
  }
  assert(!c.setMode('__proto__'));assert(!c.setMode('uv'));
  assert.equal(c.mode,'amber');
});

test('moving catalogue center and common local light track camera and cloud field',()=>{
  const {group,update}=buildAmber(T,w,star);
  for(const dir of [light,new T.Vector3(.4,-1,.1),new T.Vector3(0,1,0),new T.Vector3()]){
    const {x,north,z}=frame(T,dir);
    assert(x.clone().cross(north).dot(z)>.999999);
    update(9,dir);
    assert(group.userData.planetBody.quaternion.dot(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,north,z)))>.999999);
  }
  const live=center.clone().add(new T.Vector3(25,-13,55)),u=VIEWS.fork[0];
  const expected=pose(T,live,star.clone().sub(live),w.radius,u);
  const got=sampleBodyShowcase(w,u,{...ctx,wonders:[{id:ID,mesh:{position:live}}]});
  assert(got.camWorld.distanceTo(expected.camWorld)<1e-8);
  assert(got.lookWorld.distanceTo(expected.lookWorld)<1e-8);
});

test('entire continuous path is clear; full-globe presets fit narrow and wide FOV',()=>{
  for(const aspect of [.4,.58,1,1.51,2.2]){
    for(let i=0;i<=200;i++){
      const {camWorld,fwdWorld,camUpWorld,shipWorld}=pose(T,center,light,w.radius,i/200,aspect);
      assert(camWorld.distanceTo(center)>w.radius*1.85);
      assert(shipWorld.distanceTo(center)>w.radius*1.4);
      assert(Math.abs(camUpWorld.dot(fwdWorld))<1e-8);
    }
    for(const name of ['front','curl','dusk']){
      const cam=pose(T,center,light,w.radius,VIEWS[name][0],aspect);
      const toCenter=center.clone().sub(cam.camWorld);
      const halfFov=Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.min(aspect,1));
      assert(cam.fwdWorld.angleTo(toCenter)+Math.asin(w.radius/toCenter.length())<halfFov);
    }
  }
});
