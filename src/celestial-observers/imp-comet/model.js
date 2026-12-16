export const ID='imp-comet',SYSTEM='imperial-core';
export const SOURCES=Object.freeze([
 ['NASA / ESA · SOHO 的 NEOWISE 双尾','https://science.nasa.gov/svs/nasa-missions-spot-comet-neowise/'],
 ['NASA · NEOWISE 地面照片和双尾方向','https://science.nasa.gov/image-article/apod-2020-july-22-the-structured-tails-of-comet-neowise/'],
 ['ESA · Rosetta / NAVCAM 近拍 67P','https://www.esa.int/ESA_Multimedia/Images/2016/07/Comet_on_6_August_2016_NavCam'],
 ['ESA · Rosetta 观测 67P 的喷流','https://www.esa.int/ESA_Multimedia/Images/2016/09/Guide_to_comet_activity'],
]);
export const META=Object.freeze({id:'body:imp-comet',bodyId:ID,name:'帝国巡礼长尾彗星',subtitle:'追踪双尾 · 再贴近彗核',dur:19,fovRange:[39,52],isBodyShowcase:true});
export const BOUNDARY='虚构周期彗星。SOHO 与地面照片观测的是 NEOWISE 双尾；Rosetta 近拍的是 67P 彗核与喷流。这里用压缩距离、示意颜色和轨迹，不是对该天体的测量，也不是在模拟磁场或尘粒运动。';
export const LAYERS=Object.freeze({
 both:['双尾','暖白尘尾更宽、向轨道后方弯；青蓝离子尾更窄，近乎沿背星方向。'],
 dust:['尘埃','只显示反射星光的尘埃尾：尘粒受辐射压力影响，并保留原有的绕星运动。'],
 ion:['离子','只显示离子尾：带电物质被恒星风携带。模型主轴背星，局部真实扰动未复现。'],
 nucleus:['彗核','只显示凹颈、岩冰表面和彗核近处喷流。形状和喷口是游戏示意，并非 67P 形状图。'],
});
export const VIEWS=Object.freeze({wide:[.235,'双尾全景'],arc:[.49,'斜看尾迹'],near:[.72,'彗核掠影'],reverse:[.89,'喷流侧翼']});
export function exact(system,spec){return system===SYSTEM&&spec?.id===ID&&spec.isComet===true&&!spec.parentId&&!spec.procedural;}
export function tailCenter(kind,t){
 const u=Math.max(0,Math.min(1,Number.isFinite(t)?t:0));
 return kind==='ion'?[193*u,0,0]:[146*u,-66*Math.pow(u,1.56),1.4*Math.sin(Math.PI*u)];
}
export function frame(THREE,toStar){
 const x=toStar.clone().negate().normalize();
 if(x.lengthSq()===0)x.set(1,0,0);
 // The catalog advances from +X toward +Z as orbital anomaly increases.
 // x × world-up approximates that prograde tangent in the horizontal
 // plane; negative transverse dust coordinate trails that direction.
 const y=x.clone().cross(new THREE.Vector3(0,1,0)).normalize();
 if(y.lengthSq()<1e-8)y.set(1,0,0);
 const z=new THREE.Vector3().crossVectors(x,y).normalize();
 return {x,y,z};
}
// point eye x,y,z / aim x,y,z / vertical field of view, world distances
const KEYS=Object.freeze([
 [0,       63,22,-355,  45,-10,0, 46],
 [.235,    61,9,-137,  67,-13,0, 48],
 [.49,     44,-83,-78, 47,-14,0, 52],
 [.72,     -5,-3,-15.4, .75,0,.15, 39],
 [.89,     -2,-13,-15,  2,-.1,0, 47],
 [1,      -16,-34,-51,  12,-2,0, 48],
]);
export function track(uRaw){
 const u=Math.max(0,Math.min(1,Number.isFinite(uRaw)?uRaw:0));
 const index=KEYS.findIndex(k=>k[0]>=u);
 if(index<=0)return KEYS[0].slice(1);
 const a=KEYS[index-1],b=KEYS[index];
 const raw=(u-a[0])/(b[0]-a[0]), p=raw*raw*(3-2*raw);
 return a.slice(1).map((v,j)=>v+(b[j+1]-v)*p);
}
export function pose(THREE,anchor,toStar,u,aspect=1.6){
 const {x,y,z}=frame(THREE,toStar);
 const at=(a,b,c)=>anchor.clone().addScaledVector(x,a).addScaledVector(y,b).addScaledVector(z,c);
 let [ex,ey,ez,lx,ly,lz,fov]=track(u);
 const narrow=Math.max(.32,Math.min(1,aspect));
 if(narrow<1){
  if(lx>20){ez*=1+(1-narrow)*.46;ex=ex*.72+lx*.28;fov+=21*(1-narrow);}
  else {ez*=1+(1-narrow)*.82;fov+=7*(1-narrow);}
 }
 const camWorld=at(ex,ey,ez),lookWorld=at(lx,ly,lz);
 const camUpWorld=y.clone().multiplyScalar(-1);
 const forward=lookWorld.clone().sub(camWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(forward,4.8).addScaledVector(camUpWorld,-2.7);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld:forward,bank:0,fov,thrustBoost:.20};
}
