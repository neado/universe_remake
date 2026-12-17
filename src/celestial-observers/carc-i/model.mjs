// Keel I is a catalog fiction. Units are dimensionless unless otherwise stated.
export const observerId = 'carc-i';
export const routes = Object.freeze(['atlas-orbit:carc-i']);
export const identity = Object.freeze({systemId:'carina',bodyId:'carina-c',moonId:observerId,
  name:'Keel I',key:'moon:carina:carc-i'});
export const radians = Math.PI / 180;
export const clamp = (x,low,high) => Math.min(high, Math.max(low,x));
export const wrap = x => ((x+180)%360+360)%360-180;

// Vertical gnomon on a level tangent plane, distant point source, no refraction.
// If light does not reach the plane there is no finite reference shadow.
export function shadowRatio(degrees) {
  if (!Number.isFinite(degrees) || degrees <= 0 || degrees > 90) return null;
  return degrees === 90 ? 0 : 1 / Math.tan(degrees*radians);
}

// lon, lat: central meridian / sub-camera latitude. Altitude is at disk center,
// not at the center of a cropped image. Roll of the model sun is screen-relative.
export const views=Object.freeze([
  ['orbit','伴星同框','ORBIT','调低恒星，观察晨昏线如何划过环形山。',-18,14,0.91,30,145,0,0,0],
  ['rim','掠过月缘','LIMB','浅蓝边光掠过起伏的月缘。拖动视野寻找小坑。',46,-12,1.52,8,52,0,-.44,0],
  ['summit','中央峰','PEAK','先点亮中央峰，再照进坑底。试试把仰角从 5° 调到 45°。',-6,10,3.15,7,164,0,0,0],
  ['rays','溅射纹','RAYS','高角度光照压缩阴影，使亮色溅射纹更醒目。',122,18,1.91,72,55,0,0,0],
  ['contours','南部高程','RELIEF','伪彩按相对高低分层。冷色低，暖色高，不代表温度。',-87,-28,1.20,36,126,0,0,1],
  ['chain','串坑带','CHAIN','沿撞击坑链观察相邻坑缘遮住坑底的方式。',35,-32,3.7,15,40,0,0,0],
  ['polar','极区阴影','UMBRA','橙色标出仍有直射光的坡面。反转照明方向再比较。',-138,64,1.68,4,220,.39,.09,2],
  ['sliver','夜侧回望','NIGHT','盘心已入夜，月缘仍被照亮。红色补光来自设定中的母星。',168,-14,1.04,-28,22,-.18,.02,0],
].map(([id,name,tag,note,lon,lat,zoom,alt,az,dx,dy,mode])=>
  Object.freeze({id,name,tag,note,lon,lat,zoom,alt,az,dx,dy,mode})));

export function angles(state) {
  const a=state.alt*radians,b=state.az*radians;
  return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)];
}
export function basis(lon,lat) {
  const l=lon*radians,b=lat*radians;
  const c=Math.cos(l),s=Math.sin(l),x=Math.cos(b),y=Math.sin(b);
  return [c,0,-s, -s*y,x,-c*y, s*x,y,c*x];
}
