import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../src/explore/cinematic-dives.js';
import {skyFrame,createPass} from '../src/explore/sky-pass.js';
import {exact,MODES,ID,SYSTEM,SUN,POINT,groundArc,basis,pose,VIEWS} from '../src/celestial-observers/dys-icegiant/model.js';
import {buildCloudRelief} from '../src/celestial-observers/dys-icegiant/globe.js';
const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=system.wonders.find(w=>w.id===ID);
const center=new T.Vector3(...spec.pos),star=new T.Vector3(...system.starPos);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,[a,b].join(' != '));

test('scope: only authored dyson-horizon/dys-icegiant, not moons, stations, generated or other routes',()=>{
  const hits=STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w)));
  assert.deepEqual(hits,[spec]);
  for(const patch of [{route:'atlas-orbit:'+ID},{procedural:true},{parentId:'dys-gas'},{ring:false},{isStation:true},{id:'dys-gas'}]){
    assert.equal(exact(SYSTEM,{...spec,...patch}),false);
  }
  assert.equal(exact('imperial-core',spec),false);
});

test('independent ray/sphere first hits match model readout and reverse shader sample',()=>{
  const s=new T.Vector3(...SUN),n=new T.Vector3(...POINT);
  for(const h of [.008,.040]){
    const origin=n.clone().multiplyScalar(1+h);
    const hit=new T.Ray(origin,s.clone().negate()).intersectSphere(new T.Sphere(new T.Vector3(),1),new T.Vector3());
    assert.ok(hit);close(hit.length(),1);close(n.angleTo(hit),groundArc(h));
    const mu=hit.dot(s),t=Math.sqrt(mu*mu+(1+h)**2-1)-mu;
    close(hit.clone().addScaledVector(s,t).distanceTo(origin),0);
  }
  assert.ok(groundArc(.04)>4*groundArc(.008));
  assert.equal(groundArc(.04,.1),null);assert.equal(groundArc(.04,-.4),null);
  close(groundArc(.04,1),0);assert.equal(groundArc(-1),null);
});

test('same native planet, shell and rings: height and cast control change only expected parameters',()=>{
  const {body,veil,ring,group,update}=buildCloudRelief(T,spec,star);
  const ctl=group.userData.cloudRelief,U=body.material.uniforms;
  assert.equal(ctl.mode,null);assert.equal(group.userData.planetBody,body);
  assert.equal(veil.geometry,body.geometry);
  assert.equal(ring.material.uniforms.uReliefSun,veil.material.uniforms.uReliefSun);
  const objectIDs=[body.id,veil.id,ring.id];
  assert.equal(ctl.setMode('wrong'),false);
  assert.equal(ctl.setMode('low'),true);close(veil.scale.x,1.008);
  assert.ok(ctl.readout.includes('1.7%'));assert.equal(U.uIceCloudShadow.value,1);
  ctl.setMode('high');assert.ok(ctl.readout.includes('9.4%'));close(veil.scale.z,1.04);
  close(U.uIceCloudLift.value,MODES.high[1]);
  ctl.setMode('high',false);assert.equal(U.uIceCloudShadow.value,0);
  close(veil.scale.y,1.04);close(U.uIceCloudLift.value,.04);
  const next=new T.Vector3(0,1,0);
  update(8,next);assert.deepEqual(U.uReliefSun.value.toArray(),SUN);
  assert.deepEqual([body.id,veil.id,ring.id],objectIDs);
  ctl.natural();assert.equal(ctl.mode,null);assert.equal(U.uIceCloudShadow.value,1);
  close(U.uReliefSun.value.y,basis(T,spec).y.y);close(veil.scale.x,1.008);
});

test('ordinary polar route uses this exact ring plane; live movie tracks translated center and stays outside both layers',()=>{
  const {group,ring}=buildCloudRelief(T,spec,star),{y}=basis(T,spec);
  const frame=skyFrame({spec,mesh:group},system.starPos);
  close(new T.Vector3(0,1,0).applyQuaternion(frame).dot(y),1);
  assert.equal(createPass({spec,mesh:group},system.starPos).title,'磁极长夜');
  const r=spec.radius;
  group.position.add(new T.Vector3(-131,2,55));
  for(const aspect of [.52,1.45,2.1]){
    for(let i=0;i<=400;i++){
      const p=sampleBodyShowcase(spec,i/400,{THREE:T,systemId:SYSTEM,wonders:[{...spec,mesh:group}],aspect});
      assert.equal(p.cloudRelief,true);
      close(p.fwdWorld.dot(p.camUpWorld),0);
      for(const loc of [p.shipWorld,p.camWorld]){
        const offset=loc.clone().sub(group.position);assert.ok(offset.length()>r*1.14);
        if(Math.abs(y.dot(offset))<.05*r)assert.ok(offset.length()>2.01*r);
      }
    }
    for(const u of [VIEWS.rings[0],VIEWS.dusk[0]]){
      const p=pose(T,group.position,spec,u,aspect);
      const camera=new T.PerspectiveCamera(p.fov,aspect,.01,1e4);
      camera.position.copy(p.camWorld);camera.up.copy(p.camUpWorld);camera.lookAt(p.lookWorld);camera.updateMatrixWorld();
      group.updateMatrixWorld(true);
      for(let j=0;j<128;j++){
        const f=j*Math.PI/64,v=new T.Vector3(1.94*r*Math.cos(f),0,1.94*r*Math.sin(f));
        v.applyMatrix4(ring.matrixWorld).project(camera);
        assert.ok(Math.abs(v.x)<.99 && Math.abs(v.y)<.99,JSON.stringify([aspect,u,v]));
      }
    }
  }
});
