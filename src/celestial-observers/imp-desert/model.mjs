export const ID='imp-desert';
export const SYSTEM='imperial-core';
export const SOURCES=Object.freeze([
 ['NASA / HiRISE · Apollonaris Patera 风蚀脊','https://science.nasa.gov/photojournal/yardang-sculpted-deposits-from-apollonaris-patera/'],
 ['NASA / MGS · Aeolis 风蚀和堆积地形','https://science.nasa.gov/photojournal/yardangs-in-aeolis/'],
]);
export const BOUNDARY='赤沙边防行星是虚构自然行星。HiRISE 和 MGS 实际拍到的是火星 Apollonaris Patera、Aeolis 的风蚀脊与沉积沙纹。这里是从深空巡礼观察的放大模型，非实测、非着陆，也不是天气或侵蚀速率模拟。';
export const GUIDE_KIND='虚构 · 风蚀沙岩行星';
export const GUIDE_PHENOMENON='深空飞越 · 天然雅丹地貌';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'赤沙边防行星',subtitle:'飞越雅丹群 · 追踪迎风端与细尾',dur:20,fovRange:[38,52],isBodyShowcase:true});
export const VIEWS=Object.freeze({wide:[.226,'全盘'],close:[.462,'同位辨风'],rims:[.648,'掠脊侧视'],outcrop:[.84,'北缘台地']});
export const REGIMES=Object.freeze({
  native:['原始长期风向','看迎风较钝、拖尾较窄的硬岩脊。它是风蚀留下的物质，不是堆积的沙丘。'],
  shifted:['长期风向偏转 48°','同一批抗蚀岩芯与同一机位：只换长期主风向，窄尾和沟槽改向；不是现场风速数据。'],
  soft:['抗蚀差缩小','固定原风向，减小岩芯与基底的抗蚀差：可保留下来的脊高度降低。不是预报。'],
});
export function exact(system,spec){
  return system===SYSTEM&&spec?.id===ID&&spec.planetType==='desert'&&!spec.parentId&&!spec.procedural&&!spec.isComet;
}
export function regime(k){
  return Object.hasOwn(REGIMES,k)?{texture:k==='shifted'?1:0,relief:k==='soft'?.20:1}:null;
}
export function bodyFrame(T,toStar){
  const sun=toStar.clone().normalize(),worldUp=new T.Vector3(0,1,0);
  if(sun.lengthSq()<1e-8)sun.set(1,0,0);
  const east=worldUp.clone().cross(sun);
  if(east.lengthSq()<1e-8)east.set(0,0,1);
  east.normalize();
  const z=sun.clone().multiplyScalar(.71).addScaledVector(east,.70).addScaledVector(worldUp,.08).normalize();
  const x=worldUp.clone().cross(z).normalize(),y=z.clone().cross(x).normalize();
  return {x,y,z};
}
// Eye, aim, FOV in local world units. No segment intersects the body.
const TRACK=Object.freeze([
 [0,-33,13,106,       0,0,0,     44],
 [.226,-15,1.9,45,    -.2,0,0,   42],
 [.462,-2.5,1.4,25.0, -.3,.3,5,  41],
 [.648,-17,4,20.9,   -2,.6,8,    43],
 [.84,7,19,24.5,     -2,6,4,     41],
 [1,-8,22,62,        -2,0,0,     49],
]);
export function sampleTrack(raw){
 const u=Math.max(0,Math.min(1,Number.isFinite(raw)?raw:0));
 const j=TRACK.findIndex(k=>k[0]>=u);
 if(j===0)return TRACK[0].slice(1);
 const a=TRACK[j-1],b=TRACK[j],t=(u-a[0])/(b[0]-a[0]),f=t*t*(3-2*t);
 return a.slice(1).map((v,i)=>v+f*(b[i+1]-v));
}
export function pose(T,anchor,toStar,u,aspect=1.6){
 const {x,y,z}=bodyFrame(T,toStar);
 const [ex,ey,wz,tx,ty,tz,pf]=sampleTrack(u);
 const narrow=Math.max(.39,Math.min(1,aspect));
 const ez=wz*(1+(1-narrow)*.45);
 const eye=anchor.clone().addScaledVector(x,ex).addScaledVector(y,ey).addScaledVector(z,ez);
 const target=anchor.clone().addScaledVector(x,tx).addScaledVector(y,ty).addScaledVector(z,tz);
 const forward=target.clone().sub(eye).normalize();
 const ship=eye.clone().addScaledVector(forward,4.0).addScaledVector(y,-2.3);
 return {camWorld:eye,lookWorld:target,camUpWorld:y,shipWorld:ship,fwdWorld:forward,bank:0,fov:pf+(1-narrow)*18,thrustBoost:.20};
}
