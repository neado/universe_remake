import * as T from 'three';
import { anatomicalSections } from './traveler-anatomy.mjs';
import { jacketSurface, makeClothLimb, makeFiberLob } from './traveler-tailoring.mjs';
import { civicWeave } from './traveler-weave.mjs';

// Original same-pigment civilian nanocell garment, not an EVA rig.
export const TRAVELER_HEIGHT=1.765;
export const CIVIC_NANO_TINT=0xd3ccc0;
export const CIVIC_GRIP=Object.freeze({x:.176,y:.887,z:.235});
const FORWARD=new T.Vector3(0,0,1);
const HEAD_SCALE=1.032;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const sCurve=t=>t*t*(3-2*t);
export function travelerStride(speed){
  const pace=clamp((speed-.55)/2.85,0,1);
  return {meters:lerp(.73,1.35,pace),plant:lerp(.64,.50,pace)};
}
export function approachTravelerYaw(current,target,seconds){
  const dt=clamp(seconds,0,.05), difference=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  const speed=5.1+1.65*clamp(Math.abs(difference)/Math.PI,0,1);
  const step=clamp(difference*(1-Math.exp(-dt*13)),-dt*speed,dt*speed);
  return Math.atan2(Math.sin(current+step),Math.cos(current+step));
}
const swatch={
  textile:CIVIC_NANO_TINT, suitEdge:CIVIC_NANO_TINT, sole:CIVIC_NANO_TINT,
  skin:'#cda18c', face:'#ffffff', eye:'#ffffff', iris:'#61776c',
  pupil:'#2e372f', brow:'#67523b', hair:'#ffffff', lash:'#5b4b41',
};
const skinBase=new T.Color('#c99d86'),lipColor=new T.Color('#a46966'),shadowColor=new T.Color('#966e5e');
const eyeWhite=new T.Color('#e0d7c8'),irisWarm=new T.Color('#697e70'),irisDark=new T.Color('#34423a');
function decodeSection(name,pigment,closed=false){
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
      // Sculpt cheek plane, jaw angle and lip contours in actual geometry.
      // Regions fade well before the eye alignment or skull/hair anchors.
      const [x,y,z]=point,front=clamp((z-.047)/.047,0,1),g=(u,w)=>Math.exp(-((u/w)**2));
      const cheek=g(Math.abs(x)-.053,.021)*g(y-1.602,.022);
      const jaw=g(Math.abs(x)-.049,.029)*g(y-1.552,.025);
      const mouth=g(x,.024)*g(y-1.563,.009);
      const corner=g(Math.abs(x)-.020,.009)*g(y-1.564,.011);
      const philtrum=g(x,.012)*g(y-1.577,.010);
      const noseBridge=g(x,.014)*g(y-1.618,.020),noseTip=g(x,.017)*g(y-1.597,.012);
      const chin=g(x,.031)*g(y-1.540,.012);
      const orbital=g(Math.abs(x)-.035,.019)*g(y-1.615,.016);
      point[0]*=1+front*(.019*cheek-.034*jaw-.025*noseTip);
      point[2]+=front*(.0042*cheek-.0019*jaw+.0021*mouth-.0016*philtrum+
        .0034*noseBridge+.0022*noseTip+.0022*chin+.0016*orbital);
      point[1]+=front*(.0023*corner+.0006*mouth*Math.tanh(x*40)-.0005*jaw);
    }
    if(name==='hand'){
      const finger=clamp((-point[1]-.045)/.092,0,1),fan=clamp((point[0]+.024)/.053,0,1);
      // Individual curl increases toward the ulnar side, not a pinched mitt.
      point[2]+=(.010+.008*fan)*finger*finger;
      point[1]+=.0031*fan*finger*finger;
      point[0]*=1-.072*finger;
      if(closed){
        // Gently curve the outer digits at the two knuckles while leaving
        // pad and wrist in place. Thumb is already modeled in the CC0 mesh.
        const distal=finger**1.43;
        point[1]+=(.025+.009*fan)*distal;
        point[2]+=(.033+.012*fan)*distal;
        point[0]*=1-.16*distal;
      }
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
function soleGeo(isSole=false,side=1){
  // Foot last: snug heel cup, inward arch, flared toe box, and ankle
  // above a slim midsole. The original level datum remains y=0.
  const g=rings(isSole?[
    [0,sharp,sharp,.055],[.001,.048,.112,.052],[.010,.051,.115,.050],
    [.015,.048,.111,.049],[.016,sharp,sharp,.046]
  ]:[
    [.012,sharp,sharp,.050],[.016,.049,.113,.050],[.032,.050,.108,.049],
    [.054,.044,.090,.035],[.071,.039,.071,.021],[.089,.035,.051,.009],
    [.103,.034,.045,.001],[.116,.033,.039,-.005],[.119,sharp,sharp,-.006]
  ],20);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const toe=clamp((z-.037)/.120,0,1), heel=clamp((.010-z)/.068,0,1);
    const inseam=clamp(side*x/.046,0,1),arch=Math.exp(-(((z-.024)/.034)**2));
    const ease=Math.exp(-(((y-.057)/.025)**2)),across=clamp(Math.abs(x)/.045,0,1);
    const upperFold=isSole?0:.0016*ease*Math.sin(88*z+36*x)*across;
    p.setXYZ(i,x*(1-.24*heel-.075*arch*inseam)+side*.007*toe,
      y+upperFold+(isSole?0:.006*toe**3*clamp((.045-y)/.030,0,1)),
      z-.015*toe**2*Math.max(0,-side*x/.043)+.0028*heel*across);
  }
  g.computeVertexNormals();return g;
}
export function createCityTraveler(){
  const root=new T.Group(),body=new T.Group(),head=new T.Group(),upper=new T.Group();
  root.name='CityTraveler';body.name='QuartzNanocellTransitSuit';head.name='UncoveredHumanHead';root.userData.travelerConcept='adult-blonde-civic';
  root.add(body);body.add(upper,head);head.scale.set(1.014,HEAD_SCALE,1);
  const maps=civicWeave();
  const mats=Object.fromEntries(Object.entries(swatch).map(([k,v])=>[k,new T.MeshStandardMaterial({
    color:v,roughness:({eye:.53,face:.91,skin:.92,hair:.95,textile:.96,suitEdge:.93,sole:1.0})[k]??.90,
    vertexColors:['face','eye','hair','textile'].includes(k),
    ...(['face','skin','hair','textile'].includes(k)?{metalness:0}:{}),
  })]));
  mats.textile=new T.MeshPhysicalMaterial({color:CIVIC_NANO_TINT,vertexColors:true,roughness:.96,
    sheen:.22,sheenColor:new T.Color(CIVIC_NANO_TINT),sheenRoughness:.89,specularIntensity:.22,
    ...maps,normalScale:new T.Vector2(.22,.22)});
  // Clothing is quartz throughout. Different weave density alone shapes 
  // small ordered polygons under moving daylight, not black/copper piping.
  mats.panelFill=mats.textile.clone();mats.panelFill.roughness=.87;
  mats.panelFill.sheen=.29;mats.panelFill.sheenRoughness=.94;
  mats.panelFilled=mats.panelFill.clone();mats.panelFilled.vertexColors=false;
  // Soft skin return, small specular lobe; no lacquer or globally luminous
  // material. The eye and skin highlights derive from existing station lights.
  mats.face=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.88,
    specularIntensity:.235,clearcoat:0,sheen:.075,sheenColor:new T.Color('#b5887f'),sheenRoughness:.89});
  mats.hair=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.84,
    specularIntensity:.24,clearcoat:0,sheen:.185,sheenColor:new T.Color('#ba9b67'),sheenRoughness:.83});
  function add(g,style,name,parent=body){
    const m=new T.Mesh(g,Array.isArray(style)?style.map(s=>mats[s]):mats[style]);m.name=name;parent.add(m);return m;
  }
  const blob=(parent,name,style,x,y,z,sx,sy,sz,n=10)=> {
    const m=add(new T.SphereGeometry(1,n,7),style,name,parent);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
  };
  add(rings([
    [.791,sharp,.016,-.009],[.806,.062,.047,-.011],[.834,.114,.074,-.008],[.861,.139,.087,-.006],[.907,.143,.093,-.007],
    [.951,.133,.085,-.007],[.974,sharp,sharp,-.006],
  ]),'suitEdge','HighWaistTrousers');
  const mantle=[
    [.850,.156,.105,-.007],[.886,.158,.111,-.007],[.919,.160,.114,-.006],[.959,.153,.110,-.006],
    [1.002,.141,.104,-.004],[1.064,.134,.101,-.006],[1.126,.140,.105,-.008],
    [1.197,.148,.110,-.010],[1.254,.156,.106,-.012],[1.316,.165,.094,-.012],
    [1.354,.172,.088,-.013],[1.384,.156,.078,-.013],[1.418,.106,.060,-.010],
    [1.442,.059,.051,-.010],[1.450,.045,.047,-.010],[1.459,sharp,sharp,-.010],
  ];
  const tailored=jacketSurface(mantle);
  add(tailored.geometry,'textile','PearlTransitTextile',upper);
  add(tailored.shoulderPanels,'panelFilled','FoldtideSoftPolygonYoke',upper);
  add(tailored.overlap,'suitEdge','OffsetFoldedLapel',upper);
  add(tailored.closure,'suitEdge','TaperedWovenClosure',upper);
  for(const dart of tailored.darts)add(dart,'suitEdge','CurvedTailoringDart',upper);
  add(tailored.hem,'suitEdge','RecessedHangingHem',upper);
  // Soft stand collar fitted to the existing anatomical neckline.
  const collar=rings([
    [1.420,.071,.057,-.008],[1.429,.065,.053,-.008],[1.445,.057,.049,-.009],
    [1.464,.052,.047,-.010],[1.484,.049,.044,-.011],
  ],36);
  const collarP=collar.attributes.position;
  for(let i=0;i<collarP.count;i++){
    const x=collarP.getX(i),z=collarP.getZ(i);
    collarP.setY(i,collarP.getY(i)-.0105*Math.max(0,(z+.01)/.055)**1.2*Math.exp(-((x/.037)**2)));
  }
  collarP.needsUpdate=true;collar.computeVertexNormals();
  add(collar,'suitEdge','SoftLowCollar',upper);
  // Reconstructed anatomical features from the CC0 base mesh. The face,
  // ears and neck are continuous geometry, with pigment at actual features.
  const face=add(decodeSection('head',([x,y,z],i)=>{
    const t=(p,w)=>Math.exp(-((p/w)**2));const front=clamp((z-.048)*21,0,1);
    const mouthCurve=1.563+.0015*t(Math.abs(x)-.015,.012);
    const lips=front*t(x,.026)*t(y-mouthCurve,.0061)*.54;
    const cheeks=front*t(Math.abs(x)-.053,.024)*t(y-1.604,.024)*.20;
    // Pigment follows the actual cheek plane and soft orbital crease.
    // Deliberately avoid uniform beige surfaces or painted-on heavy liner.
    const lid=front*t(Math.abs(x)-.032,.018)*t(y-1.638,.0083)*.108;
    const innerEye=front*t(Math.abs(x)-.020,.0091)*t(y-1.630,.016)*.062;
    const jaw=front*t(y-1.536,.019)*.093;
    const freckles=front*t(y-1.606,.015)*Math.max(0,Math.sin(i*87.196)-.81)*.32;
    const noseLight=front*t(x,.014)*t(y-1.606,.036)*.047;
    const lateral=front*t(Math.abs(x)-.051,.030)*t(y-1.596,.043)*.035;
    const local=.010*Math.sin(x*278+y*193)+.007*Math.cos(y*518+z*284)+
      .0051*Math.cos(i*371.47)*Math.sin(i*47.03);
    const waterline=front*t(Math.abs(x)-.033,.014)*t(y-1.6205,.0037);
    return skinBase.clone().lerp(lipColor,lips+cheeks+lateral).lerp(shadowColor,lid+innerEye+jaw+freckles)
      .multiplyScalar(1+local+noseLight+.046*waterline);
  }),'face','AnatomicalFaceAndNeck',head);
  const faceProbe=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1),0,.40);
  // Sample the forward-most actual face triangle for details placed on
  // shaped brow bones—not a fixed-Z decal that disappears inside the skull.
  const faceZ=(x,y)=>{
    faceProbe.ray.origin.set(x,y,.29);
    return faceProbe.intersectObject(face,false)[0]?.point.z?? .071;
  };
  add(decodeSection('eyes',([x,y,z])=>{
    const radial=Math.hypot(Math.abs(x)-.03125,y-1.627);
    const iris=z>.066&&radial<.0065;
    const corner=Math.max(0,Math.abs(Math.abs(x)-.03125)-.004)*50;
    return iris?(radial<.0031?irisDark:irisWarm):eyeWhite.clone().lerp(lipColor,Math.min(.16,corner));
  }),'eye','AnatomicalEyeGlobes',head);
  // Explicit small irises sit inside the shaped eyelid opening; the lenses
  // are low contrast and small enough not to read as glass toy eyes.
  for(const side of [-1,1]){
    blob(head,'NaturalIris','iris',side*.03125,1.6272,.07068,.0044,.00435,.00101,14);
    blob(head,'Pupil','pupil',side*.03125,1.6272,.0719,.0019,.00196,.00057,12);
    const ps=[],is=[],n=17;
    const base=(u)=>[side*(.014+.047*u),1.644+.0034*Math.sin(Math.PI*u)+.0021*Math.sin(Math.PI*u*1.37)-.0050*u*u,
      (.00095+.00113*Math.sin(Math.PI*(u**.62)))*Math.max(.17,1-.87*u*u)];
    for(let k=0;k<=n;k++){
      const [x,y,w]=base(k/n);
      for(const off of [-1,1]){
        const Y=y+w*off;ps.push(x,Y,faceZ(x,Y)+.00135);
      }
      if(k<n){const i=k*2;is.push(i,i+2,i+1,i+1,i+2,i+3);}
    }
    for(let k=0;k<22;k++){
      const u=(k+.6)/22,[x,y,w]=base(u),start=ps.length/3;
      for(let i=0;i<=2;i++){
        const t=i/2,xx=x+side*(.0013+.0017*u)*t,yy=y-.61*w+t*(w*1.24+.0011*(1-u));
        const z=faceZ(xx,yy)+.00155;
        ps.push(xx-.00019*(1-.8*t),yy,z,xx+.00022*(1-.8*t),yy,z);
      }
      is.push(start,start+2,start+1,start+1,start+2,start+3,start+2,start+4,start+3,start+3,start+4,start+5);
    }
    if(side<0)for(let i=0;i<is.length;i+=3)[is[i],is[i+1]]=[is[i+1],is[i]];
    const eyebrow=new T.BufferGeometry();eyebrow.setAttribute('position',new T.Float32BufferAttribute(ps,3));eyebrow.setIndex(is);
    eyebrow.computeVertexNormals();
    mats.brow.side=T.DoubleSide;
    add(eyebrow,'brow','NaturalBrow',head);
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
  const L1=.416,L2=.399;
  const legs=[-1,1].map(side=>{
    const fabric=makeClothLimb('trouser',side);
    const calf=new T.Group();calf.name='TrouserCalf';body.add(calf);
    add(fabric.geometry,'textile','ContinuousTrouserTextile');
    const foot=new T.Group();foot.name='LowTransitBoot';body.add(foot);
    add(soleGeo(false,side),'suitEdge','BootUpper',foot);add(soleGeo(true,side),'sole','ThinRubberSole',foot);
    return {side,fabric,calf,foot};
  });
  const handGeometry=decodeSection('hand'),guidingHandGeometry=decodeSection('hand',null,true);
  const arms=[-1,1].map(side=>{
    const pivot=new T.Group(),elbow=new T.Group();upper.add(pivot);pivot.add(elbow);
    pivot.position.set(side*.151,1.359,-.014);elbow.position.y=-.274;
    const fabric=makeClothLimb('sleeve',side);
    add(fabric.geometry,['textile','panelFill'],'ContinuousSetInSleeve',upper);
    const hand=add(handGeometry,'skin','AnatomicalRelaxedHand',elbow);
    hand.position.set(0,-.226,.005);hand.scale.set(side*.96,.88,.88);hand.rotation.z=side*.047;
    const palmDatum=new T.Object3D();palmDatum.name=side>0?'GuidePalmDatum':'FreePalmDatum';
    palmDatum.position.set(0,-.270,.003);elbow.add(palmDatum);
    return {side,pivot,elbow,fabric,hand};
  });
  const hip=new T.Vector3(),ankle=new T.Vector3(),delta=new T.Vector3(),bend=new T.Vector3(),knee=new T.Vector3();
  const sleeveHead=new T.Vector3(),sleeveHinge=new T.Vector3(),sleeveWrist=new T.Vector3(),wrist=new T.Vector3(0,-.230,.003);
  const down=new T.Vector3(0,-1,0),direction=new T.Vector3();
  const reach=new T.Vector3(),reachAxis=new T.Vector3(),guideElbow=new T.Vector3(),elbowAway=new T.Vector3(1,0,-.43),guideQ=new T.Quaternion(),upperBack=new T.Quaternion();
  const torsoPivot=new T.Vector3(0,1.082,-.014),neckAnchor=new T.Vector3(0,1.463,-.024);
  const torsoOffset=new T.Vector3(),neckWorld=new T.Vector3(),headOffset=new T.Vector3();
  let precedingYaw=0,turnFollow=0;
  function pose({phase=0,effort=0,sideMove=0,forwardMove=1,speed=2.15,mounted=false,gazeYaw=0,gazePitch=0}={}){
    const energy=mounted?0:clamp(effort,0,1), yawPhase=phase*Math.PI*2;
    const bob=-.013+(Math.sin(yawPhase*2)*.011+.013)*energy;
    const stand=mounted?0:(1-energy),support=mounted?-.009:-.010*stand;
    const yaw=root.rotation.y, turn=Math.atan2(Math.sin(yaw-precedingYaw),Math.cos(yaw-precedingYaw));precedingYaw=yaw;
    turnFollow=mounted?0:lerp(turnFollow,clamp(turn*9,-1,1),.32);
    const contra=Math.sin(yawPhase)*.058*energy;
    const lean=mounted?.019:stand*.017-Math.sin(yawPhase)*.022*energy;
    upper.rotation.y=mounted?-.029:contra+turnFollow*.085;
    upper.rotation.z=lean;
    upper.rotation.x=mounted?.038:.020*energy*forwardMove;
    // Rotate the jacket around the chest rather than the foot plane.
    // Lock the anatomical neck to the same collar reference, while allowing
    // the head to glance. Without this, a slight lean moved the shoulders
    // by 5 cm at the neck and visibly made the head float above the collar.
    torsoOffset.copy(torsoPivot).applyQuaternion(upper.quaternion).negate().add(torsoPivot);
    upper.position.set(support,bob,mounted?.012:0).add(torsoOffset);
    head.rotation.x=mounted?-.026:-.012*stand+clamp(gazePitch,-.30,.28);head.rotation.z=-.58*lean;
    head.rotation.y=(mounted?.035:0)-.24*contra+.145*turnFollow+(mounted?0:clamp(gazeYaw,-.70,.70));
    neckWorld.copy(neckAnchor).applyQuaternion(upper.quaternion).add(upper.position);
    headOffset.copy(neckAnchor).multiply(head.scale).applyQuaternion(head.quaternion);
    head.position.copy(neckWorld).sub(headOffset);head.position.y-=.0065;
    const {meters,plant}=travelerStride(speed),travel=meters*plant;
    // Through the planted phase the foot moves backward in model space by
    // exactly the ground distance advanced. The easing applies in the air.
    for(let i=0;i<legs.length;i++){
      const {side,fabric,calf,foot}=legs[i],t=((phase+i*.5)%1+1)%1;
      const walk=t<plant?t/plant:(t-plant)/(1-plant);
      const stride=t<plant?.5-walk:sCurve(walk)-.5;
      const lift=t<plant?0:Math.sin(Math.PI*walk)**1.55*.089;
      hip.set(support+side*.079,.888+bob-.028*energy+side*.005*stand-(mounted?.008:0),side*.007*stand+(mounted?.012:0));
      const floor=lift*energy;
      const px=side*.094+(side<0?-.012:-.006)*stand+sideMove*travel*stride*energy;
      const pz=side*.027+(side<0?-.031:.022)*stand+forwardMove*travel*stride*energy;
      foot.position.set(px,floor,pz);
      foot.rotation.y=side*.064+side*.070*stand+sideMove*.125*energy+turnFollow*.063*stand;
      foot.rotation.x=t<plant?0:Math.sin(Math.PI*walk*2)*.081*energy;
      ankle.set(px,.071+floor,pz-.012);
      delta.subVectors(ankle,hip);
      const d=clamp(delta.length(),Math.abs(L1-L2)+.005,L1+L2-.002);
      delta.normalize();
      bend.copy(FORWARD);bend.x=side*.12;bend.addScaledVector(delta,-bend.dot(delta)).normalize();
      const along=(L1*L1+d*d-L2*L2)/(2*d);
      knee.copy(hip).addScaledVector(delta,along).addScaledVector(bend,Math.sqrt(Math.max(0,L1*L1-along*along)));
      fabric.deform(hip,knee,ankle);
      direction.subVectors(ankle,knee).normalize();calf.position.copy(knee);
      calf.quaternion.setFromUnitVectors(down,direction);
    }
    for(const {side,pivot,elbow,fabric,hand} of arms){
      const swing=Math.cos(yawPhase)*side;
      pivot.rotation.set(swing*.308*energy*forwardMove+(side>0?.014:.041)*stand+.020,0,side*(.060+.019*energy));
      elbow.rotation.x=-.100-(.217+swing*.067)*energy-(side<0?.041:.016)*stand;
      elbow.rotation.y=side*.049;
      const guide=mounted&&side>0;
      hand.geometry=guide?guidingHandGeometry:handGeometry;
      hand.rotation.set(guide?-.047:0,guide?.13*side:0,side*.047);
      if(guide){
        const upperLen=.274,lowerLen=.270;
        reach.set(CIVIC_GRIP.x,CIVIC_GRIP.y,CIVIC_GRIP.z).sub(upper.position)
          .applyQuaternion(upperBack.copy(upper.quaternion).invert());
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
    hairPose.rotation.y=-.029*turnFollow+.088*contra;
    hairPose.rotation.z=mounted?-.008:.012*turnFollow;
  }
  pose();
  return {root,pose};
}
