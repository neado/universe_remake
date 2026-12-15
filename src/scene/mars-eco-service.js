import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Existing east pier is the only occupied ground envelope. All raised props
// are inside its original collision circle, including the crop cassette.
export const MARS_NURSERY_NAME='Mars / N1 sealed nursery & survey service';
export function installMarsEcoService(hall,{x,z,bottom,yaw,sampleGround}) {
  const root=new THREE.Group();
  root.name=MARS_NURSERY_NAME;
  root.position.set(x,bottom,z);
  root.rotation.y=yaw;hall.add(root);
  const standard=(color,roughness=.76,emissive=0,emissiveIntensity=0)=>
    new THREE.MeshStandardMaterial({color,roughness,metalness:.09,emissive,emissiveIntensity});
  const shell=standard(0xddd6c2),rail=standard(0x6e9290),bed=standard(0x7c8d7b);
  const dark=standard(0x515f59),stone=standard(0xa8a899);
  const grass=standard(0x69813f,.81,0x596729,.24),leaf=standard(0xb1c47c,.84,0x748853,.17);
  const indicator=new THREE.MeshBasicMaterial({color:0xd8b581});
  const tracing=new THREE.MeshBasicMaterial({color:0x97baaa});
  const glass=new THREE.MeshBasicMaterial({color:0xd2e3d1,transparent:true,opacity:.085,depthWrite:false});
  const mesh=(parent,name,geometry,material,x,y,z)=>{
    const m=new THREE.Mesh(geometry,material);m.name=name;m.position.set(x,y,z);parent.add(m);return m;
  };
  const panel=(parent,name,material,x,y,z,w,h,d,round=0)=>mesh(parent,name,
    round?new RoundedBoxGeometry(w,h,d,1,round):new THREE.BoxGeometry(w,h,d),material,x,y,z);

  // Use the front half of the protected pier footprint. The glass is part
  // of a closed cassette, separate from the purely fictional field edge.
  const nursery=new THREE.Group();nursery.name='N1 / closed micro-nursery';nursery.position.z=.23;
  root.add(nursery);
  panel(nursery,'Sealed cassette lower pan',shell,0,.58,0,1.37,.19,.73,.055);
  panel(nursery,'Enclosed collector roof',shell,0,1.58,-.018,1.42,.12,.80,.04);
  panel(nursery,'Pale closed rear bulkhead',stone,0,1.065,-.355,1.29,.94,.055);
  for(const x of [-.627,.627]){
    panel(nursery,'Sealed side wall',shell,x,1.078,0,.095,.89,.723,.033);
    panel(nursery,'Pressure-window upright',rail,x,1.068,.348,.052,.96,.068);
  }
  panel(nursery,'Single low-reflection viewing pane',glass,0,1.075,.367,1.21,.91,.016).renderOrder=2;
  panel(nursery,'Thermal window mullion',rail,0,1.066,.377,.038,.92,.044);
  for(const y of [.636,1.52]) panel(nursery,'Pressure-window horizontal sill',rail,0,y,.367,1.25,.049,.065);
  const range=new THREE.Group();range.name='Covered crop trays / sample varieties';nursery.add(range);
  // Two terraces keep plants visibly different heights and out of the
  // foreground framework. Every leaf face and pot is behind the glazing.
  for(const [y,z] of [[.75,.15],[.979,-.141]]) {
    panel(range,'Soilless nursery trough',bed,0,y,z,1.11,.113,.245,.03);
    panel(range,'Recessed planting medium',dark,0,y+.058,z,1.008,.022,.184,.008);
  }
  const seedling=new THREE.SphereGeometry(1,6,4);
  const plants=[grass,leaf].map((m,k)=>{
    const leaves=new THREE.InstancedMesh(seedling,m,k===0?28:21);leaves.name=k?'Nursery / upright shoots':'Nursery / clustered foliage';range.add(leaves);return leaves;
  });
  const pose=new THREE.Object3D();
  for(let c=0;c<7;c++) {
    const rear=c>=4, x=rear?(c-5)*.335:(c-1.5)*.278;
    const y=rear?1.048:.819, z=rear?-.141:.15;
    for(let j=0;j<7;j++){
      const theta=c*.77+j*2.399963;const crown=(j%3===0)?1:0;
      const spread=.049+.019*(j%3);pose.position.set(x+Math.cos(theta)*spread,y+.063+(j%4)*.026,z+Math.sin(theta)*spread*.61);
      pose.rotation.set(.62*Math.sin(theta),theta,.61*Math.cos(theta));
      pose.scale.set(.055+(j%3)*.01,.091+(c%3)*.018,.025);pose.updateMatrix();
      // Exactly four clustered leaves and three upright leaves per plant.
      plants[crown].setMatrixAt(c*(crown?3:4)+(crown?Math.floor(j/3):j-Math.floor(j/3)-1),pose.matrix);
    }
  }
  plants.forEach(m=>{m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();});

  // The forming field is an interrupted edge, never a glowing dome over
  // the landscape. The cabinet works visually as a closed shell without it.
  const edge=new THREE.MeshBasicMaterial({color:0xa8c9b6,transparent:true,opacity:.19,depthWrite:false,
    forceSinglePass:true,side:THREE.DoubleSide});
  const strip=new THREE.BufferGeometry();
  const v=[],idx=[];
  for(let i=0;i<=16;i++){
    const t=i/16;const x=(t-.5)*1.36,y=1.519+.12*Math.sin(Math.PI*t);
    v.push(x,y,.404,x,y+.014,.404);
    if(i<16){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
  }
  strip.setAttribute('position',new THREE.Float32BufferAttribute(v,3));strip.setIndex(idx);
  mesh(nursery,'Civilian forming edge / sealed crop cassette',strip,edge,0,0,0).renderOrder=3;

  panel(root,'Service spine through pier envelope',dark,0,.26,-.052,1.10,.53,.69,.065);
  panel(root,'Recessed sample parcel slot',shell,0,.345,.34,1.01,.175,.27,.045);
  panel(root,'Sample parcel dust closure',rail,0,.341,.479,.58,.083,.034,.018);
  panel(root,'Amber service datum',indicator,-.367,.348,.476,.11,.022,.016);
  for(const x of [-.48,.48]){
    panel(root,'Shielded inductive contact',dark,x,.073,.39,.27,.081,.32,.031);
  }
  panel(root,'Central sample-lift spine',dark,0,1.99,-.117,.32,.86,.27,.047);
  panel(root,'Loop filter access strip',stone,0,1.741,.026,.264,.163,.042);

  // Recessed maintenance leads are marks on the original ground surface,
  // not a traversable slab. Subdivide to conform to terrain under the suit.
  const world=new THREE.Vector3(),local=new THREE.Vector3();
  function surfaceStrip(name,outline,material){
    const p=[],ix=[];
    for(const [sx,sz] of outline){
      world.set(sx,0,sz);root.localToWorld(world);
      world.y=sampleGround(world.x,world.z)+.018;
      root.worldToLocal(world);
      local.copy(world);p.push(local.x,local.y,local.z);
    }
    for(let i=0;i+3<outline.length;i+=2)ix.push(i,i+2,i+1,i+1,i+2,i+3);
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(ix);geo.computeVertexNormals();
    return mesh(root,name,geo,material,0,0,0);
  }
  const dock=[];
  for(let i=0;i<=8;i++){
    const z=.47+i*.15, half=.69+.075*Math.sin(i*.37);
    dock.push([-half,z],[half,z]);
  }
  // Geometry winding normal points +Y; no glow or emissive ground decals.
  surfaceStrip('Flush survey pickup / charging berth',dock,stone);
  for(const x of [-.62,.62]){
    const line=[];
    for(let i=0;i<=11;i++){
      const z=.61+i*.215, dx=x*(1+.065*i);
      line.push([dx-.026,z],[dx+.026,z]);
    }
    surfaceStrip('Flush maintenance approach datum',line,tracing);
  }
  root.userData.occupiedRadius=.96;
  return root;
}
