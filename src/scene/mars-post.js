import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mat=(color,roughness=.78,metalness=.13, emissive=0, emissiveIntensity=0)=>
  new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
const ink=color=>new THREE.MeshBasicMaterial({color});
const ASH_CERAMIC=0xb3bdbe;
const PETROL_EDGE=0x536a70;
export const MARS_PRESSURE_LIGHT=Object.freeze({standby:0x687276,active:0xd7a472});

// Main Mars hull only. The shared Elysanthem/wing finishes are left alone.
export function marsHabitatFootingFinishes() {
  return {
    base:mat(0x303637,.86,.12),
    pearl:mat(0x41494c,.83,.14),
    trim:mat(PETROL_EDGE,.78,.16),
    glass:mat(0x343e42,.87,.12),
  };
}
function part(parent,name,geo,m,x,y,z){
  const mesh=new THREE.Mesh(geo,m);mesh.name=name;
  mesh.position.set(x,y,z);parent.add(mesh);
  return mesh;
}
function tile(parent,name,m,x,y,z,w,h,d){
  return part(parent,name,new THREE.BoxGeometry(w,h,d),m,x,y,z);
}
function soft(parent,name,m,x,y,z,w,h,d,r=.085){
  return part(parent,name,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
}

// Real Mars only. This replaces the above-deck skin, not its three footing
// anchors, support sweep, research markers, environmental shaders or routes.
export function installMarsEcoHabitat(hall,rearFoot) {
  const ceramic=mat(ASH_CERAMIC,.77,.12), shade=mat(0x363e41,.86,.14);
  const seal=mat(0x252d31,.86,.11), edge=mat(PETROL_EDGE,.78,.16);
  const joint=mat(0x697474,.82,.18), warm=ink(0xd3a371);
  const garden=mat(0x28291e,.79,.03,0x442813,.22);
  const clear=new THREE.MeshBasicMaterial({color:0xa0aaa1,opacity:.17,
    transparent:true,depthWrite:false});
  const herb=mat(0x536d35,.73,.02,0x53622a,.55);
  const lightHerb=mat(0x829953,.89,0,0x819340,.24);
  const bed=mat(0x8b5c3b,.82,.12,0x673712,.18);
  const glow=ink(0xedc387), guide=ink(0x849395);

  const shell=new THREE.Group();
  shell.name='Mars / sealed ecology operations';
  hall.add(shell);
  soft(shell,'Shielded underdeck',shade,0,3.01,0,10.84,.60,5.78,.22);
  soft(shell,'Single pressure shell',ceramic,0,3.67,0,10.54,1.24,5.65,.30);
  soft(shell,'Dust-baffled dorsal shield',ceramic,0,4.41,-.18,11.27,.53,6.52,.25);
  soft(shell,'Front eyebrow / deep overhang',shade,0,4.15,2.68,10.02,.23,1.16,.105);
  tile(shell,'Pale edge datum',edge,0,3.22,2.86,9.80,.045,.082);

  // Passenger side: the offset dark inner door sits inside a deep pale frame.
  // Geometry is non-interactive; approach and survey still belong to the
  // existing mission UI. No step or collision protrudes across the player lane.
  const entry=new THREE.Group();
  entry.name='A / recessed EVA pressure transition';
  entry.position.set(-1.82,3.565,2.77);shell.add(entry);
  soft(entry,'Dust pocket shell',ceramic,0,.03,.16,2.41,1.75,.73,.26);
  soft(entry,'Recessed contact lip',shade,0,.002,.505,1.70,1.31,.17,.15);
  soft(entry,'Double gasket',edge,0,.003,.594,1.44,1.10,.091,.13);
  soft(entry,'Closed vestibule hatch',seal,0,-.005,.647,1.24,.943,.049,.095);
  tile(entry,'Hatch seam',joint,0,-.005,.676,.022,.77,.012);
  for(const x of [-.81,.81]) tile(entry,'Entrance landing signal',warm,x,-.22,.611,.041,.28,.032);
  tile(entry,'Cabin datum strip',warm,0,.57,.641,.59,.030,.036);
  soft(entry,'Sheltered transfer sill',shade,0,-.60,.43,1.88,.13,.99,.046);

  // Broaden the glazed face under the existing roof instead of exposing
  // the whole pressure hull. Each opening uses one transparent pane only.
  const view=new THREE.Group();
  view.name='G / sheltered crop loop';
  view.position.set(1.89,3.69,2.81);shell.add(view);
  soft(view,'Recessed growth viewport bezel',shade,0,0,.04,4.38,1.01,.29,.11);
  tile(view,'Warmlit rack alcove',garden,0,0,.195,4.13,.81,.037);
  tile(view,'Growth-array task illumination',glow,0,.354,.272,4.06,.031,.098);
  tile(view,'Shielded sill return channel',bed,0,-.365,.276,4.11,.075,.10);
  const trayMats=[herb,lightHerb];
  const leaves=trayMats.map((m,i)=>{
    const b=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),m,12);
    b.name=i?'Crop loop / new leaf tips':'Crop loop / clustered biomass';view.add(b);return b;
  });
  const stem=new THREE.Object3D();
  for(let n=0;n<24;n++){
    const row=Math.floor(n/3), which=n%2;
    const ix=n%3;
    stem.position.set(-1.84+row*.519+Math.sin(n*2.2)*.05,-.145+ix*.093,.274+(ix%2)*.049);
    stem.rotation.set(.17*Math.sin(n),0,.79*Math.cos(n*1.7));
    stem.scale.set(.077+Math.cos(n*2.09)*.025,.109+ix*.009,.034);
    stem.updateMatrix();leaves[which].setMatrixAt((n-which)/2,stem.matrix);
  }
  leaves.forEach(b=>{b.instanceMatrix.needsUpdate=true;});
  tile(view,'Shield glazing',clear,0,0,.395,4.18,.835,.012).renderOrder=2;
  for(const x of [-2.087,-1.05,0,1.05,2.087]) tile(view,'Protective mullion',edge,x,0,.394,.060,.87,.071);

  // The other side of the airlock is a smaller shielded work-bay window.
  // The matching head and sill make it one rhythm without glazing the door.
  const work=new THREE.Group();
  work.name='W / sheltered habitat window';
  work.position.set(-4.20,3.69,2.81);shell.add(work);
  soft(work,'Recessed work-bay bezel',shade,0,0,.04,1.71,1.01,.29,.11);
  tile(work,'Sheltered bay bulkhead',garden,0,0,.184,1.50,.81,.037);
  tile(work,'Diffuse bench light',glow,0,.324,.268,1.32,.024,.087);
  tile(work,'Work-bay shadow line',seal,0,-.19,.278,1.36,.120,.093);
  for(const x of [-.43,.37]) tile(work,'Work-bay equipment shadow',seal,x,-.046,.270,.27,.31,.071);
  tile(work,'Shielded work glazing',clear,0,0,.395,1.51,.835,.012).renderOrder=2;
  for(const x of [-.75,0,.75]) tile(work,'Protected work-bay frame',edge,x,0,.394,.055,.87,.071);

  // Where the existing rear support already occupies ground, a slim sealed
  // throat continues below grade. Keep this cladding in its collision radius;
  // the walk-under gap between the three supports remains unchanged.
  const {x,z,bottom}=rearFoot;
  const throat=new THREE.Group();
  throat.name='Sealed subsurface connector';
  throat.position.set(x,bottom,z);hall.add(throat);
  const rise=3.26-bottom;
  soft(throat,'Pressure lift throat',shade,0,rise*.5-.082,.13,1.21,rise+.28,1.10,.16);
  soft(throat,'Dust shielding shroud',ceramic,0,rise-.21,.15,1.28,.51,1.16,.13);
  tile(throat,'Protected connector seam',edge,0,rise*.50,.681,.025,rise*.72,.018);
  soft(shell,'Service eye / robotic access only',joint,4.63,3.30,2.38,1.04,.66,.93,.14);
  tile(shell,'Service handoff signal',guide,4.62,3.34,2.865,.27,.048,.026);
  for(let i=0;i<6;i++)tile(shell,'Shielded heat-exchanger lamella',shade,-3.14+i*.216,3.54,-2.874,.074,.48,.09);
  return tile(shell,'Protected pressure-status line',ink(MARS_PRESSURE_LIGHT.standby),-.88,3.29,2.949,1.04,.025,.04);
}

export function createMarsStationSurveyor(sampleTerrain=null) {
  const rover=new THREE.Group();
  rover.name='aurora-solar-rover';
  rover.userData.model='MARS station geologic sample and shelter inspection';
  const blueGray=mat(0x708794,.83,.16), dark=mat(0x293134,.87,.14);
  const graphite=mat(0x3d474c,.82,.18), amber=mat(0xb1814f,.86,.14);
  const blueLens=mat(0x334047,.61,.24);
  const label=ink(0xc38a54), signal=ink(0x819496);
  const caseG=new THREE.Group();
  caseG.name='Low sealed sample locker';rover.add(caseG);
  soft(caseG,'Low-mounted drive and dust shield',dark,0,.575,0,1.05,.27,1.49,.12);
  soft(caseG,'Ceramic hull',blueGray,0,.747,-.01,1.11,.32,1.55,.14);
  soft(caseG,'Rimmed removable sample drawer',amber,.466,.70,-.19,.16,.30,.72,.06);
  tile(caseG,'Drawer pull',dark,.555,.72,-.18,.08,.084,.28);
  soft(caseG,'Protected down-looking sensor brow',graphite,0,.667,.756,.72,.24,.18,.079);
  for(const x of [-.198,.198]) soft(caseG,'Recessed survey camera',blueLens,x,.677,.859,.14,.09,.05,.025);
  const status=tile(caseG,'Mode lamp',signal,.261,.791,.725,.118,.028,.031);
  tile(caseG,'Caution marking',label,-.423,.63,.819,.050,.116,.028);
  const handles=new THREE.Group();handles.name='Tray tie-down';caseG.add(handles);
  for(const x of [-.31,.31]){
    tile(handles,'Rounded strap rail',graphite,x,.93,-.11,.025,.056,.61);
    for(const z of [-.41,.19]) tile(handles,'Embedded strap seat',graphite,x,.908,z,.050,.065,.026);
  }
  const legGroup=new THREE.Group();legGroup.name='Grounded four support legs';rover.add(legGroup);
  const legs=[];
  const upper=new THREE.CylinderGeometry(.064,.093,1,10);
  const lower=new THREE.CylinderGeometry(.044,.060,1,10);
  const joint=new THREE.SphereGeometry(.097,10,7);
  const footG=new RoundedBoxGeometry(.251,.092,.322,2,.035);
  const shoeG=new RoundedBoxGeometry(.275,.025,.356,1,.012);
  const up=new THREE.Vector3(0,1,0), delta=new THREE.Vector3();
  function bar(mesh,a,b){
    delta.subVectors(b,a);
    const h=delta.length();mesh.position.copy(a).lerp(b,.5);
    mesh.quaternion.setFromUnitVectors(up,delta.multiplyScalar(1/Math.max(.001,h)));
    mesh.scale.y=h;
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const rest=new THREE.Vector3(sx*.743,0,sz*.686);
    const hip=new THREE.Vector3(sx*.492,.607,sz*.456);
    part(legGroup,'Sealed hip pivot',joint,graphite,...hip.toArray());
    const a=part(legGroup,'Dust-resistant actuator',upper,graphite,0,0,0);
    const b=part(legGroup,'Protected lower strut',lower,dark,0,0,0);
    const j=part(legGroup,'Low knee pivot',joint,dark,0,0,0);
    const f=new THREE.Group();
    f.name='Survey ground shoe';legGroup.add(f);
    part(f,'Ceramic shoe top',footG,graphite,0,.057,0);
    part(f,'Grippy segmented sole',shoeG,dark,0,.013,0);
    legs.push({rest,hip,a,b,j,f,knee:new THREE.Vector3(),foot:new THREE.Vector3()});
  }
  function update({time=0,dt=0,scanning=0,near=false,reduced=false}={}){
    const angle=rover.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
    for(const leg of legs){
      const { rest,hip,foot,knee,a,b,j,f }=leg;
      // Mission unit is stationed, not a walking animal. All four contact
      // soles follow real ground without fake idle stepping or root changes.
      let terrainY=0;
      if(sampleTerrain){
        const worldX=rover.position.x+rest.x*c+rest.z*s;
        const worldZ=rover.position.z-rest.x*s+rest.z*c;
        const y=sampleTerrain(worldX,worldZ);
        if(Number.isFinite(y))terrainY=THREE.MathUtils.clamp(y-rover.position.y,-.31,.31);
      }
      f.position.set(rest.x,terrainY+.002,rest.z);
      foot.copy(f.position);foot.y+=.127;
      knee.set(rest.x*.94,.305+terrainY*.58,rest.z*.84);
      j.position.copy(knee);
      bar(a,hip,knee);bar(b,knee,foot);
    }
    const boost=THREE.MathUtils.clamp(Number(scanning)||0,0,1);
    status.material.color.setHex(boost>.15?0xd3a675:0x819496);
    status.visible=near||boost>.05||reduced||Math.cos(time*.75)>.38;
    rover.userData.lastDelta=dt;
  }
  update();
  rover.userData.animate=update;
  return rover;
}
