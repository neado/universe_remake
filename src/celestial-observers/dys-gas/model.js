export const ID='dys-gas', SYSTEM='dyson-horizon', ROUTE='deep-approach:dys-gas';
export const TAG='虚构 · 在同一片星环上寻找明暗翻转的辐条';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'赫利俄斯带环巨星',subtitle:TAG,dur:42,fovRange:[25,58],isBodyShowcase:true});
export function exact(s,w){
 return s===SYSTEM && w?.id===ID && !w.parentId && w.planetType==='gas' && w.ring===true &&
    Array.isArray(w.ringTilt) && w.radius===33 && !(w.procedural||w.isStarAnchor||w.isDysonAnchor||w.isStation||w.isComet)
    && (w.route==null||w.route===ROUTE);
}
export const SOURCES=Object.freeze([
 ['卡西尼 · 暗辐条 PIA11144','https://science.nasa.gov/resource/tis-the-season-for-spokes/'],
 ['卡西尼 · 亮辐条 PIA10567','https://science.nasa.gov/resource/bright-spokes/'],
 ['哈勃 · 不规则辐条','https://science.nasa.gov/asset/hubble/spokes-spotted-in-saturns-rings/'],
]);
export const BOUNDARY='虚构行星。卡西尼号在土星 B 环拍到暗、亮两种辐条；哈勃还拍到团块状的斑。细尘偏向前方散射，逆光时散射进镜头的光增多。这里固定尘斑和机位，移动模型光源。角度取辐条中心，亮度差异已放大，不是土星测光，也不推断起尘机制。';
export const VIEWS=Object.freeze({wide:[.15,'全环'],arm:[.33,'迎向环带'],trace:[.50,'辐条特写'],threads:[.63,'细丝'],deck:[.79,'云顶'],edge:[.92,'掠过环缘']});
export const MODES=Object.freeze({near:[20,'顺光'],side:[90,'侧光'],far:[151,'逆光']});
export const INNER=1.22, OUTER=2.49, POLAR=.915, MARK=1.76;
const rad=Math.PI/180, elev=18*rad, az=-77*rad, inc=7*rad;
export const clamp=x=>Math.max(0,Math.min(1,x));
const soften=t=>t*t*(3-2*t);
function smooth(a,b,x){return soften(clamp((x-a)/(b-a)));}
// Solid angle at the tracked patch: the light and observer have different
// elevations, so an azimuth separation alone would not give the phase.
export function light(mode){
 const phase=MODES[mode][0]*rad;
 const delta=Math.acos((Math.cos(phase)-Math.sin(elev)*Math.sin(inc))/(Math.cos(elev)*Math.cos(inc)));
 const bearing=az+delta;
 return [Math.cos(bearing)*Math.cos(inc),Math.sin(bearing)*Math.cos(inc),Math.sin(inc)];
}
export function reading(mode,dust,view){
 if(view!=='trace')return '选「辐条特写」锁定右侧主环。对照顺光与逆光，再只去掉细尘。';
 const label='相位角 '+MODES[mode][0]+'° · ';
 if(!dust)return label+'已移除尘斑。细密的环纹和窄缝仍在，光源与机位没有变。';
 return label+({near:'暗斑横穿环纹。光主要向远离镜头的方向散射。',side:'横向条带变淡，沿环纹找那条弯曲的窄缝。',far:'同一簇尘粒朝镜头散射更多光，暗斑变成了亮斑。'})[mode];
}
// Illustrative equatorial optical depth. Fine structure is band-limited
// at distance by the GPU through mipmapped radial samples.
export function density(r){
 const g=(a,b,w=.004)=>smooth(a-w,a+w,r)*(1-smooth(b-w,b+w,r));
 const shake=1+.16*Math.sin(142*r+2*Math.cos(27*r))+.12*Math.cos(289*r+.7*Math.sin(78*r))+
  .09*Math.sin(487*r)+.075*Math.sin(1136*r+.5*Math.sin(311*r))+.045*Math.cos(1866*r);
 const rings=(.105+.047*Math.sin(109*r))*g(1.254,1.485,.029)+(.92+.16*Math.sin(57*r)+.18*Math.cos(22*r))*g(1.515,1.94)+
   (.41+.14*Math.sin(46*r))*g(2.022,2.333,.011)+.135*g(1.973,1.981,.003)+.043*g(2.388,2.477,.027)+.085*g(2.412,2.43);
 return shake*rings*(1-g(1.624,1.644))*(1-.78*g(1.831,1.838,.002))*(1-g(2.191,2.224))*(1-g(2.303,2.31,.002));
}
// The vessel follows the translated body. Its authored ring inclination
// is preserved for the native sky-pass route as well as the survey.
const keys=[
 // u, focus radius x, y, z, azimuth, elevation, stand-off/R, FOV, bank
 [0,0,0,-.49,-97,25,7.94,42,-.075],
 [.15,0,0,-.38,-63,27,4.99,45,-.311],
 [.33,1.34,0,-.04,-68,25,2.69,39,-.328],
 [.50,MARK,0,0,-77,18,1.04,31,-.36],
 [.63,1.802,0,0,-52,29,.63,31,-.8],
 [.79,.15,-.42,.21,-51,18,1.525,34,.14],
 [.92,0,0,-.03,-26,5.5,4.1,39,.22],
 [1,0,0,-.39,12,35,6,46,.41],
];
export function pose(T,center,spec,u,aspect=1.5){
 u=clamp(Number(u)||0);
 const k=Math.max(1,keys.findIndex(x=>x[0]>=u)),a=keys[k-1],b=keys[k],f=smooth(a[0],b[0],u);
 let [x,y,z,h,v,d,fov,bank]=a.slice(1).map((x,i)=>x+(b[i+1]-x)*f);
 h*=rad;v*=rad;
 const narrow=clamp((1.32-aspect)/.86);
 d*=1+narrow*(.43+.96*smooth(2.9,4.9,d));fov+=narrow*7;
 const q=new T.Quaternion().setFromEuler(new T.Euler(...spec.ringTilt));
 const north=new T.Vector3(0,0,1).applyQuaternion(q);
 const lookWorld=new T.Vector3(x,y,z).applyQuaternion(q).multiplyScalar(spec.radius).add(center);
 const dir=new T.Vector3(Math.cos(h)*Math.cos(v),Math.sin(h)*Math.cos(v),Math.sin(v)).applyQuaternion(q);
 const camWorld=lookWorld.clone().addScaledVector(dir,d*spec.radius);
 const fwdWorld=dir.negate();
 const camUpWorld=north.clone().addScaledVector(fwdWorld,-north.dot(fwdWorld)).normalize().applyAxisAngle(fwdWorld,bank);
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,6.8).addScaledVector(camUpWorld,-1.37);
 return {camWorld,lookWorld,fwdWorld,camUpWorld,shipWorld,bank:bank*.25,fov,thrustBoost:.13,heliosSpokes:true};
}
