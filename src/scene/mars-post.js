import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mat=(color,roughness=.78,metalness=.13, emissive=0, emissiveIntensity=0)=>
  new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity});
const ink=color=>new THREE.MeshBasicMaterial({color});
const ASH_CERAMIC=0xdfd8c6;
const PETROL_EDGE=0x648e8d;
export const MARS_PRESSURE_LIGHT=Object.freeze({standby:0x829894,active:0xd7a472});

// Main Mars hull only. The shared Elysanthem/wing finishes are left alone.
export function marsHabitatFootingFinishes() {
  return {
    base:mat(0x626e6e,.86,.12),
    pearl:mat(0xaca99a,.76,.14),
    trim:mat(PETROL_EDGE,.78,.16),
    glass:mat(0x788a87,.82,.12),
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

// Extrude a closed Y/Z roof profile across the long x axis. The cap's
// upper nose carries the dust eyebrow while the underside can return light.
function brow(parent,name,material,length,outline) {
  const path=new THREE.Shape();
  outline.forEach(([y,z],i)=>i?path.lineTo(-z,y):path.moveTo(-z,y));
  path.closePath();
  const geometry=new THREE.ExtrudeGeometry(path,{depth:length,bevelEnabled:false,steps:1});
  geometry.rotateY(Math.PI/2);
  geometry.translate(-length/2,0,0);
  return part(parent,name,geometry,material,0,0,0);
}

// Mature civilian forming: art shows only a narrow field boundary around
// the daylight intake, never a second pane over the occupied bays. No glow
// pass, particle system, dynamic lights, collision or weather hooks.
function environmentalFieldEdge(shell) {
  const geometry=new THREE.BufferGeometry(), positions=[], colors=[], index=[];
  const points=38;
  for(let i=0;i<=points;i++){
    const t=i/points, x=(t-.5)*10.30, outer=Math.abs(t*2-1);
    const fade=Math.sin(Math.PI*t)**.65;
    const middle=4.396+.092*(1-Math.cos((t-.5)*Math.PI));
    const z=3.273+.006*outer;
    for(let k=0;k<3;k++){
      positions.push(x,middle+(k-1)*.018,z);
      colors.push(.79,.92,.86,(k===1?.53:.03)*fade*(.39+.61*outer**1.4));
    }
    if(i<points){
      const q=i*3;
      index.push(q,q+3,q+1,q+1,q+3,q+4,q+1,q+4,q+2,q+2,q+4,q+5);
    }
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const field=new THREE.MeshBasicMaterial({color:0xbdd2ca,opacity:.23,vertexColors:true,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  part(shell,'Civilian daylight field / glancing edge',geometry,field,0,0,0).renderOrder=3;
}
// Real Mars only. This replaces the above-deck skin, not its three footing
// anchors, support sweep, research markers, environmental shaders or routes.
export function installMarsEcoHabitat(hall,rearFoot) {
  const ceramic=mat(ASH_CERAMIC,.68,.10), shade=mat(0x85877a,.84,.12);
  const seal=mat(0x455658,.83,.11), edge=mat(PETROL_EDGE,.72,.15);
  const joint=mat(0x83928b,.76,.16), warm=ink(0xdba770);
  const glazed=new THREE.MeshBasicMaterial({color:0xb1beb8,opacity:.11,
    transparent:true,depthWrite:false});
  const sightlight=new THREE.MeshBasicMaterial({color:0xd7ddd3,opacity:.15,
    transparent:true,depthWrite:false});
  const bounce=mat(0xf1eada,.74,.06,0xe6dec8,.24);
  const ceiling=mat(0xdddfcc,.78,.07,0xbebda7,.12);
  const backing=mat(0xabae98,.79,.08,0xa6a687,.105);
  const herb=mat(0x607343,.77,.02,0x53622a,.29);
  const lightHerb=mat(0x9aaa63,.87,0,0x819340,.23);
  const bed=mat(0x7f9283,.79,.08,0x586c54,.045);
  const guide=ink(0x889d99);
  const task=ink(0xe2af76);

  const shell=new THREE.Group();
  shell.name='Mars / sealed ecology operations';
  hall.add(shell);
  soft(shell,'Shielded underdeck',shade,0,3.01,0,10.84,.60,5.78,.22);
  soft(shell,'Single pressure shell',ceramic,0,3.65,-.61,10.54,1.20,4.42,.30);
  soft(shell,'Dust-baffled dorsal shield',ceramic,0,4.51,-.72,11.11,.323,5.44,.161);
  brow(shell,'Continuous dust eyebrow',ceramic,11,[
    [4.308,2.31],[4.354,2.64],[4.371,2.94],[4.408,3.235],
    [4.468,3.25],[4.574,3.02],[4.646,2.67],[4.674,2.17],
    [4.649,1.74],[4.578,1.64],[4.395,1.69],
  ]);
  brow(shell,'Elliptic return to daylight',ceiling,10.43,[
    [4.154,1.79],[4.172,2.26],[4.214,2.67],[4.282,3.075],
    [4.326,3.18],[4.344,2.85],[4.283,2.33],[4.242,1.80],
  ]);
  environmentalFieldEdge(shell);
  tile(shell,'Pale edge datum',edge,0,3.22,2.86,9.80,.045,.082);
  for (const x of [-5.05,4.69]) {
    soft(shell,'Lateral mineral enclosure',ceramic,x,3.73,2.23,.35,1.27,1.41,.115);
  }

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

  // The sunward pressure front has a steep upper collector and one
  // vertical low-glare viewing pane per bay. Their height bands are disjoint,
  // not transparencies laid on top of each other. Broad chamfered reflectors
  // and daylight finish are baked into visible geometry, not fake light rays.
  function bay(name,x,width,windowName,paneName) {
    const room=new THREE.Group();
    room.name=name;
    room.position.set(x,3.63,2.41);shell.add(room);
    tile(room,'Continuous sealed bay back',backing,0,.049,-.57,width-.11,1.17,.083);
    tile(room,'Mineral daylight cavity floor',ceiling,0,-.465,.060,width-.052,.12,1.23);
    for(const sign of [-1,1]){
      const fin=soft(room,'Pale splayed pressure wall',ceramic,sign*(width/2-.055),.08,.046,.13,1.14,1.26,.057);
      fin.rotation.y=sign*.065;
    }
    for(const x of [-.31,.31]){
      const reflector=tile(room,'Pale inclined daylight reflector',bounce,width*x*.79,.405,-.16,width*.46,.060,.77);
      reflector.rotation.x=.32;
    }
    const collector=tile(room,paneName,sightlight,0,.505,.638,width-.07,.244,.012);
    collector.rotation.x=-.49;
    collector.renderOrder=2;
    tile(room,'Thermal break between collector and viewing pane',edge,0,.395,.684,width,.062,.13);
    const slab=tile(room,windowName,glazed,0,-.071,.712,width-.06,.846,.012);
    slab.renderOrder=2;
    for(const x of [-.5,-.25,0,.25,.5]) {
      tile(room,'Mineral pressure mullion',joint,x*width,-.07,.716,.057,.86,.072);
      if(x===-.5||x===0||x===.5) {
        const rib=soft(room,'Collector mineral ribs',ceramic,x*width,.517,.657,.060,.259,.080,.021);
        rib.rotation.x=-.49;
      }
    }
    return room;
  }
  const view=bay('G / daylight crop loop',1.89,4.22,'Shield glazing','Crop daylight collector');
  // Deliberately stagger actual bedding at different depths instead of a
  // strip of green decals. Reserve a seam down the middle for maintenance.
  for(const [x,width,z,height] of [[-1.14,1.68,.40,-.342],[.89,1.75,.38,-.328],[-.03,3.61,-.31,-.158]]){
    soft(view,'Recessed ceramic grow bed',bed,x,height,z,width,.111,.29,.047);
    tile(view,'Closed return gutter',joint,x,height-.061,z+.12,width-.07,.028,.065);
  }
  const foliage=new THREE.SphereGeometry(1,6,4);
  const leaves=[herb,lightHerb].map((m,i)=>{
    const leaf=new THREE.InstancedMesh(foliage,m,24);
    leaf.name=i?'Crop loop / new leaf tips':'Crop loop / clustered biomass';
    view.add(leaf);return leaf;
  });
  const stem=new THREE.Object3D();
  for(let n=0;n<48;n++){
    const crop=Math.floor(n/6), t=n%6, front=crop<5;
    const left=crop<2;
    const cx=front?(left?-1.53+crop*.67:.29+(crop-2)*.56):-1.39+(crop-5)*1.12;
    stem.position.set(cx+Math.cos(t*2.4)*.10,(front?-.276:-.094)+(t%3)*.071,(front?.43:-.29)+Math.sin(t*2.1)*.070);
    stem.rotation.set(.33*Math.sin(n),.1*n,.91*Math.cos(n*1.7));
    stem.scale.set(.073+Math.cos(n*2.09)*.029,.132+(t%3)*.020,.049);
    stem.updateMatrix();leaves[n%2].setMatrixAt(Math.floor(n/2),stem.matrix);
  }
  leaves.forEach(b=>{b.instanceMatrix.needsUpdate=true;});
  for(const x of [-1.52,.12,1.52]) tile(view,'Ecology instrumentation back rails',edge,x,.114,-.444,.060,.57,.105);

  const work=bay('W / daylit crew bay',-4.20,1.63,'Shielded work glazing','Crew daylight collector');
  // Scene geometry only: a daylight shift bay, not a newly walkable interior.
  soft(work,'Folded communal work ledge',bounce,0,-.136,-.091,1.19,.082,.535,.035);
  for(const x of [-.43,.40]) {
    soft(work,'Civilian seat shell',edge,x,-.287,.319,.278,.082,.315,.038);
    const back=soft(work,'Seatback under daylight',bed,x,-.165,.431,.260,.269,.056,.025);
    back.rotation.x=-.13;
  }
  const console=soft(work,'Inclined shift terminal',joint,.27,-.069,-.22,.268,.057,.260,.021);
  console.rotation.x=.34;
  tile(work,'Terminal sleep indicator',task,.27,-.034,-.208,.095,.011,.021);
  tile(work,'Crew circulation shelf',ceiling,-.37,.111,-.442,.51,.071,.15);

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
  const blueGray=mat(0x9caeb1,.75,.13), dark=mat(0x293134,.87,.14);
  const graphite=mat(0x4b595a,.82,.18), amber=mat(0xc39055,.86,.14);
  const ceramic=mat(0xd1cfbb,.75,.12), seal=mat(0x688482,.79,.14);
  const blueLens=mat(0x344854,.63,.22);
  const label=ink(0xc38a54), signal=ink(0x819496);
  const body=new THREE.Group();body.name='Low sealed sample locker';rover.add(body);
  // Cartlike wide stance and a central cargo spine, not a broad opaque tub.
  soft(body,'Low-mounted drive and dust shield',dark,0,.486,-.075,1.153,.213,1.215,.10);
  soft(body,'Ceramic hull',blueGray,0,.638,-.13,.81,.26,1.175,.123);
  soft(body,'Raised sterile cargo spine',ceramic,-.032,.826,-.225,.47,.108,.715,.050);
  soft(body,'Rimmed removable sample drawer',amber,.416,.638,-.209,.17,.233,.562,.071);
  soft(body,'Drawer pull',dark,.498,.641,-.206,.038,.087,.26,.015);
  for(const x of [-.46,.46]){
    const pod=soft(body,'Folded hip-mounted dust shield',seal,x,.63,.252,.33,.22,.60,.10);
    pod.rotation.y=Math.sign(x)*.28;
    tile(body,'Hip pod root seal',graphite,x,.526,.229,.29,.105,.39);
  }
  const head=new THREE.Group();
  head.name='Low swept sensor yoke';head.position.set(-.162,.571,.568);body.add(head);
  soft(head,'Protected down-looking sensor brow',graphite,0,.001,.062,.529,.202,.259,.074);
  for(const x of [-.126,.111]){
    soft(head,'Recessed survey camera',blueLens,x,-.012,.191,.132,.082,.045,.021);
  }
  const status=tile(body,'Mode lamp',signal,-.39,.793,.182,.112,.031,.039);
  tile(body,'Caution marking',label,.390,.648,.459,.031,.076,.066);
  for(const z of [-.44,-.266,-.091])tile(body,'Cargo spine service seam',graphite,-.032,.882,z,.269,.018,.033);

  const legGroup=new THREE.Group();legGroup.name='Grounded four support legs';rover.add(legGroup);
  const legs=[];
  const upper=new THREE.CylinderGeometry(.057,.091,1,8);
  const lower=new THREE.CylinderGeometry(.044,.065,1,8);
  const joint=new THREE.SphereGeometry(.099,8,6);
  const shield=new THREE.CylinderGeometry(.084,.111,1,8,1);
  const footG=new RoundedBoxGeometry(.283,.084,.331,1,.032);
  const shoeG=new RoundedBoxGeometry(.292,.026,.363,1,.011);
  const up=new THREE.Vector3(0,1,0), delta=new THREE.Vector3();
  function bar(mesh,a,b){
    delta.subVectors(b,a);
    const h=delta.length();mesh.position.copy(a).lerp(b,.5);
    mesh.quaternion.setFromUnitVectors(up,delta.multiplyScalar(1/Math.max(.001,h)));
    mesh.scale.y=h;
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const rest=new THREE.Vector3(sx*.743,0,sz*.686);
    const hip=new THREE.Vector3(sx*.476,.551,sz*.385);
    part(legGroup,'Sealed hip pivot',joint,graphite,...hip.toArray());
    const a=part(legGroup,'Dust-resistant actuator',upper,graphite,0,0,0);
    const armor=part(legGroup,'Light actuator gaiter',shield,ceramic,0,0,0);
    const b=part(legGroup,'Protected lower strut',lower,dark,0,0,0);
    const j=part(legGroup,'Low knee pivot',joint,seal,0,0,0);
    const f=new THREE.Group();
    f.name='Survey ground shoe';legGroup.add(f);
    part(f,'Ceramic shoe top',footG,graphite,0,.057,0);
    part(f,'Grippy segmented sole',shoeG,dark,0,.013,0);
    legs.push({rest,hip,a,armor,b,j,f,knee:new THREE.Vector3(),foot:new THREE.Vector3(),
      gaiterStart:new THREE.Vector3(),gaiterEnd:new THREE.Vector3()});
  }

  // The broad split scoop and open knuckle are field-sampling tools. They
  // only animate cosmetically: no new interaction, movement, rays or tasks.
  const sampler=new THREE.Group();sampler.name='Articulated regolith sample linkage';rover.add(sampler);
  const pivot=new THREE.Vector3(.307,.552,.494);
  part(sampler,'Sampler shoulder pivot',joint,seal,...pivot.toArray());
  const boomGeo=new THREE.BoxGeometry(.119,1,.097);
  const shaftGeo=new THREE.BoxGeometry(.094,1,.075);
  const upperBoom=part(sampler,'Boxed folded sampler boom',boomGeo,ceramic,0,0,0);
  const lowerBoom=part(sampler,'Telescoping sample link',shaftGeo,graphite,0,0,0);
  const elbow=part(sampler,'Sampler visible elbow',joint,amber,0,0,0);
  const tip=new THREE.Group();tip.name='Flat ceramic sample scoop';sampler.add(tip);
  soft(tip,'Flat stainless sieve shoe',seal,0,-.044,.046,.226,.06,.19,.021);
  for(const x of [-.081,0,.081]){
    const blade=tile(tip,'Squared sample rake tine',ceramic,x,-.070,.137,.039,.052,.15);
    blade.rotation.x=-.20;
  }
  const mid=new THREE.Vector3(),tool=new THREE.Vector3();
  function update({time=0,dt=0,bonded=false,scanning=0,near=false,reduced=false}={}){
    const angle=rover.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
    for(const leg of legs){
      const { rest,hip,foot,knee,a,armor,b,j,f,gaiterStart,gaiterEnd }=leg;
      let terrainY=0;
      if(sampleTerrain){
        const worldX=rover.position.x+rest.x*c+rest.z*s;
        const worldZ=rover.position.z-rest.x*s+rest.z*c;
        const y=sampleTerrain(worldX,worldZ);
        if(Number.isFinite(y))terrainY=THREE.MathUtils.clamp(y-rover.position.y,-.31,.31);
      }
      f.position.set(rest.x,terrainY+.002,rest.z);
      foot.copy(f.position);foot.y+=.122;
      knee.set(rest.x*.94,.289+terrainY*.58,rest.z*.84);
      j.position.copy(knee);
      bar(a,hip,knee);bar(b,knee,foot);
      bar(armor,gaiterStart.copy(hip).lerp(knee,.17),gaiterEnd.copy(hip).lerp(knee,.69));
    }
    const boost=THREE.MathUtils.clamp(Number(scanning)||0,0,1);
    const work=near?THREE.MathUtils.smoothstep(boost,.04,.89):0;
    const neutralPose=reduced?0:Math.sin(time*.94);
    const inspect=(bonded?.13:.08)*neutralPose;
    head.rotation.y=work*.095+(1-work)*inspect;
    head.rotation.x=.075+work*.26;
    // One continuously folded-to-extended stroke. The scoop retains
    // mechanical clearance even over slopes; the terrain sample is a visual
    // pose guard, not a collision query or changed quest distance.
    mid.set(.412+work*.074,.436-.137*work,.573+.401*work);
    tool.set(.281+work*.224,.414-.229*work,.570+.743*work);
    if(sampleTerrain){
      const y=sampleTerrain(rover.position.x+tool.x*c+tool.z*s,rover.position.z-tool.x*s+tool.z*c);
      if(Number.isFinite(y))tool.y=Math.max(tool.y,y-rover.position.y+.095);
    }
    if(!reduced)mid.x+=.021*work*Math.sin(time*1.2);
    elbow.position.copy(mid);tip.position.copy(tool);tip.rotation.x=.28-.51*work;
    bar(upperBoom,pivot,mid);bar(lowerBoom,mid,tool);
    status.material.color.setHex(boost>.15?0xd3a675:0x819496);
    status.visible=near||boost>.05||reduced||Math.cos(time*.75)>.38;
    rover.userData.lastDelta=dt;
  }
  update();
  rover.userData.animate=update;
  return rover;
}
