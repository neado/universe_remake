export const ID='dys-icegiant',SYSTEM='dyson-horizon',ROUTE='deep-approach:'+ID;
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'蔚蓝外缘冰巨星',subtitle:'云和影子为什么会分开？',dur:36,isBodyShowcase:true});
export const TAG='虚构冰巨星 · 薄云投影';
export function exact(sys,w){
  return sys===SYSTEM && w?.id===ID && w.planetType==='iceGiant' && w.ring===true &&
    (w.route==null||w.route===ROUTE) && !w.parentId&&!w.procedural&&!w.isAsteroidBelt&&!w.isStation&&!w.isStarAnchor;
}
export const SOURCES=Object.freeze([
 ['旅行者 2 号 · 海王星云影 PIA00058','https://www.jpl.nasa.gov/images/pia00058-neptune-clouds-showing-vertical-relief/'],
 ['旅行者 2 号 · 海王星环 PIA01997','https://www.jpl.nasa.gov/images/pia01997-rings-of-neptune/'],
]);
export const BOUNDARY='旅行者 2 号在海王星晨昏线附近拍到细长亮云和背光一侧的云影。这里的冰巨星是虚构的。白色薄云悬在蓝色云海上方，以固定仰角的平行光投下蓝影。位移是从主云参考点正下方到影点的球面弧长，不是画面上的像素距离。为看清变化，层高、云宽与双环亮度都已夸大；不是高度、风速或成分实测。';
export const MODES=Object.freeze({low:['低云位',.008],high:['抬高薄云',.040]});
export const VIEWS=Object.freeze({rings:[.18,'双环'],globe:[.33,'云带'],cloud:[.52,'追踪云影'],grazing:[.69,'掠过薄云'],storm:[.82,'蓝涡'],dusk:[.95,'背光']});
// Reference column in local spherical coordinates. The experiment holds the light fixed
// while comparing layers; regular flight follows the live star instead.
export const LONGITUDE=.84,LATITUDE=.265,SOLAR_LAT=-Math.PI/6;
export const SUN=[Math.cos(SOLAR_LAT),Math.sin(SOLAR_LAT),0];
export const POINT=[Math.cos(LATITUDE)*Math.cos(LONGITUDE),Math.sin(LATITUDE),Math.cos(LATITUDE)*Math.sin(LONGITUDE)];
export const MU=POINT.reduce((a,x,i)=>a+x*SUN[i],0);
// From the elevated point (1+h)*n cast -s toward the first hit on |p|=1.
// Returned displacement is surface arc length/R. No projected hit at dusk.
export function groundArc(h,mu=MU){
  if(!Number.isFinite(h)||h<0||!Number.isFinite(mu)||mu<=0||mu>1)return null;
  const v=1+h,b=v*mu,disc=b*b+1-v*v;
  if(disc<0)return null;
  const t=b-Math.sqrt(disc);
  return Math.atan2(t*Math.sqrt(1-mu*mu),v-t*mu);
}
export function reading(mode,shadow){
  const h=MODES[mode][1];
  const change=shadow?'影点偏移 '+(100*groundArc(h)).toFixed(1)+'% R':'只关云影，白云的位置和亮度不变';
  return '模型层高 '+(100*h).toFixed(1)+'% R  ·  '+change+'  ·  R 为下层云海半径，层高已夸大。';
}
// Retain the original ring plane used by the manual polar sky passage.
export function basis(T,spec){
  const y=new T.Vector3(0,0,1).applyEuler(new T.Euler(...spec.ringTilt));
  const x=new T.Vector3(0,16,-260).sub(new T.Vector3(...spec.pos));
  x.addScaledVector(y,-y.dot(x)).normalize();
  return {x,y,z:x.clone().cross(y)};
}
// t, orbital range, longitude, latitude, target weight, aim lon/lat, FOV, roll.
// All distances are expressed relative to this object's real scene radius.
const track=[
 [0,7.8,-.10,.34,0,0,0,40,.19],
 [.18,4.45,.52,.45,0,0,0,41,.22],
 [.33,3.11,.76,.154,0,.75,.20,41,.13],
 [.52,1.82,.84,.265,1,.84,.255,34,.075],
 [.69,1.40,1.45,.38,1,.84,.27,43,-.29],
 [.82,1.94,.99,.15,1,.51,-.33,39,-.25],
 [.88,3.32,1.76,.14,0,0,0,39,-.14],
 [.95,4.89,2.19,-.36,0,0,0,39,-.21],
 [1,6.6,2.56,-.62,0,0,0,40,-.14],
];
export function pose(T,center,spec,u,aspect=1.5){
  const at=Math.max(0,Math.min(1,Number(u)||0));
  const i=Math.max(1,track.findIndex(k=>k[0]>=at)),a=track[i-1],b=track[i];
  const v=(at-a[0])/(b[0]-a[0]),f=v*v*(3-2*v);
  const [d,lon,lat,wt,lng,phi,fov,roll]=a.slice(1).map((x,j)=>x+f*(b[j+1]-x));
  const {x,y,z}=basis(T,spec),r=spec.radius;
  const point=(l,p,k)=>center.clone().addScaledVector(x,k*r*Math.cos(p)*Math.cos(l))
    .addScaledVector(y,k*r*Math.sin(p)).addScaledVector(z,k*r*Math.cos(p)*Math.sin(l));
  const narrow=Math.max(1,1.37/Math.max(.38,aspect));
  const range=d+(d-1)*(narrow-1)*(1.13-.71*wt);
  const camWorld=point(lon,lat,range),lookWorld=point(lng,phi,wt);
  const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
  const camUpWorld=y.addScaledVector(fwdWorld,-y.dot(fwdWorld)).normalize().applyAxisAngle(fwdWorld,roll);
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,4.1).addScaledVector(camUpWorld,-1.3);
  return {camWorld,lookWorld,shipWorld,fwdWorld,camUpWorld,fov,bank:roll*.27,thrustBoost:.13,cloudRelief:true};
}
