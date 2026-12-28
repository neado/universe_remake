import assert from 'node:assert/strict';
import * as T from 'three';
import {AtlasScene} from '../src/scene.js';
import {terrainHeight,SOLAR_BODIES} from '../src/world-data.js';
import {createMotion} from '../src/aurora-motion.js';
import {createSurvey} from '../src/aurora-survey.js';
import {prepareCourtyard} from '../src/courtyard-play.js';
import {marsEcoCover,MARS_ECOSPHERE_RADIUS,MARS_ECOSPHERE_RISE} from '../src/scene/mars-ecosphere.js';
import {MARS_POND,marsPondLevel,wetlandMasks} from '../src/scene/mars-eco-landscape.js';
import {MARS_FARM_NAME} from '../src/scene/mars-eco-farm.js';
function native(id,systemId,procedural=false,isMoon=false,legacy=false) {
  const seed='ATLAS-7:'+id;
  const body=SOLAR_BODIES.find(v=>v.id===(isMoon?'earth':id))||SOLAR_BODIES[3];
  const surfaceTarget={id,seed,procedural,isMoon,systemId,name:id,
    visualBody:isMoon?body.moons[0]:{...body,id}};
  const survey=createSurvey(surfaceTarget,new Set()),ground=(x,z)=>terrainHeight(x,z,seed);
  // Match enterSurface: the Earth exclusion case uses the dock's real hatch.
  if(id==='earth' && !procedural && !isMoon) prepareCourtyard(survey);
  const state={surfaceTarget,survey,surfaceDelta:.035,motion:createMotion(),ground,
    player:{x:0,z:0,yaw:0,pitch:0,jetpackHeight:0,altitude:0,camera:'first'},
    sunPreset:'day',weatherMode:'auto',reduceEffects:false,seed:'ATLAS-7',selectedPlanet:legacy?id:null};
  const world=Object.assign(Object.create(AtlasScene.prototype),{
    renderer:{extensions:{has:()=>false}},
    scene:new T.Scene(),state,seed,ratio:1,view:'surface',getCachedEnvMap(){return null;},
    balanceSurfaceResolution(){},camera:new T.PerspectiveCamera(50,1,.05,2500),
    goal:new T.Vector3(),offset:new T.Vector3(),target:new T.Vector3(),aim:new T.Vector3(),
    direction:new T.Vector3(),angles:new T.Euler(0,0,0,'YXZ'),time:1,qualityMode:'low',
  });
  world.buildSurface(survey.sites);return world;
}
const world=native('mars','sol'),{field,terrain}=world.data,{ecosphere:eco}=field;
assert.ok(eco);
const center=eco.layout.relay;
assert.deepEqual([center.x,center.z], [3,-23]);
assert.equal(MARS_ECOSPHERE_RADIUS,54);
assert.equal(MARS_ECOSPHERE_RISE,29);
assert.equal(world.state.survey.step,0);
assert.equal(eco.sample({x:center.x,z:center.z}), 'offline');
const dome=eco.root.getObjectByName('Ecosphere / terrain-following forming shield');
const water=eco.water;
assert.ok(!dome.visible);
assert.ok(dome.material.transparent && dome.material.forceSinglePass && !dome.material.depthWrite);
assert.equal(eco.stats.waterDraws,0);
const level=(p,y=0)=>eco.sample({x:center.x+p[0],z:center.z+p[1],altitude:y});
assert.equal(level([54,0]),'outside');
assert.equal(level([53.5,0],14),'outside');
assert.equal(level([0,0],30),'outside');
assert.equal(level([0,0],-.2),'outside');
assert.equal(level([53.4,0]),'offline');
const comparison=JSON.stringify(world.state.survey.sites);
const at=[-3,30];
world.state.player.x=world.state.survey.sites[0].x;
world.state.player.z=world.state.survey.sites[0].z;
for(let i=0;i<5;i++)world.updateSurface(.035);
assert.equal(eco.sample(world.state.player),'offline');
const fdt=.035;
world.state.survey.step=4;
world.updateSurface(fdt);
assert.ok(dome.visible&&dome.material.uniforms.uPower.value<.99);
assert.equal(eco.sample(world.state.player),'offline');
for(let i=0;i<30;i++){world.time+=fdt;world.updateSurface(fdt);}
assert.equal(eco.sample(world.state.player),'protected');
assert.equal(level([53.4,0]),'protected');
assert.equal(level([54.01,0]),'outside');
assert.equal(level([53.4,0],20),'outside');
assert.equal(level([0,0],MARS_ECOSPHERE_RISE-.001),'protected');
assert.equal(level([0,0],MARS_ECOSPHERE_RISE),'outside');
assert.equal(JSON.stringify(world.state.survey.sites),comparison);
assert.ok(water.time.value>0);
world.state.reduceEffects=true;
world.updateSurface(fdt);assert.equal(water.time.value,0);
world.state.survey.step=3;
world.updateSurface(fdt);assert.equal(level([0,0]),'offline');assert.ok(!dome.visible);
const maskCoverage={covered:0,inside:0,planted:0,foot:0,service:0,water:0,edgeGreen:0,outside:0};
for(let z=-60;z<=60;z++)for(let x=-60;x<=60;x++){
  const masks=marsEcoCover(x,z,eco.layout),r=Math.hypot(x,z);
  if(r>=54){assert.deepEqual(masks,[0,0,0,0]);maskCoverage.outside++;continue;}
  maskCoverage.inside++;
  if(Math.max(...masks)>.6)maskCoverage.covered++;
  if(masks[0]>.71){maskCoverage.planted++;if(r>51)maskCoverage.edgeGreen++;}
  if(masks[1]>.71)maskCoverage.foot++;
  if(masks[2]>.71)maskCoverage.service++;
  if(masks[3]>.71)maskCoverage.water++;
}
assert(maskCoverage.covered/maskCoverage.inside>.90);
assert(maskCoverage.planted/maskCoverage.inside>.78 && maskCoverage.edgeGreen>100);
assert(maskCoverage.foot>190&&maskCoverage.service>300&&maskCoverage.water>80);
assert.ok(marsEcoCover(eco.layout.gate.x,eco.layout.gate.z,eco.layout)[0]<.05);
assert.ok(marsEcoCover(eco.layout.pad.x,eco.layout.pad.z,eco.layout)[0]<.05);
assert.ok(marsEcoCover(eco.layout.warden.x,eco.layout.warden.z,eco.layout)[0]<.05);
assert.ok(marsEcoCover(eco.layout.wing.x,eco.layout.wing.z,eco.layout)[0]<.05);
// Water is carried directly by the terrain shader, so no independent
// mesh can float through the original terrain in a coarse LOD or add collision.
assert.ok(terrain.geometry.index.count>0 && !eco.root.children.some(o=>/watercourse/i.test(o.name)));
let sectorCount=0, n=0;
const m=new T.Matrix4(), o=new T.Vector3();
eco.root.traverse(mesh=>{
  if(!mesh.isInstancedMesh||mesh.name!=='Ecosphere / sector ground cover')return;
  assert.ok(mesh.boundingSphere!==null&&mesh.frustumCulled);
  sectorCount++;
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);o.setFromMatrixPosition(m);
    const x=o.x-center.x,z=o.z-center.z;
    assert.ok(Math.hypot(x,z)<53.1);
    assert(marsEcoCover(x,z,eco.layout)[0]>.90);
    assert(Math.abs(o.y-world.state.ground(o.x,o.z)-.018)<.00001);
    for (const [dx,dz] of [[0,.42],[0,-.42],[.42,0],[-.42,0]])assert(marsEcoCover(x+dx,z+dz,eco.layout)[0]>.79);
    n++;
  }
});
assert(n>1600&&n<4100);
assert(sectorCount<=16);
// The basin follows real ground height, and its inlet is continuously
// connected to the original canal in the same terrain mask.
const pond=MARS_POND, height=eco.layout.sample;
const wetLevel=marsPondLevel(height);
const oldLevel=height(-14.4,-8.7)+.038;
const wet=[], oldWet=[];
let dryUpland=0, exposedShore=0;
const unit=.25;
const key=(ix,iz)=>ix+','+iz;
for(let ix=-34/unit;ix<=-5/unit;ix++)for(let iz=-23/unit;iz<=4/unit;iz++){
  const x=ix*unit,z=iz*unit,s=T.MathUtils.smoothstep;
  const before=(1-s(Math.hypot((x+14.4)/6.15,(z+8.7)/4.78),.79,1.07))*
    (1-s(height(x,z),oldLevel-.019,oldLevel+.012));
  const q=wetlandMasks(x,z,height,-28.8);
  // The uphill half of the tilted oval is not a paved maintenance yard.
  // Sample its interior, away from the artificial inlet and east access strip.
  if(x<-10 && z<-10 && Math.hypot((x-pond.x-pond.lean*(z-pond.z))/pond.rx,(z-pond.z)/pond.rz)<.78) {
    const above=height(x,z)-wetLevel;
    if(above>.1){
      assert.ok(q.water<.01 && q.bank<.05,'dry upper slope must not turn into a grey service slab');
      dryUpland++;
    } else if(above>.023 && above<.04){
      assert.ok(q.pond===0 && q.bank>.3,'a thin exposed margin remains at the waterline');
      exposedShore++;
    }
  }
  if(before>.55)oldWet.push(key(ix,iz));
  if(q.pond>.55){
    assert.ok(height(x,z)<wetLevel+.023);
    assert.ok(Math.hypot((x-pond.x-pond.lean*(z-pond.z))/pond.rx,(z-pond.z)/pond.rz)<1.03);
    assert.ok(x< -8.2,'east access strip stays dry');
    wet.push(key(ix,iz));
  }
}
const wetCells=new Set(wet);
assert.ok(dryUpland>100 && exposedShore>0,'sample both high ground and the exposed pond margin');
assert.ok(wet.length/oldWet.length>=3.4 && wet.length/oldWet.length<5,
  'genuinely enlarge the wet basin, but not into a closed field-sized sheet');
assert.ok(oldWet.every(cell=>wetCells.has(cell)),'retain the old pond footprint');
const visited=new Set(),wetConnected=new Set(),queue=[];
function visit(ix,iz) {
  const cell=key(ix,iz),x=ix*unit,z=iz*unit;
  if(x< -34||x> -6||z< -20||z> -1||visited.has(cell))return;
  visited.add(cell);
  const m=marsEcoCover(x,z,eco.layout);
  if(m[3]>.47){
    assert.equal(m[1],0,'pond and approach waters must not enter the foot route');
    if(wetCells.has(cell))wetConnected.add(cell);
    queue.push([ix,iz]);
  }
}
for(let x=-30.5;x< -26;x+=unit)visit(Math.round(x/unit),Math.round(-8.5/unit));
for(let i=0;i<queue.length;i++){
  const [ix,iz]=queue[i];visit(ix+1,iz);visit(ix-1,iz);visit(ix,iz+1);visit(ix,iz-1);
}
assert.equal(wetConnected.size,wetCells.size,'every expanded pond water cell joins the existing canal');
for(const p of [eco.layout.gate,eco.layout.pad,eco.layout.ray,eco.layout.warden,eco.layout.wing]){
  for(const [dx,dz] of [[0,0],[-1,0],[1,0],[0,1],[0,-1]]){
    assert.equal(marsEcoCover(p.x+dx,p.z+dz,eco.layout)[3],0,
      'known gate, vehicle, and survey anchors/floors remain dry');
  }
}
assert.ok(eco.stats.trees>=29&&eco.stats.shrubs>=60&&eco.stats.groveBatches<=18);
for(const p of eco.landscape.locations){
  assert.ok(marsEcoCover(p.x,p.z,eco.layout)[0]>.90&&Math.hypot(p.x,p.z)<49.8);
  assert.equal(p.y,height(p.x,p.z));
}
const farm=eco.farm.root, anchor=world.data.colonyBase.userData.wingAnchor;
assert.equal(farm.name,MARS_FARM_NAME);
assert.equal(farm.position.x,anchor.x);
assert.equal(farm.position.z,anchor.z);
assert.equal(farm.position.y,anchor.ground);
assert.equal(eco.farm.levels.length,3);
const wing=world.data.colonyBase.getObjectByName('Research wing');
assert.ok(wing.getObjectByName('Greenhouse canopy')&&!wing.getObjectByName('Greenhouse canopy').visible);
const footprint=world.data.surfaceObstaclesDocked.find(o=>o.kind==='station-wing-biosphere');
assert.equal(footprint.r,2.45);
const glass=farm.getObjectByName('Laminated forming glass / full sightline');
assert.ok(glass.material.transparent&&glass.material.forceSinglePass&&!glass.material.depthWrite);
const carrier=farm.getObjectByName('Automation / vertically moving crate shuttle');
const picker=farm.getObjectByName('Automation / horizontal tray inspection arm');
const indicator=farm.children.find(m=>m.userData.details?.includes('Health datum holds powering status'));
const trays=farm.children.flatMap(o=>o.userData.details??[o.name]).filter(n=>n.startsWith('Mineral crop deck'));
assert.equal(trays.length,3);
assert.ok(indicator&&carrier&&picker);
let submits=0;
farm.updateWorldMatrix(true,true);
farm.traverse(mesh=>{
 if(!mesh.isMesh)return;
 submits++;
 const p=mesh.geometry.attributes.position, a=new T.Vector3(), mx=new T.Matrix4();
 for(let k=0;k<(mesh.isInstancedMesh?mesh.count:1);k++){
  if(mesh.isInstancedMesh)mesh.getMatrixAt(k,mx);
  for(let j=0;j<p.count;j++){
    a.fromBufferAttribute(p,j);
    if(mesh.isInstancedMesh)a.applyMatrix4(mx);
    mesh.localToWorld(a);
    assert.ok(Math.hypot(a.x-footprint.x,a.z-footprint.z)<footprint.r-.04,'farm stays in existing collider');
    assert.ok(a.y>=footprint.yMin&&a.y<footprint.yMax);
  }
 }
});
assert(submits<=18);
eco.update(.7,5,false,0);const parked=[carrier.position.y,picker.position.x],idle=indicator.material.color.getHex();
eco.update(.7,9,false,0);assert.deepEqual([carrier.position.y,picker.position.x],parked);
eco.update(1,11,false,0);
assert.ok(carrier.position.y>parked[0]+.5&&Math.abs(picker.position.x-parked[1])>.4);
assert.notEqual(indicator.material.color.getHex(),idle);
eco.update(1,18,true,0);const rest=[carrier.position.y,picker.position.x];
eco.update(1,37,true,0);assert.deepEqual([carrier.position.y,picker.position.x],rest);
const shader={...T.ShaderLib.standard,uniforms:{}};
terrain.material.onBeforeCompile(shader);
const texture=shader.uniforms.uMarsEcoPlan.value;
assert.equal(texture.image.width,256);
assert.equal(terrain.renderOrder,-2);
assert.match(terrain.material.customProgramCacheKey(),/surface-soil:martian.*:mars-dome-coverage-v2:landing-patch/);
assert(shader.fragmentShader.includes('float ridge=')&&shader.fragmentShader.includes('uMarsEcoPlan')&&shader.fragmentShader.includes('uPatchOpacity')&&shader.fragmentShader.includes('uMarsWaterTime'));
let disposed=0;texture.addEventListener('dispose',()=>disposed++);
terrain.material.dispose();terrain.material.dispose();assert.equal(disposed,1);
assert.ok(native('mars',undefined,false,false,true).data.field.ecosphere,
  'ordinary legacy Solar Atlas Mars descent retains the ecology');
for(const args of [['mars','sol',true],['mars','exotic'],['mars',undefined],['moon','sol',false,true],['earth','sol']]){
  const other=native(...args);
  assert.equal(other.data.field.ecosphere,null);
  const start={...T.ShaderLib.standard,uniforms:{}};
  other.data.terrain.material.onBeforeCompile(start);
  assert(!('uMarsEcoPlan' in start.uniforms));
}
console.log(JSON.stringify({status:'PASS',masks:maskCoverage,detail:eco.stats,pondSamples:wet.length,priorPondSamples:oldWet.length,connectedWaterSamples:queue.length,dryUpland,exposedShore,farmSubmissions:submits,waterPass:'one original terrain shader, no surface overlay',
  limitations:'CPU exact game scene, terrain and boundaries; no local saves or browser performance'}));
