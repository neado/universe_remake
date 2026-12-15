import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Local, textureless civilian transit clothing; no combat/EVA rig dependency.
export const TRAVELER_HEIGHT=1.75;
const FORWARD=new T.Vector3(0,0,1), DOWN=new T.Vector3(0,-1,0);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const sCurve=t=>t*t*(3-2*t);
export function approachTravelerYaw(current,target,seconds){
  const dt=clamp(seconds,0,.05), difference=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  const step=clamp(difference*(1-Math.exp(-dt*15)),-dt*7,dt*7);
  return Math.atan2(Math.sin(current+step),Math.cos(current+step));
}
const swatch={
  coat:'#a19d90', side:'#47545a', under:'#34434b', trouser:'#434e51',
  seam:'#727873', shoe:'#2d383c', sole:'#5b6060',
  skin:'#ac765c', shadow:'#8a5542', hair:'#282222', hairSide:'#3c2b25',
  trim:'#778f87',
};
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
  const mats=Object.fromEntries(Object.entries(swatch).map(([k,v])=>[k,new T.MeshStandardMaterial({color:v,roughness:.78})]));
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
  add(rings([
    [.926,sharp,sharp],[.938,.151,.093,-.007],[.975,.153,.094,-.006],
    [1.065,.139,.093,-.007],[1.174,.151,.095,-.006],[1.281,.181,.109,-.002],
    [1.355,.188,.100,-.004],[1.402,.172,.074,-.004],[1.444,.100,.066,-.009],
    [1.454,.061,.055,-.013],[1.465,sharp,sharp,-.012],
  ],18),'coat','TailoredJacket',upper);
  add(rings([
    [1.428,sharp,sharp],[1.435,.067,.061,-.008],[1.461,.057,.054,-.010],
    [1.479,.052,.049,-.010],[1.485,sharp,sharp,-.010],
  ]),'under','SoftStandCollar',upper);
  const narrow=(rows,style,name)=>add(rings(rows,10),style,name,upper);
  narrow([[.938,.151,.095,-.006],[.953,.153,.096,-.006]],'side','JacketLowerBinding');
  // Subtle closure follows the fitted front rather than a blocky breastplate.
  add(new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-.015,.987,.092),new T.Vector3(-.012,1.181,.094),
    new T.Vector3(-.015,1.315,.107),new T.Vector3(-.016,1.442,.058),
  ]),10,.004,5,false),'seam','FlushFrontClosure',upper);
  const badge=add(new T.BoxGeometry(.041,.016,.004),'trim','SingleTransitTag',upper);
  badge.position.set(-.104,1.311,.085);badge.rotation.y=-.39;
  blob(head,'BareNeck','skin',0,1.494,-.012,.050,.075,.048);
  add(rings([
    [1.497,sharp,sharp,.026],[1.514,.044,.056,.020],[1.539,.067,.070,.011],
    [1.575,.075,.080,.003],[1.616,.079,.081,-.003],[1.651,.075,.080,-.006],
    [1.696,.057,.061,-.011],[1.721,.031,.037,-.015],[1.727,sharp,sharp,-.014],
  ],16),'skin','FaceAndJaw',head);
  for(const side of [-1,1]){
    blob(head,'Ear','skin',side*.077,1.589,-.006,.014,.027,.014,8);
    // Dark, narrow eyes inset into the head; no toy-like white spheres.
    blob(head,'Eye','hair',side*.030,1.615,.074,.014,.0048,.0028,8);
    blob(head,'Brow','hairSide',side*.032,1.629,.073,.014,.0030,.003,8);
  }
  blob(head,'Nose','skin',0,1.595,.078,.014,.025,.018,8);
  blob(head,'MouthShadow','shadow',0,1.553,.075,.016,.0029,.0038,8);
  // Hair cap follows a slanted front hairline and drops at the temples/nape.
  function hairCap(){
    const vertices=[],index=[],n=18,m=8;
    for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,u=j/m;
      const end=lerp(2.00,1.18,Math.pow(Math.max(0,Math.cos(a)),2))+.13*Math.sin(a);
      const t=Math.max(.002,u*end);
      vertices.push(Math.sin(a)*Math.sin(t)*.084-.004*(1-u),
        1.621+Math.cos(t)*.126,
        -.012+Math.cos(a)*Math.sin(t)*.091+.010*(1-u));
    }
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;index.push(a,c,b,b,c,d);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(index);g.computeVertexNormals();return g;
  }
  add(hairCap(),'hair','SidePartSilhouette',head);
  function batchHead(style,name,names){
    const parts=head.children.filter(m=>names.includes(m.name));
    const baked=parts.map(m=>{m.updateMatrix();const g=m.geometry.clone().applyMatrix4(m.matrix);g.deleteAttribute('uv');return g;});
    const merged=mergeGeometries(baked);
    if(merged){for(const m of parts){m.removeFromParent();m.geometry.dispose();}add(merged,style,name,head);}
    for(const g of baked)g.dispose();
  }
  batchHead('skin','ProfileDetail',['BareNeck','Ear','Nose']);
  batchHead('hairSide','BrowDetail',['Brow']);
  batchHead('hair','HairAndEyeDetail',['SidePartSilhouette','Eye']);
  const L1=.430,L2=.421;
  const legs=[-1,1].map(side=>{
    const thigh=add(limb(L1,[[0,.055,.046],[.10,.076,.062],[.37,.071,.062],[.77,.050,.046],[1,.041,.039]]),'trouser','TrouserThigh');
    const calf=add(limb(L2,[[0,.042,.039],[.28,.054,.047,-.005],[.53,.046,.041,-.004],[.89,.028,.027],[1,.027,.026]]),'trouser','TrouserCalf');
    const kneeCover=blob(body,'SoftKnee','trouser',0,0,0,.043,.044,.041,8);
    const foot=new T.Group();foot.name='LowTransitBoot';body.add(foot);
    add(soleGeo(false),'shoe','BootUpper',foot);add(soleGeo(true),'sole','ThinRubberSole',foot);
    return {side,thigh,calf,kneeCover,foot};
  });
  const arms=[-1,1].map(side=>{
    const pivot=new T.Group(),elbow=new T.Group();upper.add(pivot);pivot.add(elbow);
    pivot.position.set(side*.174,1.367,-.002);elbow.position.y=-.278;
    add(limb(.291,[[0,sharp,sharp],[.06,.054,.049],[.20,.057,.052],[.49,.043,.041],[.94,.035,.034],[1,.034,.033]]),'coat','SetInSleeve',pivot);
    add(limb(.253,[[0,.034,.033],[.20,.039,.034],[.47,.036,.031],[.83,.027,.025],[.98,.025,.023],[1,sharp,sharp]]),'coat','TaperedForearm',elbow);
    add(limb(.250,[[.80,.028,.027],[.92,.027,.025],[.98,.025,.023]]),'side','NarrowSleeveCuff',elbow);
    const hand=blob(elbow,'Hands','skin',0,-.273,.006,.023,.048,.019,9);
    hand.rotation.z=side*.16;
    blob(elbow,'Thumb','skin',-side*.015,-.267,.021,.010,.022,.012,8);
    return {side,pivot,elbow};
  });
  const hip=new T.Vector3(),ankle=new T.Vector3(),delta=new T.Vector3(),bend=new T.Vector3(),knee=new T.Vector3(),v=new T.Vector3();
  const orient=(mesh,a,b)=>{mesh.position.copy(a);v.subVectors(b,a).normalize();mesh.quaternion.setFromUnitVectors(DOWN,v);};
  function pose({phase=0,effort=0,sideMove=0,forwardMove=1}={}){
    const energy=clamp(effort,0,1), yawPhase=phase*Math.PI*2, bob=-.013+(Math.sin(yawPhase*2)*.015+.013)*energy;
    upper.position.y=bob;head.position.y=bob;upper.rotation.y=Math.sin(yawPhase)*.066*energy;
    upper.rotation.x=.025*energy*forwardMove;
    const travel=.46; // heel-to-plant range at full gait
    for(let i=0;i<legs.length;i++){
      const {side,thigh,calf,kneeCover,foot}=legs[i],t=((phase+i*.5)%1+1)%1;
      const walk=t<.61?t/.61:(t-.61)/.39;
      const stride=t<.61?.5-walk:sCurve(walk)-.5;
      const lift=t<.61?0:Math.sin(Math.PI*walk)**1.38*.119;
      hip.set(side*.082,.897+bob,0);
      const floor=lift*energy;
      const px=side*.094+sideMove*travel*stride*energy*.70;
      const pz=side*.027+forwardMove*travel*stride*energy;
      foot.position.set(px,floor,pz);
      foot.rotation.y=side*.064+sideMove*.13*energy;
      foot.rotation.x=t<.61?0:Math.sin(Math.PI*walk*2)*.10*energy;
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
      pivot.rotation.set(swing*.46*energy*forwardMove+.04,0,side*(.095+.035*energy));
      elbow.rotation.x=-.105-(.24+swing*.09)*energy;
      elbow.rotation.y=side*.065;
    }
    head.rotation.y=upper.rotation.y*-.24;
  }
  pose();
  return {root,pose};
}
