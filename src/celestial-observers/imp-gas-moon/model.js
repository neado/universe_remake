export const ID='imp-gas-moon', PARENT='imp-gas', SYSTEM='imperial-core';
export const SIGNATURE='olympus-terraces';
export const TAG='虚构冰卫星 · 折湾阶地与古老坑原';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'奥林匹斯冰霜卫星 · 折湾阶地巡礼',
 subtitle:'折转的冰阶 · 旧坑原 · 同构图分离高低与反照率',dur:22,fovRange:[43,72],isBodyShowcase:true});
export const SOURCE=Object.freeze([
 ['NASA/JPL · Voyager 2 米兰达的折转沟槽（PIA00038）','https://science.nasa.gov/photojournal/miranda-chevron-grooves/'],
 ['NASA/JPL · 米兰达沟壁与阶地近照（PIA02218）','https://science.nasa.gov/photojournal/miranda-2/'],
]);
export const BOUNDARY='奥林匹斯冰霜卫星是虚构天然卫星。Voyager 2 实拍的是天卫五（米兰达）的折转沟槽和阶壁，本作只参考形态。颜色、尺度、高差与近飞轨道都是游戏模型，不是观测；不主张现役羽流、地下海洋、具体成分、绝对年代或唯一成因。';
export const FILTERS=Object.freeze({
 natural:['自然光','用原生星光观察同一月面：亮暗由形状和表面反照率共同决定。'],
 relief:['仅地形明暗','临时统一反照率，保留实际光照与三维阶壁。亮条并非一种新物质。'],
 albedo:['仅反照率','去掉阶壁的方向性明暗，显示模型反照率；不等于高程图或实测数据。'],
});
export const VIEWS=Object.freeze({
 wide:[.40,'冰月全景'],context:[.235,'母星环弧'],stairs:[.53,'近察折湾阶壁'],oblique:[.74,'斜越旧坑原'],limb:[.89,'侧看层阶'],
});
export function exact(system,spec){
 return system===SYSTEM&&spec?.id===ID&&spec.parentId===PARENT&&spec.planetType==='ice'&&spec.terrainSignature===SIGNATURE
   &&!spec.procedural&&!spec.isStar&&!spec.isStarAnchor&&!spec.isComet&&!spec.isStation;
}

export function olympusBasis(THREE,toStar){
 const z=toStar.clone().normalize();
 if(z.lengthSq()<1e-8)z.set(1,0,0);
 const x=new THREE.Vector3(0,1,0).cross(z).normalize();
 if(x.lengthSq()<1e-8)x.set(1,0,0);
 // Place the authored terrace region between broad daylight and the limb.
 z.addScaledVector(x,-.63).add(new THREE.Vector3(0,.13,0)).normalize();
 x.set(0,1,0).cross(z).normalize();
 if(x.lengthSq()<1e-8)x.set(1,0,0);
 const y=new THREE.Vector3().crossVectors(z,x).normalize();
 return {x,y,z};
}

const trackKeys=Object.freeze([
 [0,    -17.,  7.8,  27.,    .32, .27, 0., 49],
 [.235, -4.5,  3.5,  12.1,    1.2, .30, 0., 76],
 [.40,   1.15, 1.5,  12.45,   .0, -.16,.0, 58],
 [.53,  -.30,  1.8,  9.1,     .0,-.20,.7, 53],
 [.74,   5.3,  4.1,  9.4,     .55,.18,.30, 66],
 [.89,   9.5, -.35,  4.9,     1.1,.10,.50, 60],
 [1.,   13.5,  4.5, 10.8,     .50,.12,.2, 56],
]);
function interp(a,b,t){return a*(1-t)+b*t;}
export function track(u){
 const t=Math.max(0,Math.min(1,Number(u)||0));
 const i=trackKeys.findIndex(k=>k[0]>=t);
 if(i<=0)return trackKeys[0].slice(1);
 const a=trackKeys[i-1],b=trackKeys[i];
 const x=(t-a[0])/(b[0]-a[0]),m=x*x*(3-2*x);
 return a.slice(1).map((v,j)=>interp(v,b[j+1],m));
}
export function olympusPose(THREE,center,toStar,toParent,u,aspect=1.6){
 const basis=olympusBasis(THREE,toStar);
 let [x,y,z,lx,ly,lz,fov]=track(u);
 const wide=Math.max(0,1-Math.abs(u-.235)/.082);
 if(wide>0&&toParent?.lengthSq()>1e-7){
  // Keep the actual generated mother separate, without moving or scaling it.
  const away=toParent.clone().normalize().negate(), side=basis.y.clone().cross(away).normalize();
  const portrait=Math.max(0,Math.min(1,(1.35-aspect)/.85));
  const e=away.clone().multiplyScalar(9.7+1.3*portrait)
    .addScaledVector(side,8.45*(1-portrait*.75))
    .addScaledVector(basis.y,3.65+4.3*portrait);
  x=interp(x,e.dot(basis.x),wide);y=interp(y,e.dot(basis.y),wide);z=interp(z,e.dot(basis.z),wide);
  const toward=toParent.clone().normalize();
  const eyeDir=e.clone().normalize();
  toward.addScaledVector(eyeDir,-toward.dot(eyeDir));
  if(toward.lengthSq()>1e-8)toward.normalize().multiplyScalar(2.1+portrait*.34);
  lx=interp(lx,toward.dot(basis.x),wide);ly=interp(ly,toward.dot(basis.y),wide);lz=interp(lz,toward.dot(basis.z),wide);
 }
 if(aspect<1){
  const adj=(1-Math.max(.45,aspect));
  if(wide<.90){x*=1+adj*.30;y*=1+adj*.30;z*=1+adj*.30;}
  fov=Math.min(88,fov+adj*28);
 }
 const at=(a,b,c)=>center.clone().addScaledVector(basis.x,a).addScaledVector(basis.y,b).addScaledVector(basis.z,c);
 const range=Math.hypot(x,y,z);
 if(range<8.6){
  if(range<1e-7){x=0;y=1;z=9;}
  else {const q=8.6/range;x*=q;y*=q;z*=q;}
 }
 const camWorld=at(x,y,z),lookWorld=at(lx,ly,lz),camUpWorld=new THREE.Vector3(0,1,0);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 // The model's nominal radius is 4.2 units; this craft marker remains
 // outside the shell even where the camera reaches its closest key.
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,2.3).addScaledVector(camUpWorld,-1.65);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,fov,bank:0,thrustBoost:.18};
}
