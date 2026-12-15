import * as T from 'three';
import { anatomicalSections } from './traveler-anatomy.mjs';
import { jacketSurface, makeClothLimb, makeFiberLob } from './traveler-tailoring.mjs';
import { civicWeave } from './traveler-weave.mjs';

// Local, textureless civilian transit clothing; no combat/EVA rig dependency.
export const TRAVELER_HEIGHT=1.765;
export const CIVIC_GRIP=Object.freeze({x:.176,y:.887,z:.235});
const FORWARD=new T.Vector3(0,0,1);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const sCurve=t=>t*t*(3-2*t);
export function travelerStride(speed){
  const pace=clamp((speed-.55)/2.85,0,1);
  return {meters:lerp(.73,1.35,pace),plant:lerp(.64,.50,pace)};
}
export function approachTravelerYaw(current,target,seconds){
  const dt=clamp(seconds,0,.05), difference=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  const step=clamp(difference*(1-Math.exp(-dt*15)),-dt*7,dt*7);
  return Math.atan2(Math.sin(current+step),Math.cos(current+step));
}
const swatch={
  textile:'#ffffff', trouser:'#6b7f8d', lining:'#536d7b', inside:'#918d80',
  piping:'#b49b70', facing:'#d8cbb3', selvedge:'#b5b2a6', shoe:'#86877b', sole:'#454e50',
  skin:'#c39884', face:'#ffffff', eye:'#ffffff', iris:'#697b68',
  pupil:'#2d332d', brow:'#8d7663', hair:'#ffffff', lash:'#594a43',
};
const skinBase=new T.Color('#cea38c'),lipColor=new T.Color('#ae6869'),shadowColor=new T.Color('#916356');
const eyeWhite=new T.Color('#d2cbbd'),irisWarm=new T.Color('#697a5f'),irisDark=new T.Color('#30392e');
function decodeSection(name,pigment){
  const data=anatomicalSections[name];
  const p=atob(data.positions),f=atob(data.indices),xyz=[],index=[],colors=[];
  for(let i=0;i<p.length;i+=6){
    const point=[];
    for(let k=0;k<6;k+=2){
      const value=p.charCodeAt(i+k)+256*p.charCodeAt(i+k+1);
      point.push((value>=32768?value-65536:value)/8192);
    }
    if(name==='head'){
      // Keep the long licensed neck topology, tailoring only the cloth-side
      // boundary. The cheek and frontal chin never collapse into this blend.
      const tidy=clamp((1.528-point[1])/.041,0,1);
      const back=clamp((.076-point[2])/.027,0,1);
      point[0]*=1-tidy*back*.16;
      point[2]=-.020+(point[2]+.020)*(1-tidy*back*.12);
      const below=clamp((1.510-point[1])/.040,0,1);
      // Bring the original cut neck loop inside the top. No floating gap or
      // separate plug survives when the view turns or the body starts moving.
      point[1]-=.047*below*below;
      point[0]*=1-.30*below;
      point[2]=-.028+(point[2]+.028)*(1-.28*below);
      // A slight relaxed lift at the mouth corners, with a closed lip line.
      if(point[2]>.075){
        const atCorner=Math.exp(-(((Math.abs(point[0])-.022)/.010)**2)-(((point[1]-1.564)/.011)**2));
        point[1]+=.0026*atCorner;
        const mid=Math.exp(-((point[0]/.026)**2)-(((point[1]-1.563)/.010)**2));
        point[2]-=.0009*mid;
        point[1]+=.00065*mid*Math.tanh(point[0]*43);
      }
    }
    if(name==='hand'){
      const finger=clamp((-point[1]-.045)/.092,0,1);
      point[2]+=.013*finger*finger;
      point[0]*=1-.07*finger;
    }
    xyz.push(...point);
    if(pigment)colors.push(...pigment(point,i/6).toArray());
  }
  for(let i=0;i<f.length;i+=2)index.push(f.charCodeAt(i)+256*f.charCodeAt(i+1));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  if(pigment)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}
function rings(rows,n=14){
  const vertices=[],index=[];
  for(const [y,width,depth,z=0,x=0] of rows)for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n;
    vertices.push(x+Math.sin(a)*width,y,z+Math.cos(a)*depth);
  }
  for(let k=0;k<rows.length-1;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=k*n+i,b=k*n+j,c=a+n,d=b+n;
    // Row order can be ascending or descending; preserve outward winding.
    if(rows[0][0]<rows.at(-1)[0]) index.push(a,b,c,b,d,c);
    else index.push(a,c,b,b,c,d);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}
const sharp=.0003;
function soleGeo(isSole=false){
  return rings(isSole?[
    [0,sharp,sharp,.046],[.004,.057,.118,.046],[.016,.058,.118,.046],[.023,sharp,sharp,.045],
  ]:[
    [.015,sharp,sharp,.046],[.020,.056,.115,.046],[.056,.055,.111,.045],
    [.074,.049,.090,.032],[.108,.039,.050,-.003],[.122,.035,.038,-.008],[.123,sharp,sharp,-.007],
  ],18);
}
export function createCityTraveler(){
  const root=new T.Group(),body=new T.Group(),head=new T.Group(),upper=new T.Group();
  root.name='CityTraveler';body.name='FittedCivilianUniform';head.name='UncoveredHumanHead';root.userData.travelerConcept='adult-blonde-civic';
  root.add(body);body.add(upper,head);
  const maps=civicWeave();
  const mats=Object.fromEntries(Object.entries(swatch).map(([k,v])=>[k,new T.MeshStandardMaterial({
    color:v,roughness:({eye:.58,face:.91,skin:.92,hair:.95,textile:.96,piping:.85,shoe:.83})[k]??.90,
    vertexColors:['face','eye','hair','textile'].includes(k),
    ...(['face','skin','hair','textile'].includes(k)?{metalness:0}:{}),
  })]));
  mats.textile=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.95,
    sheen:.25,sheenColor:new T.Color('#e5ded0'),sheenRoughness:.84,specularIntensity:.28,
    ...maps,normalScale:new T.Vector2(.32,.32)});
  function add(g,style,name,parent=body){
    const m=new T.Mesh(g,mats[style]);m.name=name;parent.add(m);return m;
  }
  const blob=(parent,name,style,x,y,z,sx,sy,sz,n=10)=> {
    const m=add(new T.SphereGeometry(1,n,7),style,name,parent);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
  };
  add(rings([
    [.810,sharp,sharp],[.830,.118,.077,-.003],[.878,.147,.093,-.004],[.940,.138,.091,-.003],
    [.965,.123,.084,-.003],[.978,sharp,sharp,0],
  ]),'trouser','HighWaistTrousers');
  const mantle=[
    [.890,.160,.113,-.008],[.914,.162,.115,-.006],[.952,.155,.111,-.003],
    [.997,.137,.105,-.004],[1.063,.126,.099,-.007],[1.126,.133,.104,-.008],
    [1.197,.145,.111,-.008],[1.257,.157,.109,-.009],[1.317,.167,.096,-.008],
    [1.360,.174,.087,-.010],[1.394,.157,.076,-.011],[1.420,.107,.060,-.010],
    [1.442,.059,.051,-.010],[1.450,.045,.047,-.010],[1.459,sharp,sharp,-.010],
  ];
  const tailored=jacketSurface(mantle);
  add(tailored.geometry,'textile','PearlTransitTextile',upper);
  add(tailored.overlap,'facing','OffsetFoldedLapel',upper);
  add(tailored.closure,'piping','TaperedWovenClosure',upper);
  for(const dart of tailored.darts)add(dart,'selvedge','CurvedTailoringDart',upper);
  add(tailored.hem,'inside','RecessedHangingHem',upper);
  // Soft stand collar fitted to the existing anatomical neckline.
  const collar=rings([
    [1.420,.071,.057,-.008],[1.429,.065,.053,-.008],[1.445,.057,.049,-.009],
    [1.464,.051,.045,-.010],[1.477,.048,.043,-.010],
  ],36);
  const collarP=collar.attributes.position;
  for(let i=0;i<collarP.count;i++){
    const x=collarP.getX(i),z=collarP.getZ(i);
    collarP.setY(i,collarP.getY(i)-.0105*Math.max(0,(z+.01)/.055)**1.2*Math.exp(-((x/.037)**2)));
  }
  collarP.needsUpdate=true;collar.computeVertexNormals();
  add(collar,'lining','SoftLowCollar',upper);
  // Reconstructed anatomical features from the CC0 base mesh. The face,
  // ears and neck are continuous geometry, with pigment at actual features.
  add(decodeSection('head',([x,y,z],i)=>{
    const t=(p,w)=>Math.exp(-((p/w)**2));const front=clamp((z-.048)*21,0,1);
    const mouthCurve=1.563+.002*t(Math.abs(x)-.016,.011);
    const lips=front*t(x,.024)*t(y-mouthCurve,.0055)*.66;
    const cheeks=front*t(Math.abs(x)-.054,.020)*t(y-1.604,.020)*.19;
    const lid=front*t(Math.abs(x)-.031,.018)*t(y-1.635,.0065)*.064;
    const jaw=front*t(y-1.536,.018)*.13;
    const freckles=front*t(y-1.606,.016)*Math.max(0,Math.sin(i*87.196)-.81)*.25;
    const local=.011*Math.sin(x*278+y*193)+.008*Math.cos(y*518+z*284);
    const lowerLid=front*t(Math.abs(x)-.032,.018)*t(y-1.619,.011);
    return skinBase.clone().lerp(lipColor,lips+cheeks).lerp(shadowColor,lid+jaw+freckles)
      .multiplyScalar(1+local+.067*lowerLid);
  }),'face','AnatomicalFaceAndNeck',head);
  add(decodeSection('eyes',([x,y,z])=>{
    const radial=Math.hypot(Math.abs(x)-.03125,y-1.627);
    const iris=z>.066&&radial<.0065;
    return iris?(radial<.0031?irisDark:irisWarm):eyeWhite;
  }),'eye','AnatomicalEyeGlobes',head);
  // Explicit small irises sit inside the shaped eyelid opening; the lenses
  // are low contrast and small enough not to read as glass toy eyes.
  for(const side of [-1,1]){
    blob(head,'NaturalIris','iris',side*.03125,1.627,.0705,.0044,.0046,.00105,14);
    blob(head,'Pupil','pupil',side*.03125,1.627,.0719,.00205,.00215,.00060,12);
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(side*.016,1.648,.0785),
      new T.Vector3(side*.029,1.652,.0775),
      new T.Vector3(side*.042,1.649,.072),
      new T.Vector3(side*.054,1.643,.0645),
    ]);
    add(new T.TubeGeometry(curve,12,.00101,5,false),'brow','NaturalBrow',head);
  }
  for(const side of [-1,1]){
    const lash=new T.CatmullRomCurve3([
      new T.Vector3(side*.018,1.629,.073),new T.Vector3(side*.030,1.634,.072),
      new T.Vector3(side*.041,1.631,.0694),new T.Vector3(side*.049,1.628,.0635),
    ]);
    add(new T.TubeGeometry(lash,12,.00058,5,false),'lash','SoftLashLine',head);
  }
  const hairPose=new T.Group();hairPose.name='SculptedBlondeLayers';head.add(hairPose);
  add(makeFiberLob(),'hair','LayeredBlondeLob',hairPose);
  const L1=.430,L2=.421;
  const legs=[-1,1].map(side=>{
    const fabric=makeClothLimb('trouser',side);
    const calf=new T.Group();calf.name='TrouserCalf';body.add(calf);
    add(fabric.geometry,'textile','ContinuousTrouserTextile');
    const foot=new T.Group();foot.name='LowTransitBoot';body.add(foot);
    add(soleGeo(false),'shoe','BootUpper',foot);add(soleGeo(true),'sole','ThinRubberSole',foot);
    return {side,fabric,calf,foot};
  });
  const handGeometry=decodeSection('hand');
  const arms=[-1,1].map(side=>{
    const pivot=new T.Group(),elbow=new T.Group();upper.add(pivot);pivot.add(elbow);
    pivot.position.set(side*.149,1.365,-.013);elbow.position.y=-.274;
    const fabric=makeClothLimb('sleeve',side);
    add(fabric.geometry,'textile','ContinuousSetInSleeve',upper);
    const hand=add(handGeometry,'skin','AnatomicalRelaxedHand',elbow);
    hand.position.set(0,-.226,.005);hand.scale.set(side*.94,.82,.86);hand.rotation.z=side*.047;
    const palmDatum=new T.Object3D();palmDatum.name=side>0?'GuidePalmDatum':'FreePalmDatum';
    palmDatum.position.set(0,-.270,.003);elbow.add(palmDatum);
    return {side,pivot,elbow,fabric};
  });
  const hip=new T.Vector3(),ankle=new T.Vector3(),delta=new T.Vector3(),bend=new T.Vector3(),knee=new T.Vector3();
  const sleeveHead=new T.Vector3(),sleeveHinge=new T.Vector3(),sleeveWrist=new T.Vector3(),wrist=new T.Vector3(0,-.230,.003);
  const down=new T.Vector3(0,-1,0),direction=new T.Vector3();
  const reach=new T.Vector3(),reachAxis=new T.Vector3(),guideElbow=new T.Vector3(),elbowAway=new T.Vector3(1,0,-.49),guideQ=new T.Quaternion();
  function pose({phase=0,effort=0,sideMove=0,forwardMove=1,speed=2.15,mounted=false}={}){
    const energy=mounted?0:clamp(effort,0,1), yawPhase=phase*Math.PI*2, bob=-.013+(Math.sin(yawPhase*2)*.015+.013)*energy;
    upper.position.y=bob;head.position.y=bob;upper.rotation.y=Math.sin(yawPhase)*.066*energy;
    upper.rotation.x=.025*energy*forwardMove;
    const {meters,plant}=travelerStride(speed),travel=meters*plant;
    // Through the planted phase the foot moves backward in model space by
    // exactly the ground distance advanced. The easing applies in the air.
    for(let i=0;i<legs.length;i++){
      const {side,fabric,calf,foot}=legs[i],t=((phase+i*.5)%1+1)%1;
      const walk=t<plant?t/plant:(t-plant)/(1-plant);
      const stride=t<plant?.5-walk:sCurve(walk)-.5;
      const lift=t<plant?0:Math.sin(Math.PI*walk)**1.42*.104;
      hip.set(side*.083,.917+bob-.030*energy,0);
      const floor=lift*energy;
      const px=side*.094+sideMove*travel*stride*energy;
      const pz=side*.027+forwardMove*travel*stride*energy;
      foot.position.set(px,floor,pz);
      foot.rotation.y=side*.064+sideMove*.13*energy;
      foot.rotation.x=t<plant?0:Math.sin(Math.PI*walk*2)*.10*energy;
      ankle.set(px,.076+floor,pz-.012);
      delta.subVectors(ankle,hip);
      const d=clamp(delta.length(),Math.abs(L1-L2)+.005,L1+L2-.002);
      delta.normalize();
      bend.copy(FORWARD).addScaledVector(delta,-delta.z).normalize();
      const along=(L1*L1+d*d-L2*L2)/(2*d);
      knee.copy(hip).addScaledVector(delta,along).addScaledVector(bend,Math.sqrt(Math.max(0,L1*L1-along*along)));
      fabric.deform(hip,knee,ankle);
      direction.subVectors(ankle,knee).normalize();calf.position.copy(knee);
      calf.quaternion.setFromUnitVectors(down,direction);
    }
    for(const {side,pivot,elbow,fabric} of arms){
      const swing=Math.cos(yawPhase)*side;
      pivot.rotation.set(swing*.353*energy*forwardMove+.02,0,side*(.063+.021*energy));
      elbow.rotation.x=-.123-(.22+swing*.075)*energy;
      elbow.rotation.y=side*.049;
      if(mounted&&side>0){
        const upperLen=.274,lowerLen=.270;
        reach.set(CIVIC_GRIP.x,CIVIC_GRIP.y-bob,CIVIC_GRIP.z);
        reachAxis.subVectors(reach,pivot.position);
        const length=clamp(reachAxis.length(),.06,upperLen+lowerLen-.0005);
        reachAxis.normalize();
        const along=(upperLen**2+length**2-lowerLen**2)/(2*length);
        guideElbow.copy(elbowAway).addScaledVector(reachAxis,-elbowAway.dot(reachAxis)).normalize()
          .multiplyScalar(Math.sqrt(Math.max(0,upperLen**2-along**2))).addScaledVector(reachAxis,along);
        pivot.quaternion.setFromUnitVectors(down,direction.copy(guideElbow).normalize());
        guideElbow.add(pivot.position);
        direction.subVectors(reach,guideElbow).normalize();
        guideQ.setFromUnitVectors(down,direction);
        elbow.quaternion.copy(pivot.quaternion).invert().multiply(guideQ);
      }
      sleeveHead.copy(pivot.position);sleeveHead.y+=.028;sleeveHead.x-=side*.040;
      sleeveHinge.copy(elbow.position).applyQuaternion(pivot.quaternion).add(pivot.position);
      sleeveWrist.copy(wrist).applyQuaternion(elbow.quaternion).add(elbow.position)
        .applyQuaternion(pivot.quaternion).add(pivot.position);
      fabric.deform(sleeveHead,sleeveHinge,sleeveWrist);
    }
    head.rotation.y=upper.rotation.y*-.24;hairPose.rotation.y=upper.rotation.y*.11;
  }
  pose();
  return {root,pose};
}
