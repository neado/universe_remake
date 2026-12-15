import * as THREE from 'three';
import { EDMUNDS_HIGH_DESERT } from './edmunds-desert.js';
import { blade, portFinishes, solid, twinArc } from './port-forms.js';
import { installMarsEcoHabitat, marsHabitatFootingFinishes, MARS_PRESSURE_LIGHT } from './mars-post.js';

import { installMarsEcoService } from './mars-eco-service.js';
import { createSurvey } from '../aurora-survey.js';

export function resolveStationArchetype(biome) {
  if (!biome || typeof biome !== 'object') return 'biosphere';
  const name = String(biome.name || '').toLowerCase();
  if (biome.lavaVeins || biome.skyBody === 'blazing-sun' || biome.floraStyle === 'obsidian-spires') {
    return 'thermal';
  }
  if (biome.floraStyle === 'crystal-blades' || name.includes('cryo') || name.includes('europa') || name.includes('ganymede')) {
    return 'cryo';
  }
  // Preserve the interferometer and its saved station-wing ID on Edmunds.
  if (biome.airless || biome === EDMUNDS_HIGH_DESERT) return 'vacuum';
  return 'biosphere';
}

export function createExpeditionStation(seed, terrainHeight, biome = null, { mars = false } = {}) {
  const root=new THREE.Group();
  root.name='expedition-station';
  const archetype=resolveStationArchetype(biome);
  const f=portFinishes(), obstacles=[];
  const marsHabitat=mars && biome?.martianAtmosphere===true;
  const hallFinishes=marsHabitat?marsHabitatFootingFinishes():f;
  const height=(x,z)=>terrainHeight(x,z,seed);
  const place=(name,x,z,yaw)=>{
    const part=new THREE.Group();
    part.name=name;
    part.position.set(x,height(x,z),z);
    part.rotation.y=yaw;
    root.add(part);
    return part;
  };
  const anchor=part=>({x:part.position.x,z:part.position.z,ground:part.position.y});
  const obstacle=(x,z,r,h,kind)=>{
    const floor=height(x,z);
    obstacles.push({x,z,r,kind,yMin:floor-.4,yMax:floor+h});
  };
  const foot=(parent,r)=>solid(parent,new THREE.CylinderGeometry(.87*r,r,.52,48),f.base,0,-.12);
  const lens=(p,mat,x,y,z,rx,ry,rz)=>{
    const m=solid(p,new THREE.SphereGeometry(1,64,24),mat,x,y,z);
    m.scale.set(rx,ry,rz);
    return m;
  };

  // A low, glazed bridge. Two open crescents carry its roof, joined at
  // different heights to the central pressure hull. Leave the sky clear.
  const hall=place('Twin arc observatory',11.8,-22.5,-.39);
  const stationAnchor=anchor(hall);
  const angles=[Math.PI/3,Math.PI,-Math.PI/3];
  const supports=(name,geometry,material)=>{
    const batch=new THREE.InstancedMesh(geometry,material,angles.length);
    batch.name=name;
    batch.castShadow=batch.receiveShadow=true;
    hall.add(batch);
    return batch;
  };
  const shoes=supports('Recessed footing',new THREE.LatheGeometry([
    [0,-.52],[.79,-.52],[.79,.012],[.76,.084],[.65,.158],[.48,.194],[0,.194],
  ].map(([r,y])=>new THREE.Vector2(r,y)),40),hallFinishes.base);
  const rise=3.24;
  const template=blade(hall,hallFinishes,t=>[
    .18*Math.sin(Math.PI*t)-1.69*t*t*t,rise*(1-(1-t)**1.42),0,
  ],.46,.425,{name:'Tapered pier',root:.75,tip:1,steps:32});
  template.removeFromParent();
  const piers=supports(template.name,template.geometry,template.material);
  const transform=new THREE.Matrix4();
  let rearFoot, serviceFoot;
  for (const [i,a] of angles.entries()) {
    const x=Math.sin(a)*4.22,z=Math.cos(a)*4.22*.83;
    const world=hall.localToWorld(new THREE.Vector3(x,0,z));
    const bottom=height(world.x,world.z)-world.y;
    obstacle(world.x,world.z,.96,3.8,'station-pier');
    if (i===0) serviceFoot={x,z,bottom,world};
    if (i===1) rearFoot={x,z,bottom};
    // Feet sit at the local terrain height. Stretch only the vertical
    // axis of the blade to keep its upper tangent inside the hull.
    const yaw=Math.atan2(-z,x);
    shoes.setMatrixAt(i,transform.makeRotationY(yaw)
      .scale(new THREE.Vector3(1,1,.83)).setPosition(x,bottom,z));
    piers.setMatrixAt(i,transform.makeRotationY(yaw)
      .scale(new THREE.Vector3(1,(rise-bottom)/rise,1)).setPosition(x,bottom+.08,z));
  }
  let slit;
  if(marsHabitat) {
    slit=installMarsEcoHabitat(hall,rearFoot);
    const surveyor=createSurvey({id:'mars',systemId:'sol',seed},new Set()).sites.find(site=>site.type==='warden');
    const {x,z,bottom,world}=serviceFoot;
    installMarsEcoService(hall,{x,z,bottom,
      yaw:Math.atan2(surveyor.x-world.x,surveyor.z-world.z)-hall.rotation.y,sampleGround:height});
  } else {
    lens(hall,f.pearl,0,3.38,0,5.92,.67,3.57);
    lens(hall,f.glass,0,3.98,0,5.91,.96,3.50);
    const roof=new THREE.Group();
    roof.position.y=4.54;
    hall.add(roof);
    twinArc(roof,f,{span:8.8,bow:2.28,width:1.42,depth:.32,roll:-1.18,lift:.18,name:'Observatory span',gap:.1});
    lens(hall,f.pearl,0,4.60,0,5.54,.52,2.79);
    slit=lens(hall,f.guide,0,3.78,0,4.62,.023,3.47);
  }

  // A long baseline sensor and shorter reference blade share one footing.
  const mast=place('Split antenna',-18,-30,.39);
  obstacle(-18,-30,1.55,8.8,'antenna-mast');
  foot(mast,1.48);
  for (const s of [-1,1]) {
    const h=s<0?8.8:6.15;
    blade(mast,f,t=>[s*(.36+1.04*Math.sin(t*2.58))+.84*t*t,t*h,.13*s],
      .48,.46,{name:'Antenna blade',root:.76});
  }
  blade(mast,f,t=>[.25*t,t*5.8,0],.048,.06,{name:'Receiver',root:1,steps:12,inlay:false}).material=[f.trim];

  const wing=place('Research wing',19.6,-15.4,-.58);
  const wingAnchor={...anchor(wing),archetype};
  const [r,h]={cryo:[2.2,6.4],thermal:[2.35,5.6],vacuum:[2,5.4],biosphere:[2.45,3.9]}[archetype];
  obstacle(wingAnchor.x,wingAnchor.z,r,h,'station-wing-'+archetype);
  foot(wing,r);
  let moving=null,retiredFarmEnvelope=null;
  if(archetype==='biosphere'){
    // Two long eaves shade the uninterrupted glazing.
    const capsule=lens(wing,f.glass,0,.52,0,2.42,1.67,1.95);
    const roof=blade(wing,f,t=>[5.64*(t-.5),.46+1.78*Math.sin(Math.PI*t),0],
      .18,1.09,{name:'Greenhouse canopy'});
    roof.rotation.y=.23;
    const sill=blade(wing,f,t=>[4.84*(t-.5),.3+.47*Math.sin(Math.PI*t),1.7*Math.sin(Math.PI*t)],
      .13,.22,{name:'Greenhouse sill'});
    if(marsHabitat)retiredFarmEnvelope=()=>{capsule.visible=roof.visible=sill.visible=false;};
  } else if(archetype==='thermal'){
    lens(wing,f.glass,0,.62,0,1.27,1.28,1.27);
    blade(wing,f,t=>[-1.41*Math.sin(t*2.7),4.2*t,-.65],.32,.46,{root:1,name:'Sunshade support'});
    const shade=new THREE.Group();
    shade.position.y=3.84;
    shade.rotation.z=.27;
    wing.add(shade);
    twinArc(shade,f,{span:3.9,bow:1.02,width:.78,depth:.18,roll:1.34,name:'Heat shield'});
  } else if(archetype==='cryo'){
    for(const s of [-1,1]){
      blade(wing,f,t=>[s*(1.47-1.36*t+.23*Math.sin(5*t)),t*(s>0?5.8:6.45),s*.32],
        .32,.44,{root:1,name:'Ice drill guide'});
    }
    solid(wing,new THREE.CylinderGeometry(.082,.22,4.15,24),f.glass,0,2.11);
    moving=solid(wing,new THREE.CylinderGeometry(.27,.32,.42,24),f.trim,0,1.5);
  } else {
    // Deliberately empty focal gap between the two receivers.
    for (const s of [-1,1]){
      blade(wing,f,t=>[s*(.74+1.36*Math.sin(2.6*t)),t*(s>0?4.28:5.26),s*.23],
        .32,.51,{root:1,name:'Interferometer'});
    }
    moving=lens(wing,f.glass,0,.35,0,1.28,.7,.93);
  }
  if(retiredFarmEnvelope)root.userData.retireMarsFarmEnvelope=retiredFarmEnvelope;
  Object.assign(root.userData,{stationAnchor,wingAnchor,archetype,obstacles,
    update(time,power=0){
      slit.material.color.setHex(marsHabitat
        ? (power>=1?MARS_PRESSURE_LIGHT.active:MARS_PRESSURE_LIGHT.standby)
        : (power>=1?0xffd39c:0x82daff));
      if(archetype==='cryo') moving.position.y=1.9+Math.sin(time*.44)*1.2;
      if(archetype==='vacuum') moving.rotation.y=.4*Math.sin(time*.22);
    },
  });
  return root;
}
