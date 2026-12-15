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
  coat:'#e5ddc4', gusset:'#8ba0a9', inner:'#516873', trouser:'#8396a7',
  piping:'#b3a173', shoe:'#4f6474', sole:'#647a83',
  skin:'#c59178', face:'#ffffff', eye:'#ffffff', iris:'#607257',
  pupil:'#252c28', brow:'#70563f', hair:'#ffffff', lash:'#514338',
};
const skinBase=new T.Color('#cd9b83'),lipColor=new T.Color('#aa615f'),shadowColor=new T.Color('#a46b5a');
const eyeWhite=new T.Color('#dad3c0'),irisWarm=new T.Color('#677359'),irisDark=new T.Color('#283427');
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
      point[0]*=1-tidy*back*.41;
      point[2]=-.010+(point[2]+.010)*(1-tidy*back*.47);
      // A slight relaxed lift at the mouth corners, with a closed lip line.
      if(point[2]>.075){
        const atCorner=Math.exp(-(((Math.abs(point[0])-.022)/.010)**2)-(((point[1]-1.564)/.011)**2));
        point[1]+=.0017*atCorner;
      }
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
  root.name='CityTraveler';body.name='FittedCivilianUniform';head.name='UncoveredHumanHead';root.userData.travelerConcept='adult-blonde-civic';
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
    [.915,.162,.116,-.004],[.922,.161,.114,-.004],[.948,.159,.112,-.005],
    [.995,.137,.106,-.009],[1.062,.125,.104,-.008],[1.143,.141,.111,-.009],
    [1.222,.157,.113,-.006],[1.296,.172,.111,-.007],[1.356,.176,.099,-.007],
    [1.397,.167,.085,-.009],[1.430,.110,.066,-.014],[1.447,.067,.057,-.012],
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
  // Reconstructed anatomical features from the CC0 base mesh. The face,
  // ears and neck are continuous geometry, with pigment at actual features.
  add(decodeSection('head',([x,y,z])=>{
    const t=(p,w)=>Math.exp(-((p/w)**2));const front=clamp((z-.048)*21,0,1);
    const lips=front*t(x,.024)*t(y-1.567,.0064)*.58;
    const cheeks=front*t(Math.abs(x)-.054,.019)*t(y-1.606,.022)*.18;
    const lid=front*t(Math.abs(x)-.030,.018)*t(y-1.638,.007)*.15;
    const chin=front*t(y-1.545,.015)*.11;
    return skinBase.clone().lerp(lipColor,lips+cheeks).lerp(shadowColor,lid+chin);
  }),'face','AnatomicalFaceAndNeck',head);
  add(decodeSection('eyes',([x,y,z])=>{
    const radial=Math.hypot(Math.abs(x)-.03125,y-1.627);
    const iris=z>.066&&radial<.0065;
    return iris?(radial<.0031?irisDark:irisWarm):eyeWhite;
  }),'eye','AnatomicalEyeGlobes',head);
  // Explicit small irises sit inside the shaped eyelid opening; the lenses
  // are low contrast and small enough not to read as glass toy eyes.
  for(const side of [-1,1]){
    blob(head,'NaturalIris','iris',side*.03125,1.627,.0705,.0048,.0048,.0016,12);
    blob(head,'Pupil','pupil',side*.03125,1.627,.0719,.0023,.0023,.00072,10);
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(side*.016,1.648,.0785),
      new T.Vector3(side*.029,1.652,.0775),
      new T.Vector3(side*.042,1.649,.072),
      new T.Vector3(side*.054,1.643,.0645),
    ]);
    add(new T.TubeGeometry(curve,10,.00116,5,false),'brow','NaturalBrow',head);
  }
  for(const side of [-1,1]){
    const lash=new T.CatmullRomCurve3([
      new T.Vector3(side*.018,1.629,.073),new T.Vector3(side*.030,1.634,.072),
      new T.Vector3(side*.041,1.631,.0694),new T.Vector3(side*.049,1.628,.0635),
    ]);
    add(new T.TubeGeometry(lash,10,.00083,5,false),'lash','SoftLashLine',head);
  }
  const baseHairLight=new T.Color('#d4b579'),baseHairDark=new T.Color('#8a6d4d');
  add(decodeSection('hair',([x,y,z])=>{
    const density=.5+.5*Math.sin(x*162+z*48+y*92);
    return baseHairDark.clone().lerp(baseHairLight,clamp((1.765-y)*13,0,.72)+density*.085);
  }),'hair','BlondePartScalp',head);
  const hairPose=new T.Group();hairPose.name='SculptedBlondeLayers';head.add(hairPose);
  function makeBlondeLayers(){
    const vertices=[],colors=[],indices=[];
    const lights=[new T.Color('#e7ca8a'),new T.Color('#cfa16a'),new T.Color('#f1d89c'),new T.Color('#c2a26c')];
    const roots=new T.Color('#896e51');
    const fanCount=19;
    // Soft side-parted lob. Longest at the nape, with gently curled tapered
    // ends, leaving eyes clear from either side and the collar unobstructed.
    for(let i=0;i<fanCount;i++){
      const u=i/(fanCount-1),phi=.86+4.56*u;
      const rear=Math.max(0,-Math.cos(phi));
      const left=Math.sin(phi);
      const height=1.530-.073*rear+.018*Math.cos(i*1.6);
      const startPhi=phi+(.66-.35*rear)*(1-.5*u);
      const path=[
        [Math.sin(startPhi)*.045,1.741- .016*(1-rear),-.014+Math.cos(startPhi)*.039],
        [Math.sin(phi+.19)*.082,1.700+rear*.011,-.009+Math.cos(phi+.19)*.086],
        [left*.096,1.617+ .027*(1-rear),-.017+Math.cos(phi)*.108],
        [left*(.102+.006*Math.sin(i*1.3)),height+.042,-.015+Math.cos(phi)*.108],
        [left*(.077+.015*Math.cos(i*.9)),height,-.010+Math.cos(phi+.025)*(.102+.020*rear)],
      ];
      lock(path,.018+.007*rear,.006+.003*(1-rear),i);
    }
    // Four intentional front folds originate at the side part and fan
    // across the near temple, curving away before the eye and cheek.
    for(let i=0;i<5;i++){
      let dt=i*.006;
      lock([[.026,1.750-dt,.029+dt],[.006,1.736-dt*.75,.061+dt*.27],
        [-.046,1.706-dt*.45,.071-dt*.08],[-.086,1.654-dt*.34,.039-dt*.22],
        [-.091,1.554+dt*.8,.016-dt]],.013+.0009*i,.0042,i+21);
    }
    // A smaller opposite sweep keeps a clear asymmetrical part.
    for(let i=0;i<4;i++)lock([
      [.030,1.748-i*.005,.027+i*.008],[.048+i*.007,1.728-i*.006,.057],
      [.073+i*.004,1.675-i*.006,.054-i*.003],[.089+i*.003,1.600,.031-i*.003],
      [.078+i*.004,1.568+i*.006,.016-i*.005],
    ],.011+.001*i,.0042,27+i);
    function lock(points,width,depth,index){
      const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      const m=16,n=8,base=vertices.length/3;
      const frame=new T.Vector3(),lateral=new T.Vector3(),normal=new T.Vector3();
      const dye=lights[index%lights.length];
      for(let j=0;j<=m;j++){
        const f=j/m,center=curve.getPoint(f),tangent=curve.getTangent(f);
        frame.set(center.x*.95,.13,center.z+.016).normalize();
        lateral.crossVectors(frame,tangent).normalize();normal.crossVectors(tangent,lateral).normalize();
        const swelling=Math.max(.030,Math.sin(Math.PI*f)**.54)*(1-.34*f);
        for(let k=0;k<n;k++){
          const a=2*Math.PI*k/n;
          vertices.push(...center.clone().addScaledVector(lateral,Math.cos(a)*width*swelling)
            .addScaledVector(normal,Math.sin(a)*depth*swelling));
          const groove=.80+.20*Math.sin(a*2+index*.51);
          const bleach=clamp(.25+f*.72+groove*.10,0,.98);
          colors.push(...roots.clone().lerp(dye,bleach).toArray());
          if(j<m){
            const p=base+j*n+k,q=base+j*n+(k+1)%n;
            indices.push(p,q,p+n,q,q+n,p+n);
          }
        }
      }
    }
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geom.setIndex(indices);geom.computeVertexNormals();
    return geom;
  }
  add(makeBlondeLayers(),'hair','LayeredBlondeLob',hairPose);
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
    pivot.position.set(side*.166,1.365,-.002);elbow.position.y=-.278;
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
    head.rotation.y=upper.rotation.y*-.24;hairPose.rotation.y=upper.rotation.y*.22;
  }
  pose();
  return {root,pose};
}
