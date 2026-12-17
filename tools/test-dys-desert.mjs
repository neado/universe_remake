import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../src/explore/cinematic-dives.js';
import {planPass} from '../src/explore/sky-navigation.js';
import {ID, SYSTEM, VIEWS, exact} from '../src/celestial-observers/dys-desert/model.js';
import {buildSlideRunout} from '../src/celestial-observers/dys-desert/globe.js';

const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const spec=system.wonders.find(s=>s.id===ID);
const center=new T.Vector3(...spec.pos);
const star=new T.Vector3(...system.starPos);

test('only the registered inner desert planet gets the custom sequence',()=>{
 assert.deepEqual(STAR_SYSTEMS.flatMap(s=>s.wonders?.filter(w=>exact(s.id,w)).map(w=>w.id)??[]),[ID]);
 for(const patch of [{parentId:'dys-gas'},{id:'dys-gas-moon'},{procedural:true},{planetType:'ice'},{isComet:true},{isStation:true},{isStarAnchor:true}]){
  assert.equal(exact(SYSTEM,{...spec,...patch}),false);
 }
 assert.equal(exact('cygnus-binary',spec),false);
 const item={spec,mesh:new T.Group()};
 item.mesh.position.copy(center);
 assert.equal(planPass(item,system.starPos).title,'沙海潮汐');
});

test('the moving native track stays clear of the surface; sibling keeps its own camera',()=>{
 const ctx={THREE:T,systemId:SYSTEM,wonders:system.wonders,starPos:system.starPos};
 const sibling=system.wonders.find(w=>w.id==='dys-gas-moon');
 assert.equal(sampleBodyShowcase(sibling,.5,ctx).cryoVeil,true);
 for(const aspect of [.52,1.5,2.1]){
  let last;
  for(let i=0;i<=500;i++){
   const q=sampleBodyShowcase(spec,i/500,{...ctx,aspect});
   assert.equal(q.slideRunout,true);
   assert.ok(q.camWorld.distanceTo(center)>1.07*spec.radius);
   assert.ok(q.shipWorld.distanceTo(center)>1.02*spec.radius);
   assert.ok(Math.abs(q.camUpWorld.dot(q.fwdWorld))<1e-6);
   if(last)assert.ok(last.distanceTo(q.camWorld) < .16*spec.radius*(1+1.4*Math.max(0,1.1-aspect)));
   last=q.camWorld;
  }
 }
 assert.ok(Object.keys(VIEWS).length>=5);
});

test('left and right lobes independently raise the mesh; fixed mesa and headwall; lighting follows the orbit again on release',()=>{
 const {group,body,update}=buildSlideRunout(T,spec,star);
 const ui=group.userData.slideRunout, a=body.geometry.attributes, u=body.material.uniforms;
 const [bed,left,both]=ui.profiles;
 const mid=(bed.length-1)/2;
 assert.ok(bed[mid]-.5*(bed[mid-52]+bed[mid+53])>.038);
 assert.ok(both.every((h,i)=>i>mid+4||left[i]===h));
 assert.ok(left.every((h,i)=>i<mid-4||bed[i]===h));
 assert.ok(a.position.count>100000);
 assert.ok(ui.peak>.018 && ui.peak<.047 && ui.peak===u.uPeak.value);
 let darkening=0,illumination=0;
 let reliefL=0,reliefR=0,shadowR=0,shadowL=0,normalR=0,normalL=0;
 for(let i=0;i<a.position.count;i++){
  const p=new T.Vector3().fromBufferAttribute(a.position,i), x=p.x/p.length(),y=p.y/p.length();
  const n=new T.Vector3().fromBufferAttribute(a.normal,i);
  const nw=new T.Vector3().fromBufferAttribute(a.westNormal,i);
  const nb=new T.Vector3().fromBufferAttribute(a.basementNormal,i);
  const baseline=a.priorRadii.getX(i), west=a.priorRadii.getY(i);
  if(p.length()-west>.002)reliefR++;
  if(west-baseline>.002)reliefL++;
  if(Math.abs(a.visibility.getY(i)-a.visibility.getZ(i))>.25)shadowR++;
  darkening+=Math.max(0,a.visibility.getY(i)-a.visibility.getZ(i));
  illumination+=Math.max(0,a.visibility.getY(i)-a.visibility.getX(i));
  if(Math.abs(a.visibility.getX(i)-a.visibility.getY(i))>.25)shadowL++;
  if(n.distanceTo(nw)>.1)normalR++;
  if(nw.distanceTo(nb)>.1)normalL++;
  if((Math.abs(x)<.01&&Math.abs(y+.027)<.04)||y>.24||y<-.17){
   assert.ok(Math.abs(p.length()-baseline)<.00001&&baseline===west);
  }
 }
 // Sunlit western apron should not be as dark as the sheltered east arm.
 // Both must alter real self-shadowing; require both signed responses.
 assert.ok(Math.min(reliefL,reliefR,normalL,normalR)>2000);
 assert.ok(Math.min(shadowL,shadowR)>100 && shadowL+shadowR>1000);
 assert.ok(shadowR>shadowL && darkening>200 && illumination>10);
 for(const [key,k] of [['both',2],['west',1],['bed',0],['depth',3],['both',2]]){
  assert.equal(ui.setMode(key),true);
  assert.equal(u.uRunoutLayer.value,k);
  if(k===3)assert.ok(body.material.fragmentShader.includes('vDepth/uPeak'));
 }
 assert.equal(ui.setMode('bogus'),false);assert.equal(ui.mode,'both');
 const direction=new T.Vector3(.6,.2,-.74).normalize(),initial=u.uSlideDay.value.clone();
 ui.lock(true);
 const fixed=u.uSlideDay.value.clone();
 update(13,direction);
 assert.equal(u.uSlideLock.value,1);assert.ok(u.uSlideDay.value.equals(fixed));
 ui.lock(false);
 assert.equal(u.uSlideLock.value,0);assert.ok(u.uSlideDay.value.distanceTo(initial)>.2);
 assert.ok(u.uSlideDay.value.clone().applyQuaternion(body.quaternion).distanceTo(direction)<1e-6);
 body.geometry.dispose();body.material.dispose();
});
