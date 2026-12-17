export const ID='bin-toxic', SYSTEM='cygnus-binary', ROUTE='deep-approach:'+ID;
export const META=Object.freeze({
  id:'body:'+ID,bodyId:ID,name:'硫云温室巨星 · 夜面的暗锋',
  subtitle:'虚构行星 · 从云下透出的热辐射',dur:34,isBodyShowcase:true,
});
export const TAG='虚构云锋 · 夜面红外窗口';
export function exact(system,w){
  return system===SYSTEM && w?.id===ID && w.planetType==='toxic' && (w.route==null||w.route===ROUTE)
    && !w.procedural&&!w.parentId&&!w.ring&&!w.isAsteroidBelt&&!w.isStarAnchor&&!w.isStation;
}
export const SOURCES=Object.freeze([
  ['ESA · 金星云下的热辐射','https://www.esa.int/ESA_Multimedia/Images/2006/10/Radiation_from_below_the_Venusian_cloud_deck'],
  ['晓号 IR2 · 金星低云间断面','https://doi.org/10.1029/2020GL087221'],
]);
export const BOUNDARY='欧洲金星快车号和日本晓号都曾透过红外窗口观察金星夜面。这里借用厚云削弱下方热辐射的原理，给虚构行星加上一道弯曲的低云锋。日面保留示意光照；夜面以暖色表示透射较强，不是温度地图。云锋形状、额外消光及配色均为模型设定，不能鉴定成分。';
export const VIEWS=Object.freeze({
  gold:[.15,'日面'],stream:[.32,'云顶'],arc:[.50,'晨昏线'],
  night:[.68,'夜面'],edge:[.82,'锋区'],pole:[.94,'高纬'],
});
// Only the extra optical depth attributed to the front changes between
// the three thermal views. No heating or temperature inversion is implied.
export const MODES=Object.freeze({
  eye:['可见光',0,0],
  full:['夜面 2.26 μm',1,1.6],
  half:['云锋减半',1,.8],
  clear:['撤去云锋',1,0],
});
export function transmission(tau,mu=1){
  return Math.exp(-Math.max(0,tau)/Math.max(.32,Math.min(1,mu)));
}
export function reading(key){
  if(key==='eye')return '云顶反射星光。切到夜面红外，寻找藏在下层的弧形暗锋。';
  const extra=MODES[key][2];
  if(!extra)return '只撤去云锋的附加消光。底下的碎云仍在，日面不变。';
  return '夜面伪彩 · 暗处透光少。附加光深 '+extra.toFixed(1)+' 时，正视透射剩 '+Math.round(100*transmission(extra))+'%。';
}
export function axes(T,sun){
  const z=sun.clone().normalize();
  if(!z.lengthSq())z.set(0,0,1);
  const north=Math.abs(z.y)>.97?new T.Vector3(0,0,1):new T.Vector3(0,1,0);
  const east=north.clone().cross(z).normalize();
  return {z,north:north.crossVectors(z,east),east};
}
// Range in radii, azimuth/elevation about the effective stellar direction,
// fov, bank, northward frame shift. Camera and deck track the same live body.
const path=[
  [0,6.25,-.89,-.16,39,.23,.08],
  [.15,3.76,.38,.11,42,.12,.09],
  [.32,1.90,1.01,.35,39,-.23,.02],
  [.50,3.33,1.69,.12,41,-.24,.04],
  [.68,3.76,2.18,-.04,42,-.13,.09],
  [.82,1.94,2.22,.02,38,.03,.00],
  [.94,2.98,2.67,.72,43,.35,.02],
  [1,5.48,3.08,.43,43,.22,.04],
];
export function pose(T,center,sun,r,u,aspect=1.5){
  const p=Math.min(1,Math.max(0,Number(u)||0));
  const idx=Math.max(1,path.findIndex(k=>k[0]>=p)),a=path[idx-1],b=path[idx];
  const t=(p-a[0])/(b[0]-a[0]);
  const [range,az,el,fov,roll,shift]=a.slice(1).map((x,i)=>x+(b[i+1]-x)*t*t*(3-2*t));
  const {z,north,east}=axes(T,sun);
  const aov=Math.atan(Math.max(.29,aspect)*Math.tan(fov*Math.PI/360));
  const fit=1.09/Math.sin(aov);
  const radius=r*(range+Math.max(0,fit-range)*Math.min(1,Math.max(0,(range-2)/.9)));
  const radial=z.multiplyScalar(Math.cos(az)*Math.cos(el)).addScaledVector(east,Math.sin(az)*Math.cos(el)).addScaledVector(north,Math.sin(el));
  const camWorld=center.clone().addScaledVector(radial,radius);
  const lookWorld=center.clone().addScaledVector(north,-shift*radius*Math.tan(fov*Math.PI/360));
  const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
  const camUpWorld=north.addScaledVector(fwdWorld,-north.dot(fwdWorld)).normalize().applyAxisAngle(fwdWorld,roll);
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,6.7).addScaledVector(camUpWorld,-1.74);
  return {camWorld,shipWorld,lookWorld,fwdWorld,camUpWorld,fov,bank:roll*.24,thrustBoost:.11,binaryFront:true};
}

