import * as THREE from 'three';
import { bodyVertex, bodyFragment, coronaFragment } from './wild-sky.js';
import { flybyFragment } from './flyby-surface.js';
import { particles, addPlanetRing } from './flyby-flows.js';
import { createExtremeStarPhenomenon } from './extreme-wonders.js';
import { createDeepSpaceObservatory } from './solar-upgrades.js';
import { light } from './wild-streams.js';
import { makeGlow } from './remnant-flight.js';

const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const rgb=hex=>new THREE.Color('#'+hex).convertLinearToSRGB();
const traits={jupiter:1,neptune:2,venus:3,saturn:4,uranus:5,earth:6,'proxima-b':7,
  titan:8,'gargantua-miller':9,'sanctum-mirror':11,mars:12};
const scales={'black-hole':31,pulsar:36,'dyson-array':32};
export function buildFlyby(world,shared,random) {
  const local=new THREE.Group(), body=world.bodies[0];
  const {surface,effect,targetId}=world;
  const low=rgb(world.low),high=rgb(world.high);
  const star=surface==='star', compact=scales[surface];
  const warm=['lava','rock'].includes(surface)||targetId==='venus'||targetId==='titan';
  const skyTint=warm?high:surface==='storm'?high.clone().lerp(rgb('c4e7ff'),.54):rgb('5bcdfd');
  const seed=[...world.id].reduce((s,c)=>(s*17+c.charCodeAt(0))%12413,7)/217;
  const uniforms={...shared,low:{value:low},high:{value:high},seed:{value:seed},skyTint:{value:skyTint},
    trait:{value:traits[targetId]??0},hot:{value:high}};
  const geo=new THREE.SphereGeometry(1,128,80);
  const sphere=(at,r,material)=>{
    const mesh=new THREE.Mesh(geo,material);
    mesh.position.copy(at);
    mesh.scale.setScalar(r);
    local.add(mesh);
    return mesh;
  };
  function globe(at,r,kind,tint) {
    return sphere(at,r,new THREE.ShaderMaterial({
      vertexShader:bodyVertex,fragmentShader:bodyFragment,toneMapped:false,
      uniforms:{...shared,kind:{value:kind},tint:{value:tint}},
    }));
  }
  function halo(at,r,tint,shell,strength){
    return sphere(at,r*shell,new THREE.ShaderMaterial({
      ...light,side:THREE.FrontSide,vertexShader:bodyVertex,fragmentShader:coronaFragment,
      uniforms:{...shared,tint:{value:tint},shell:{value:shell},strength:{value:strength}},
    }));
  }
  let extreme,station;
  if(compact) {
    extreme=createExtremeStarPhenomenon(surface,compact);
    extreme.group.position.copy(body.center);
    local.add(extreme.group);
  }else if(star){
    globe(body.center,body.radius,effect==='arches'?2:3,low);
    halo(body.center,body.radius,low,1.64,1.27);
  }else{
    sphere(body.center,body.radius,new THREE.ShaderMaterial({
      defines:{[surface.toUpperCase()]:1},uniforms,vertexShader:bodyVertex,fragmentShader:flybyFragment,toneMapped:false,
    }));
    halo(body.center,body.radius,skyTint,surface==='rock'?1.016:1.068,.86);
  }
  if(['geyser','eruption','arches','sodium'].includes(effect))local.add(particles(effect,body,uniforms,random));
  if(effect==='lightning'||effect==='veil')local.add(particles('storm',body,uniforms,random));
  if(['rings','vertical','debris'].includes(effect))addPlanetRing(local,body,uniforms,effect,random);
  if(effect==='station') {
    station=createDeepSpaceObservatory(25);
    station.position.copy(world.zones[2].at);
    station.rotation.set(.28,-.64,.18);
    local.add(station);
  }
  const lightSource=station ? station.position : body.center;
  const span=station?34:body.radius*5.3;
  const pulse=makeGlow(world.tint,span,span,0);
  pulse.position.copy(lightSource);
  local.add(pulse);
  const satellites=[];
  if(effect==='moons'||effect==='dwarf'||effect==='twilight'){
    const companion=vec(-143,53,-252);
    globe(companion,22,effect==='dwarf'?3:2,effect==='dwarf'?rgb('8ab7ff'):rgb('ff985c'));
    halo(companion,22,effect==='dwarf'?rgb('3583ff'):rgb('ff5622'),1.95,1.28);
  }
  if(['io','europa','titan','enceladus'].includes(targetId)){
    const parent=vec(-198,52,-321);
    globe(parent,74,1,high);
    if(targetId==='enceladus'||targetId==='titan') addPlanetRing(local,{center:parent,radius:74},uniforms,'rings',random);
  }else if(!star&&!compact){
    const count=effect==='moons'?6:1;
    for(let i=0;i<count;i++) {
      const at=vec(-177+i*68,55+24*Math.sin(i*.91),-311-i*6);
      satellites.push(globe(at,(i===0?17:5+random()*9),4,high));
    }
  }
  const sun=effect==='twilight'?vec(-1,.32,-.32):effect==='sodium'?vec(-1,-.28,.35):vec(-1,.49,.57);
  function tick(time,dt,quiet){
    if(extreme && (!quiet || !extreme.group.userData.started)) {
      extreme.update(time,dt);
      extreme.group.userData.started=true;
    }
    if(station)station.rotation.y=-.64+time*.061;
    const power=shared.flash.value;
    pulse.material.uniforms.uOpacity.value=power*(.68+.31*Math.sin(time*2.8))*(station||compact?1.0:.51);
    if(effect==='moons') satellites.forEach((moon,i)=>{
      moon.position.x=(-177+i*68)*(1.-.49*power);
      moon.position.y=55+24*Math.sin(i*.91+time*.18);
      moon.position.z=-311-i*6+power*(i%2===0?242:33);
    });
  }
  function dispose(){
    if(extreme){
      local.remove(extreme.group);
      extreme.dispose();
    }
    const geometries=new Set([geo]),materials=new Set();
    local.traverse(o=>{
      if(o.geometry)geometries.add(o.geometry);
      if(o.material)for(const m of [].concat(o.material))materials.add(m);
      if(o.isInstancedMesh)o.dispose();
    });
    for(const g of geometries)g.dispose();
    for(const m of materials)m.dispose();
  }
  return {local,rocks:[],sun,tick,dispose};
}
