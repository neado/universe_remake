import * as T from 'three';
import { anatomicalSections } from './traveler-anatomy.mjs';

// Local, textureless civilian transit clothing; no combat/EVA rig dependency.
export const TRAVELER_HEIGHT=1.765;
const FORWARD=new T.Vector3(0,0,1), DOWN=new T.Vector3(0,-1,0);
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
  coat:'#ded6c0', gusset:'#81969b', inner:'#425760', trouser:'#788e96',
  piping:'#b09b6d', shoe:'#45565b', sole:'#60737b',
  skin:'#bb886d', face:'#ffffff', eye:'#ffffff', iris:'#65534a',
  pupil:'#24201f', brow:'#3c302d', hair:'#ffffff', hairSweep:'#3a2e2c',
};
const skinBase=new T.Color('#bb886d'),lipColor=new T.Color('#985759'),shadowColor=new T.Color('#976550');
const eyeWhite=new T.Color('#c8c3b6'),irisWarm=new T.Color('#66514a'),irisDark=new T.Color('#292a27');
const hairBase=new T.Color('#2a2426'),hairLight=new T.Color('#52413c');
function decodeSection(name,pigment){
  const data=anatomicalSections[name];
  const p=atob(data.positions),f=atob(data.indices),xyz=[],index=[],colors=[];
  for(let i=0;i<p.length;i+=6){
    const point=[];
    for(let k=0;k<6;k+=2){
      const value=p.charCodeAt(i+k)+256*p.charCodeAt(i+k+1);
      point.push((value>=32768?value-65536:value)/8192);
    }
    if(name==='head'&&point[1]<1.531){
      // Extend the posterior neck boundary beneath the fitted collar.
      // Keep the authored anterior jaw and chin geometry completely intact.
      const posterior=clamp((.061-point[2])/.029,0,1);
      point[1]-=(1-clamp((point[1]-1.508)/.023,0,1))*.028*posterior;
    }
    xyz.push(...point);
    if(pigment)colors.push(...pigment(point).toArray());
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
function limb(len,rows,n=10){return rings(rows.map(([t,w,d,z=0])=>[-t*len,w,d,z]),n);}
function soleGeo(isSole=false){
  return rings(isSole?[
    [0,sharp,sharp,.044],[.004,.056,.123,.046],[.020,.057,.121,.047],[.025,sharp,sharp,.045],
  ]:[
    [.020,sharp,sharp,.047],[.024,.054,.119,.046],[.052,.054,.115,.045],
    [.074,.049,.090,.032],[.108,.039,.050,-.003],[.122,.035,.038,-.008],[.123,sharp,sharp,-.007],
  ],12);
}
export function createCityTraveler(){
  const root=new T.Group(),body=new T.Group(),head=new T.Group(),upper=new T.Group();
  root.name='CityTraveler';body.name='FittedCivilianUniform';head.name='UncoveredHumanHead';
  root.add(body);body.add(upper,head);
  const mats=Object.fromEntries(Object.entries(swatch).map(([k,v])=>[k,new T.MeshStandardMaterial({
    color:v,roughness:k==='eye'?.48:k==='piping'?.67:.78,vertexColors:['face','eye','hair'].includes(k),
  })]));
  function add(g,style,name,parent=body){
    const m=new T.Mesh(g,mats[style]);m.name=name;parent.add(m);return m;
  }
  const blob=(parent,name,style,x,y,z,sx,sy,sz,n=10)=> {
    const m=add(new T.SphereGeometry(1,n,7),style,name,parent);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
  };
  add(rings([
    [.810,sharp,sharp],[.830,.118,.077,-.003],[.878,.153,.101,-.004],[.948,.154,.103,-.003],
    [1.004,.135,.089,0],[1.013,sharp,sharp,0],
  ]),'trouser','HighWaistTrousers');
  const mantle=[
    [.913,sharp,sharp],[.916,.151,.094,-.004],[.945,.153,.098,-.005],
    [.995,.145,.102,-.007],[1.062,.140,.103,-.006],[1.143,.152,.111,-.009],
    [1.222,.168,.116,-.006],[1.296,.182,.114,-.006],[1.356,.190,.103,-.007],
    [1.397,.179,.086,-.009],[1.430,.117,.066,-.014],[1.447,.067,.057,-.012],
    [1.456,sharp,sharp,-.012],
  ];
  add(rings(mantle,22),'coat','PearlTransitTextile',upper);
  const profile=y=>{
    const index=Math.max(1,mantle.findIndex(r=>r[0]>=y));
    const a=mantle[index-1],b=mantle[index],f=clamp((y-a[0])/(b[0]-a[0]),0,1);
    return [lerp(a[1],b[1],f),lerp(a[2],b[2],f),lerp(a[3]||0,b[3]||0,f)];
  };
  const surface=(y,phi,lift=.0018)=>{
    const [half,depth,z]=profile(y);
    return new T.Vector3(Math.sin(phi)*(half+lift),y,z+Math.cos(phi)*(depth+lift));
  };
  function strip(rows,style,name,n=5){
    const pos=[],ix=[];
    for(let i=0;i<rows.length;i++){
      const [y,a,b]=rows[i];
      for(let j=0;j<=n;j++){
        pos.push(...surface(y,lerp(a,b,j/n)));
        if(i&&j){const p=i*(n+1)+j,t=p-(n+1);ix.push(t-1,t,p-1,t,p,p-1);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setIndex(ix);g.computeVertexNormals();
    add(g,style,name,upper);
  }
  // Pearl-white continuous cloth panels meet blue-gray gussets only along
  // the folded sides. Narrow warm piping follows a functional wrap closure.
  for(const side of [-1,1]){
    strip([[.927,1.11,2.17],[.979,1.14,2.20],[1.060,1.24,2.15],[1.145,1.33,2.04],
      [1.232,1.39,1.94],[1.307,1.47,1.84],[1.357,1.57,1.73]]
      .map(([y,a,b])=>side>0?[y,a,b]:[y,-b,-a]),'gusset','CurvedBreathableGusset');
  }
  const wrap=[
    [1.439,-.41,-.33],[1.397,-.16,-.096],[1.356,.105,.162],[1.306,.316,.369],
    [1.257,.420,.463],[1.200,.47,.501],[1.146,.482,.50],[1.105,.486,.493],
  ].reverse();
  strip(wrap,'piping','TaperedMetallicThreadClosure',1);
  strip([[1.247,-.80,-.55],[1.260,-.81,-.52],[1.277,-.79,-.51],
    [1.293,-.76,-.55]],'inner','SlimIdentityWeave',3);
  add(rings([
    [1.440,sharp,sharp],[1.444,.068,.058,-.008],[1.470,.059,.052,-.007],
    [1.493,.054,.047,-.009],[1.495,.053,.045,-.009],
  ],16),'inner','LowFoldedStandCollar',upper);
  // The shallow skin collar insert closes only the cropped throat surface;
  // it sits behind the real chin and does not alter cheek/jaw geometry.
  add(rings([[1.470,.041,.037,-.011],[1.490,.045,.046,-.004],
    [1.507,.043,.052,.003],[1.528,.039,.052,.003],
    [1.542,.035,.048,.003],[1.546,sharp,sharp,.003]],16),'skin','TailoredThroatInsert',head);
  // Reconstructed anatomical features from the CC0 base mesh. The face,
  // ears and neck are continuous geometry, with pigment at actual features.
  add(decodeSection('head',([x,y,z])=>{
    const t=(p,w)=>Math.exp(-((p/w)**2));const front=clamp((z-.048)*21,0,1);
    const lips=front*t(x,.028)*t(y-1.563,.0066)*.51;
    const cheeks=front*t(Math.abs(x)-.063,.019)*t(y-1.599,.022)*.20;
    const lid=front*t(Math.abs(x)-.033,.018)*t(y-1.630,.007)*.14;
    const chin=front*t(y-1.545,.015)*.11;
    return skinBase.clone().lerp(lipColor,lips+cheeks).lerp(shadowColor,lid+chin);
  }),'face','AnatomicalFaceAndNeck',head);
  add(decodeSection('eyes',([x,y,z])=>{
    const radial=Math.hypot(Math.abs(x)-.0323,y-1.621);
    const iris=z>.072&&radial<.0065;
    return iris?(radial<.0031?irisDark:irisWarm):eyeWhite;
  }),'eye','AnatomicalEyeGlobes',head);
  // Explicit small irises sit inside the shaped eyelid opening; the lenses
  // are low contrast and small enough not to read as glass toy eyes.
  for(const side of [-1,1]){
    blob(head,'NaturalIris','iris',side*.0323,1.621,.0762,.0048,.0048,.0016,12);
    blob(head,'Pupil','pupil',side*.0323,1.621,.0776,.0023,.0023,.00072,10);
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(side*.018,1.641,.085),
      new T.Vector3(side*.030,1.6428,.0831),
      new T.Vector3(side*.042,1.640,.0778),
      new T.Vector3(side*.054,1.635,.069),
    ]);
    add(new T.TubeGeometry(curve,10,.00142,5,false),'brow','NaturalBrow',head);
  }
  const scalp=add(decodeSection('hair',([x,y,z])=>{
    const braid=.5+.5*Math.sin(x*142+z*42+y*48);
    const crown=clamp((y-1.68)*8,0,1);
    return hairBase.clone().lerp(hairLight,crown*.67+braid*.24);
  }),'hair','FittedBrushedHair',head);
  // Eight shallow brushed sections follow the cropped scalp surface; caps
  // grow out from the rooted hairline without a separated helmet-shaped rim.
  function sculptSweep(){
    const pos=[],indices=[],origin=new T.Vector3(0,1.645,-.014),dir=new T.Vector3(),from=new T.Vector3();
    const probe=new T.Raycaster(); scalp.updateMatrixWorld(true);
    for(let lane=0;lane<8;lane++){
      let previous=null;
      for(let k=0;k<=18;k++){
        const t=k/18,phi=.45+lane*.087-(1.65+lane*.037)*t;
        const theta=1.09+lane*.05-.54*Math.sin(t*Math.PI*.97);
        const row=[];
        for(let j=0;j<3;j++){
          const h=theta+(j-1)*(.027+.012*Math.sin(Math.PI*t));
          dir.set(Math.sin(phi)*Math.sin(h),Math.cos(h),Math.cos(phi)*Math.sin(h));
          from.copy(origin).addScaledVector(dir,.24);
          probe.set(from,dir.clone().negate());
          const hit=probe.intersectObject(scalp,false)[0];
          if(!hit)break;
          const volume=(j===1?.0026:.00035)*Math.sin(Math.PI*t)**.75;
          pos.push(...hit.point.addScaledVector(dir,volume+.0003));row.push(pos.length/3-1);
        }
        if(previous&&row.length===3){
          for(let j=0;j<2;j++)indices.push(previous[j],row[j],row[j+1],previous[j],row[j+1],previous[j+1]);
        }
        previous=row.length===3?row:null;
      }
    }
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geom.setIndex(indices);geom.computeVertexNormals();
    return geom;
  }
  mats.hairSweep.side=T.DoubleSide;
  add(sculptSweep(),'hairSweep','BrushedScalpCrests',head);
  const L1=.430,L2=.421;
  const legs=[-1,1].map(side=>{
    const thigh=add(limb(L1,[[0,.055,.046],[.10,.076,.062],[.37,.075,.064],[.77,.056,.049],[1,.046,.042]]),'trouser','TrouserThigh');
    const calf=add(limb(L2,[[0,.046,.042],[.28,.058,.049,-.005],[.53,.048,.042,-.004],[.89,.033,.030],[1,.032,.029]]),'trouser','TrouserCalf');
    const kneeCover=blob(body,'SoftKnee','trouser',0,0,0,.048,.043,.043,12);
    const foot=new T.Group();foot.name='LowTransitBoot';body.add(foot);
    add(soleGeo(false),'shoe','BootUpper',foot);add(soleGeo(true),'sole','ThinRubberSole',foot);
    return {side,thigh,calf,kneeCover,foot};
  });
  const handGeometry=decodeSection('hand');
  const arms=[-1,1].map(side=>{
    const pivot=new T.Group(),elbow=new T.Group();upper.add(pivot);pivot.add(elbow);
    pivot.position.set(side*.174,1.367,-.002);elbow.position.y=-.278;
    add(limb(.291,[[0,sharp,sharp],[.06,.054,.049],[.20,.057,.052],[.49,.043,.041],[.94,.035,.034],[1,.034,.033]]),'coat','SetInSleeve',pivot);
    add(limb(.253,[[0,.034,.033],[.20,.039,.034],[.47,.036,.031],[.83,.027,.025],[.98,.025,.023],[1,sharp,sharp]]),'coat','TaperedForearm',elbow);
    add(limb(.249,[[.82,.029,.027],[.93,.028,.025],[.99,.025,.023]]),'inner','RecessedSleeveCuff',elbow);
    const hand=add(handGeometry,'skin','AnatomicalRelaxedHand',elbow);
    hand.position.set(0,-.237,.005);hand.scale.set(side,.86,.86);hand.rotation.z=side*.047;
    return {side,pivot,elbow};
  });
  const hip=new T.Vector3(),ankle=new T.Vector3(),delta=new T.Vector3(),bend=new T.Vector3(),knee=new T.Vector3(),v=new T.Vector3();
  const orient=(mesh,a,b)=>{mesh.position.copy(a);v.subVectors(b,a).normalize();mesh.quaternion.setFromUnitVectors(DOWN,v);};
  function pose({phase=0,effort=0,sideMove=0,forwardMove=1,speed=2.15}={}){
    const energy=clamp(effort,0,1), yawPhase=phase*Math.PI*2, bob=-.013+(Math.sin(yawPhase*2)*.015+.013)*energy;
    upper.position.y=bob;head.position.y=bob;upper.rotation.y=Math.sin(yawPhase)*.066*energy;
    upper.rotation.x=.025*energy*forwardMove;
    const {meters,plant}=travelerStride(speed),travel=meters*plant;
    // Through the planted phase the foot moves backward in model space by
    // exactly the ground distance advanced. The easing applies in the air.
    for(let i=0;i<legs.length;i++){
      const {side,thigh,calf,kneeCover,foot}=legs[i],t=((phase+i*.5)%1+1)%1;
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
      orient(thigh,hip,knee);orient(calf,knee,ankle);kneeCover.position.copy(knee);
    }
    for(const {side,pivot,elbow} of arms){
      const swing=Math.cos(yawPhase)*side;
      pivot.rotation.set(swing*.395*energy*forwardMove+.02,0,side*(.067+.029*energy));
      elbow.rotation.x=-.123-(.22+swing*.075)*energy;
      elbow.rotation.y=side*.065;
    }
    head.rotation.y=upper.rotation.y*-.24;
  }
  pose();
  return {root,pose};
}
