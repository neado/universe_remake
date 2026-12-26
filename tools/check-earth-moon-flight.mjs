import assert from 'node:assert/strict';
import * as T from 'three';
import { advanceApproach, approachPose, approachLabel, ORBIT_LEVEL } from '../src/scene/planet-approach.js';
import { flightWorld, flightProfile, flightReadout, flightTelemetry } from '../src/scene/earth-moon-flight.js';
import { flightDials } from '../src/ui/flight-console.js';
import { landingPreflight } from '../src/scene/landing-preflight.js';
import { captureFlyby, captureEntryView, createEntryDome, moveFlightOrbit,
  frameOrbitSkiff, frameWorldEntry, orientFlightSun, prepareFlightOrbit } from '../src/scene/entry-view.js';
import { updateCompanion, companionOrigin, surfaceSun } from '../src/scene/earth-moon-view.js';

const near=(a,b,e=1e-5)=>assert(Math.abs(a-b)<e,a+' vs '+b);
{
  const route={level:ORBIT_LEVEL,world:'earth',reveal:2};
  const dials=()=>flightDials(route,ORBIT_LEVEL,flightTelemetry(route.level,ORBIT_LEVEL,route));
  assert.equal(dials().velocity,'—');
  route.reveal=0;
  assert.equal(dials().altitude,'400.0');
  assert.equal(dials().speedUnit,'km/s');
  route.hold=true;
  assert.equal(dials().speedArc,0);
  const low=flightDials({level:1,manual:{}},ORBIT_LEVEL,{height:24,speed:75});
  assert.deepEqual([low.altitude,low.altitudeUnit,low.velocity,low.speedUnit],['24','m','270','km/h']);
  const relative=flightDials({level:ORBIT_LEVEL/2},ORBIT_LEVEL,{});
  assert.deepEqual([relative.altitude,relative.altitudeUnit,relative.velocity],['50','%','—']);
}
{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),root=new T.Group();
  const g=new T.BoxGeometry(),m=new T.MeshStandardMaterial();
  const solid=new T.Mesh(g,m),batch=new T.InstancedMesh(g,m,1);
  scene.add(root);
  root.add(solid,batch,new T.Mesh(g,m));
  solid.visible=false;
  let ready=false,linked=0,compiled=0;
  const properties={programs:new Map()};
  const renderer={properties:{get:()=>properties},compile(list,cam,target){
    assert.equal(target,scene);
    assert.equal(cam,camera);
    assert.equal(list.children.length,1);
    const item=list.children[0];
    assert.equal(item.material,m);
    const program={isReady:()=>ready,getAttributes(){linked++;},getUniforms(){assert(ready);}};
    properties.programs.set(!!item.isInstancedMesh,program);
    compiled++;
    return new Set([m]);
  }};
  const next=landingPreflight(renderer,camera,scene,[root]);
  for(let i=0;i<10;i++)assert(!next());
  assert.equal(compiled,2);
  assert.equal(linked,0);
  ready=true;
  assert(!next() && next());
  assert.equal(linked,2);
  assert(!solid.visible && solid.parent===root && batch.parent===root && root.children.length===3);
}
{
  // Exercise the actual draw queue separately from link readiness. Geometry
  // with shared finishes must be uploaded individually, with no state leaks.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),root=new T.Group();
  const light=new T.DirectionalLight(),mat=new T.MeshStandardMaterial();
  const box=new T.BoxGeometry(),sphere=new T.SphereGeometry();
  box.setDrawRange(3,15);
  const original=new T.Mesh(box,mat),instances=new T.InstancedMesh(box,mat,8);
  original.visible=false;
  original.receiveShadow=true;
  instances.castShadow=true;
  const trim=new T.MeshStandardMaterial({side:T.DoubleSide});
  const panels=new T.Mesh(box,[mat,trim]);
  panels.castShadow=true;
  root.add(original,new T.Mesh(sphere,mat),instances,new T.Mesh(box,mat),panels);
  scene.add(light,root);
  const rect=new T.Vector4(8,10,640,320),initial=rect.clone();
  const seen=[],depth=[];
  let offscreen=true;
  const renderer={autoClear:true,autoClearColor:true,shadowMap:{enabled:true,autoUpdate:true,needsUpdate:true},
    compile:()=>new Set(),getRenderTarget:()=>offscreen?{}:null,getScissor:out=>out.copy(rect),
    getScissorTest:()=>false,setScissorTest:enabled=>{renderer.scissor=enabled;},
    setScissor:(x,y,w,h)=>x.isVector4?rect.copy(x):rect.set(x,y,w,h),
    render(stage,cam) {
      const probe=stage.children.at(-1);
      assert(stage.children.includes(light) && cam===camera && stage!==scene);
      assert(renderer.scissor && rect.z===1 && rect.w===1);
      assert.equal(probe.geometry.drawRange.count,3);
      assert.equal(probe.material,seen.length===3?trim:mat);
      assert.equal(probe.castShadow,renderer.shadowMap.autoUpdate);
      depth.push(probe.castShadow);
      if(probe.isInstancedMesh)assert.equal(probe.count,1);
      seen.push(probe.geometry);
    }
  };
  const next=landingPreflight(renderer,camera,scene,[root]);
  for(let i=0;i<10;i++)assert(!next());
  assert.equal(seen.length,0);
  offscreen=false;
  let done=false;
  for(let i=0;i<40&&!done;i++){
    const before=seen.length;
    done=next();
    assert(seen.length-before<=3);
  }
  assert(done);
  assert.deepEqual(seen,[box,sphere,box,box]);
  assert.deepEqual(depth,[true,false,true,true]);
  const restored=()=>{
    assert(rect.equals(initial)&&!renderer.scissor);
    assert(renderer.shadowMap.autoUpdate&&renderer.shadowMap.needsUpdate);
    assert(!original.castShadow&&instances.castShadow&&panels.material[1]===trim);
    assert.equal(instances.count,8);
    assert.deepEqual(box.drawRange,{start:3,count:15});
    assert.equal(sphere.drawRange.count,Infinity);
    assert(!original.visible && original.parent===root && light.parent===scene);
  };
  restored();
  renderer.render=()=>{throw new Error('interrupted preflight');};
  const interrupt=landingPreflight(renderer,camera,scene,[root]);
  assert.throws(()=>{for(let i=0;i<20;i++)interrupt();},/interrupted preflight/);
  restored();
}
const summary=[];
for(const world of ['earth','moon']) {
  const p=flightProfile(world), lunar=world==='moon';
  const route={level:ORBIT_LEVEL,direction:-1,world,turn:0};
  const at=s=>p.pose(1-s/p.duration);
  const start=at(0), end=at(p.duration), boundary=at(8);
  near(start.height,lunar?100000:400000);
  near(boundary.height,lunar?15240:121920);
  const rotationSpeed=2*Math.PI*(p.radiusKm*1000+boundary.height)/(lunar?27.32166*86400:86164.09);
  near(Math.atan2(boundary.sink,boundary.horizontal+rotationSpeed)*180/Math.PI,lunar?0:1.55,.001);
  near(end.height,0);near(end.horizontal,0);near(end.z,7);near(end.yaw,0);near(end.pitch,0);
  near(end.sink,lunar ? .48 : .7);
  assert.equal(flightWorld({id:world,isMoon:lunar}),world);
  assert.equal(flightWorld({id:world,isMoon:lunar,procedural:true}),null);
  assert.equal(flightWorld({id:world,isMoon:lunar,systemId:'sol'},lunar,'elsewhere'),null);
  assert.equal(flightWorld({id:world,isMoon:lunar},lunar,'elsewhere'),null);
  assert.match(flightReadout(ORBIT_LEVEL,ORBIT_LEVEL,route),lunar?/100\.0 km/:/400\.0 km/);
  assert.match(approachLabel(ORBIT_LEVEL*.73,lunar,-1,'air',world),lunar?/动力制动/:/受热/);
  let last=start, peakHeat=start,peakQ=start, samples=0;
  for(let i=0;i<=p.duration*100;i++) {
    const f=1-i/(100*p.duration);
    const k=approachPose(f*ORBIT_LEVEL,lunar?'vacuum':'air',world);
    assert(Object.values(k).every(Number.isFinite));
    assert(k.sink>=-1e-6 && k.height<=last.height+.001 && k.arc<=last.arc+.01 && k.time>=last.time);
    assert(k.horizontal>=0 && k.height>=0 && k.q>=0 && k.heat>=0 && k.heat<=1);
    if(lunar) assert(k.heat===0 && k.q===0 && k.bank===0 && k.yaw===0);
    if(k.heat>peakHeat.heat) peakHeat=k;
    if(k.q>peakQ.q) peakQ=k;
    if (i && k.time>last.time) {
      const rate=(last.arc-k.arc)/(k.time-last.time);
      const expected=v=>v.horizontal/(1+v.height/(1000*p.radiusKm));
      // A 10 ms playback step can straddle a change in commanded deceleration.
      const low=Math.min(expected(last),expected(k)), high=Math.max(expected(last),expected(k));
      assert(rate>=low-.02 && rate<=high+.02);
    }
    samples++;
    last=k;
  }
  if (!lunar) assert(peakHeat.height>peakQ.height && peakQ.q>1000 && peakHeat.heat>.4 && Math.abs(at(17).bank)>.03);
  else assert(at(16).pitch>.45);
  for(const h of [500,5200,13000,78500]) near(p.pose(p.join(h)).height,h,.1);
  for(let i=0;i<60;i++) advanceApproach(route,1/60);
  near(route.level,ORBIT_LEVEL*(1-1/p.duration));
  const level=route.level;
  route.hold=true;advanceApproach(route,.2);near(level,route.level);
  assert.match(flightReadout(level,ORBIT_LEVEL,route),/0 m\/s$/);
  route.hold=false;route.direction=1;
  for(let i=0;i<8;i++)advanceApproach(route,.2);
  near(route.turn,1);near(route.level,level);
  advanceApproach(route,.2);assert(route.level>level);
  const stage={scale:{radius:1000,flightWorld:world},primary:new T.Group()};
  const player={x:0,z:0,orbitY:1000*(1+p.orbitKm/p.radiusKm),yaw:0,pitch:-.06};
  const initial=player.orbitY;
  for(let i=0;i<400;i++)moveFlightOrbit(stage,player,1,.1,0);
  near(Math.hypot(player.x,player.orbitY,player.z),initial);
  const cam=new T.PerspectiveCamera();
  const flyby=captureFlyby(cam,{position:new T.Vector3(0,20,0),velocity:new T.Vector3(0,0,-3),
    approachCandidate:{id:world,altitudeRatio:31/p.radiusKm}},new T.Vector3(),world);
  near(p.pose(flyby.fraction).height,31000,.1);
  const dome=createEntryDome(p), u=dome.material.uniforms;
  updateCompanion(u,p,dome.userData.origin,end,0);
  const angle=360/Math.PI*Math.asin(u.discRadius.value);
  near(angle,lunar?1.90:.52,.012);
  if (lunar) {
    assert(u.companion.value.y>.24);
    updateCompanion(u,p,companionOrigin(world,{latitudeDeg:0,longitudeDeg:180}),end,0);
    assert(u.companion.value.y<-.999);
    assert(!dome.material.fragmentShader.includes('cloudNoise('));
  }
  dome.geometry.dispose();u.rock.value.dispose();dome.material.dispose();
  summary.push({world,samples,peakHeatM:lunar?null:Math.round(peakHeat.height),
    peakPressurePa:Math.round(peakQ.q),companionDeg:+angle.toFixed(3),playback:p.duration});
}
assert.equal(flightWorld({id:'moon',parentId:'jupiter'},true),null);
assert.equal(flightWorld({id:'moon'},false),null);
assert.equal(flightProfile('titan'),null);

// Compare the first approach frame with the exact outgoing tangent frame.
const rows=[];
const v=()=>new T.Vector3();
for(const id of ['earth','moon']){
 const profile=flightProfile(id);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,16/9,.05,9000);
 const scale={radius:1340,flightWorld:id},primary=new T.Group(),group=new T.Group();
 const polar=v().set(0,1,0).applyAxisAngle(v().set(1,0,0),.41887902);
 primary.position.copy(polar).multiplyScalar(-scale.radius*(1+profile.orbitKm/profile.radiusKm));
 const stage={scale,primary,group};
 const control=id==='earth'?'uEarthObservation':'uIceMode';
 primary.material={uniforms:{[control]:{value:0}}};
 const station=new T.Group();station.name='grand-orbit-earth-observatory';group.add(station);
 const orbit=prepareFlightOrbit(scene,stage,new T.Group(),new T.Group(),0,0,null);
 const sky=new T.Group(),pilot=new T.Group(),ship=new T.Group();pilot.userData.engines=[];
 ship.userData.engines=[];ship.userData.animate=()=>{};
 const u=sky.userData.skyUniforms={uSunDirection:{value:v()}};
 const approach={profile,entryDome:createEntryDome(profile),frame(){}};
 const rig={state:{},camera,goal:v(),offset:v(),direction:v(),target:v(),aim:v(),height:756,
  angles:new T.Euler(),setFov(value){camera.fov=value;},
  data:{approach,pilot,sky,stars:new T.Group(),solarTime:0,grandOrbit:stage}};
 const frame=(p,turn,first,entryView)=>{
    orientFlightSun(surfaceSun(u.uSunDirection.value,id,.58),p,id==='earth');
    if (id==='earth') assert(u.uSunDirection.value.y>.4,'guided entry begins on the sunlit side');
    frameWorldEntry(rig,{turn,entryView},.15,first,p);
    assert(camera.position.toArray().every(Number.isFinite));
 };
 for(const first of [true,false])for(const yaw of [0,1.4,Math.PI,-2.5]){
  const player={altitude:profile.orbitKm,yaw,bank:.12,pitch:-.12,camera:first?'first':'third',throttle:25};
  camera.fov=first?74:58;
  frameOrbitSkiff(rig,player,first,ship,stage);
  camera.up.copy(polar);camera.lookAt(rig.aim);orbit(camera,756,false);
  const local=new T.Quaternion().setFromUnitVectors(polar,v().set(0,1,0));
  const prev=camera.getWorldDirection(v()).applyQuaternion(local);
  const before=v().set(0,0,-1).applyQuaternion(ship.quaternion).applyQuaternion(local);
  const call=captureEntryView(rig,player);
  frame(profile.pose(call.fraction),0,first,call);
  const now=rig.direction.clone(), after=v().set(0,0,-1).applyQuaternion(pilot.quaternion);
  const diff=before.distanceTo(after), eye=now.distanceTo(prev);
  assert(diff<1e-6 && eye<1e-6);
  const orbital=scene.children.at(-1).material.uniforms,flight=approach.entryDome.material.uniforms;
  assert(station.visible && !primary.visible);
  assert.equal(orbital[control],primary.material.uniforms[control]);
  assert.notEqual(orbital[control],flight[control]);
  for(const k of ['h','longitude','crossTrack','fas','cloudTime']) assert(Math.abs(orbital[k].value-flight[k].value)<1e-5,k);
  for(const k of ['sun','companion']) assert(orbital[k].value.distanceTo(flight[k].value)<1e-6);
  let max=0;
  for(let i=1;i<=profile.duration*60;i++){
    const prev=rig.direction.clone();
    frame(profile.pose(1-i/(profile.duration*60)),0,first,call);
    max=Math.max(max,prev.angleTo(rig.direction)*180/Math.PI);
  }
  assert(max<3);
  rows.push(max);
 }
 const capture = { fraction: 1, first: true, pitch: .4, yaw: 1.4, startYaw: 0 };
 const route = { entryView: capture, turn: 0 };
 frameWorldEntry(rig,route,.15,true,profile.pose(1-4/profile.duration));
 assert.equal(route.captureBlend,0);
 const earlier = profile.pose(1-1/profile.duration);
 // Fly back inside the original handoff interval, then command descent again.
 route.turn=1;
 frameWorldEntry(rig,route,.15,true,earlier);
 route.turn=0;
 frameWorldEntry(rig,route,.15,true,earlier);
 const resumed = rig.direction.clone();
 frameWorldEntry(rig,{turn:0},.15,true,earlier);
 near(resumed.distanceTo(rig.direction),0);
}
console.log(JSON.stringify({status:'PASS',summary,handovers:rows.length,maxAngleAt60Hz:Math.max(...rows)}));
