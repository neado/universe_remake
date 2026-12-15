import * as THREE from 'three';
import { addRainShell } from './h02-geometry.js';
import { buildMaglevTrainGroup } from './elysanthem-transit.js';
import { ROOM_ENTRY,SILL_D,WINDOW_X,thresholds } from './h02-walk.js';

export function createH02Room(hall) {
  // Same B07 scene and metre scale; this is a continuation, not a cut to
  // another renderer. Geometry in H02 faces outwards along local +x.
  const group=new THREE.Group();
  group.name='H02 / Lakeside Rain Gallery';
  group.position.set(WINDOW_X,0,-SILL_D);group.rotation.y=Math.PI;
  hall.add(group);
  const m=(color,roughness=.7,metalness=.1)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const pearl=m(0xc6cec6,.54,.21);pearl.side=THREE.DoubleSide;
  const shaded=m(0x435150), floor=m(0x55615c,.89), grout=m(0x343e3e);
  const rail=m(0x8b958c,.51,.38), bronze=m(0xa58762,.46,.44), stone=m(0xaeb8a5);
  const ink=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
  const amber=ink(0xe1c68f), sea=ink(0x78b6b6), empty=ink(0x445251);
  const clear=new THREE.MeshBasicMaterial({color:0xb1d5dd,transparent:true,opacity:.07,depthWrite:false,side:THREE.DoubleSide});
  function box(material,x,y,z,w,h,d, parent=group) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  addRainShell(group,pearl);
  box(floor,-3,-.087,0,6,.17,24);
  box(shaded,-3,-.281,0,6,.24,24);
  box(bronze,-.023,3.49,0,.062,.055,24);
  box(stone,-.21,.782,0,.41,.15,24);
  box(shaded,-.12,.365,0,.25,.73,24);
  box(clear,-.009,2.18,0,.012,2.60,24);
  box(pearl,-5.90,1.16,0,.24,2.32,24);
  box(shaded,-5.43,-1.69,0,1.07,3.1,24);
  box(amber,-5.54,.882,0,.024,.016,23.1);
  const warm=new THREE.PointLight(0xf5d5a6,8,7,2);
  warm.position.set(-4.74,2.0,-7.6);group.add(warm);
  const wash=new THREE.PointLight(0xbde9e2,8,7,2);
  wash.position.set(-1.38,2.35,1);group.add(wash);
  for (const z of [-8.1,-3.15,1.80,6.75]) {
    box(shaded,-5.766,1.27,z,.093,1.11,4.63);
    box(stone,-5.70,1.27,z,.058,1.04,4.49);
    box(rail,-5.643,1.681,z,.034,.031,4.26);
  }
  box(pearl,-4.65,2.142,-11.023,2.39,.075,.91);
  box(amber,-4.65,2.10,-10.71,2.13,.02,.034);
  box(shaded,-5.53,.77,0,.12,.18,24);
  for(const z of [-11.87,-7.93,7.93,11.87]) box(rail,-.057,2.19,z,.139,2.62,.11);
  const from=WINDOW_X-thresholds.max, to=WINDOW_X-thresholds.min;
  for(const a of [[-6,from],[to,0]]) {
    const width=a[1]-a[0];
    box(shaded,a[0]+width*.5,1.19,-11.94,width,2.38,.12);
  }
  box(shaded,-3,1.27,11.94,6,2.54,.12);
  box(pearl,(from+to)*.5,2.19,-11.97,to-from,.40,.19);
  for(let z=-11;z<12;z+=2.2) box(grout,-3,.004,z,5.98,.007,.021);
  // Two-way aisle, separate from the rain and service track.
  box(bronze,-5.06,.012,0,.047,.015,23.72);
  box(amber,-5.06,.013,-11.71,.50,.016,.036);
  for(const z of [-8,0,8]){
    box(stone,-3.48,-.58,z,4.02,.87,1.12);
    box(shaded,-4.11,-1.36,z,2.9,.59,.75).rotation.z=.71;
  }
  for(const z of [-6.9,5.8]){
    box(shaded,-5.14,.25,z,.83,.49,2.04);
    box(stone,-5.14,.51,z,.91,.087,2.13);
  }
  // The in-game sample sits in the docking socket at child eye/arm height.
  box(bronze,-.351,.916,.08,.26,.068,.53);
  box(shaded,-.371,.955,.08,.16,.018,.265);
  const measure=box(sea,-.373,.968,.08,.098,.022,.095);
  box(empty,-.373,.953,.08,.10,.018,.23);
  box(shaded,.44,.56,0,.8,.20,5.02);
  box(empty,.44,.671,0,.66,.022,4.92);
  const waterline=box(sea,.44,.691,0,.62,.018,4.80);
  waterline.visible=false;measure.visible=false;
  // An upright mechanical level gauge can be read with the window and train
  // still in frame. Its silhouette and level change, not only its color.
  box(bronze,-.24,1.225,.12,.16,.46,.28);
  box(shaded,-.33,1.225,.12,.028,.39,.228);
  for(let i=0;i<5;i++)box(amber,-.351,1.068+i*.073,.180,.012,.008,i%2?.032:.063);
  box(empty,-.35,1.222,.08,.021,.34,.067);
  const column=box(sea,-.367,1.08,.08,.019,.038,.055);
  box(rail,-.277,1.451,.12,.187,.03,.279);

  // Tag emitted from geometry, so the dry return is identifiable regardless
  // of HUD visibility and the signage stays with the model on motion.
  box(shaded,-5.72,1.53,-10.2,.05,.35,.80);
  // H02 strokes, etched in three pale track motifs (no texture loads).
  for(const z of [-10.4,-10.25,-10.03,-9.88]) box(amber,-5.692,1.53,z,.013,.19,.022);
  for(const z of [-10.325,-10.14,-9.95]) box(amber,-5.692,1.53,z,.014,.023,.134);

  const trackX=16.8;
  box(shaded,trackX,-1.40,0,3.10,.52,125);
  box(rail,trackX-.83,-1.10,0,.08,.042,125);
  box(rail,trackX+.83,-1.10,0,.08,.042,125);
  for(const z of [-40,-20,0,20,40]){
    box(shaded,trackX,-3.38,z,.68,3.6,.87);
  }
  const train=buildMaglevTrainGroup();
  train.scale.setScalar(2.64);group.add(train);
  const drops=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0029,.0017,.145,4),
    new THREE.MeshBasicMaterial({color:0xc4e7e0,transparent:true,opacity:.63,depthWrite:false}),150);
  group.add(drops);drops.visible=false;drops.frustumCulled=false;
  const xf=new THREE.Object3D();
  let time=0;
  return {
    pose(s,dt){
      // Outside rails are modelled at real scale in the same coordinate
      // system as the sill. Only the very distant coastline is from the ring.
      time+=THREE.MathUtils.clamp(dt||0,0,.25);
      train.position.set(trackX,-1.08,-54+(time*6.7)%108);
      train.visible=s.d>ROOM_ENTRY-4;
      const {rain}=s;
      waterline.visible=rain.waterline;
      measure.visible=rain.phase!=='waiting';
      measure.scale.z=rain.waterline?2.36:1;
      column.visible=rain.phase!=='waiting';
      column.scale.y=rain.waterline?8.8:1;
      column.position.y=rain.waterline?1.22:1.08;
      const t=rain.rainElapsed;
      drops.visible=s.d>=ROOM_ENTRY && Number.isFinite(t) && t<5.5;
      if(drops.visible){
        drops.material.opacity=.48*Math.min(t*6,1,(5.5-t)*1.8);
        for(let i=0;i<drops.count;i++){
          const k=i*2.3999632297;
          xf.position.set(.44+Math.sin(k)*.25, .71+2.52*(1-((i*.618033+t*1.1)%1)),5.8*Math.cos(i*1.94132));
          xf.rotation.z=.013*Math.sin(k);xf.updateMatrix();drops.setMatrixAt(i,xf.matrix);
        }
        drops.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
