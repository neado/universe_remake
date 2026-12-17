export const ID='dys-ice', SYSTEM='dyson-horizon', ROUTE='deep-approach:dys-ice';
export function exact(system,s){
 return system===SYSTEM && s?.id===ID && !s.parentId && s.planetType==='ice' && s.planetVariant===1 &&
   s.radius===14.5 && s.color===0x7cb6e8 && !s.isStarAnchor && !s.procedural && !s.isStation && !s.isComet;
}
export const TAG='暗洼剖面 · 被掩盖的旧冰脊';
export const META=Object.freeze({
 id:'body:'+ID,bodyId:ID,name:'寒冰前哨结晶星',subtitle:TAG,dur:42,fovRange:[28,54],isBodyShowcase:true,
});
export const SOURCES=Object.freeze([
 ['Galileo · 木卫二上的暗洼','https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/a-dark-spot-on-europa/'],
 ['Galileo · 高分辨冰脊平原','https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/high-resolution-image-of-europas-ridged-plains/'],
]);
export const BOUNDARY='寒冰前哨结晶星是虚构天体。伽利略号拍到木卫二的暗色低洼和交叉冰脊；这些形貌只作类比。这里用一个可拆分的覆层解释虚构冰脊为何中断，不是木卫二暗洼的成因还原。厚度和光照为模型设定；暗色并不能证明液态水，也不能判断成分。';
export const MODES=Object.freeze({
 covered:['完整暗层','暗色覆盖填平洼地，旧冰脊在暗洼边缘中断。看坡折上还露着哪些脊尖。',2],
 thin:['减薄暗层','同一机位、同一束光。暗层降低后，被埋的旧脊开始出露。',1],
 bare:['移除暗层','暗色覆层退出；同一条双脊穿过洼地，露出连续的明暗坡。此对照不是地质时间回放。',0],
});
export const VIEWS=Object.freeze({
 snow:[.13,'向光半球'],wide:[.29,'全貌'],basin:[.50,'俯看暗洼'],ridge:[.65,'追踪双脊'],grazing:[.79,'贴近洼地'],dusk:[.91,'晨昏线'],
});
export const LAMP=[-.822,.369,.434];
export function axes(T,toward){
 const sun=toward.clone().normalize();
 if(!sun.lengthSq())sun.set(0,0,1);
 const tangent=(Math.abs(sun.y)<.98?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).cross(sun).normalize();
 const [a,b,c]=new T.Vector3(...LAMP).normalize().toArray(),h=Math.hypot(a,b);
 const z=tangent.clone().multiplyScalar(h).addScaledVector(sun,c);
 const s=sun.addScaledVector(z,-c).normalize(),t=z.clone().cross(s);
 return {x:s.clone().multiplyScalar(a/h).addScaledVector(t,-b/h),
  y:s.clone().multiplyScalar(b/h).addScaledVector(t,a/h),z};
}
// Frames interpolate continuously. View keys lock the orbit tangent relative
// to this planet's sunlit face, so cover comparisons use the same orientation.
const track=[
 [0,-.75,.27,10.4,0,0,0,51],
 [.13,-.94,.35,4.42,0,0,0,48],
 [.29,-.49,.14,3.63,0,0,0,39],
 [.50,-.201,.214,1.39,-.029,.004,.979,31],
 [.65,-.89,.32,.86,-.069,.068,.982,31],
 [.79,-1.34,-.42,.68,-.022,-.049,.986,30],
 [.91,.21,.13,3.64,0,0,0,40],
 [1,.62,.34,7.8,0,0,0,48],
];
function shot(u){
 const j=track.findIndex(k=>k[0]>=u);
 if(j<=0)return track[0].slice(1);
 const a=track[j-1],b=track[j],t=(u-a[0])/(b[0]-a[0]),w=t*t*(3-2*t);
 return a.slice(1).map((v,i)=>v+(b[i+1]-v)*w);
}
export function pose(T,center,toward,r,raw,aspect=1.6){
 const {x,y,z}=axes(T,toward);
 const u=Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):0;
 let [az,el,d,lx,ly,lz,fov]=shot(u);
 const compact=Math.min(.65,Math.max(0,1.13-aspect));
 d*=1+compact*1.18;fov+=compact*8;
 const ray=x.clone().multiplyScalar(Math.cos(el)*Math.sin(az)).addScaledVector(y,Math.sin(el)).addScaledVector(z,Math.cos(el)*Math.cos(az));
 const aim=center.clone().addScaledVector(x,r*lx).addScaledVector(y,r*ly).addScaledVector(z,r*lz);
 const camWorld=aim.clone().addScaledVector(ray,r*d),view=ray.negate();
 const up=y.clone().addScaledVector(view,-y.dot(view)).normalize();
 const lookWorld=camWorld.clone().addScaledVector(view,d*r);
 const shipWorld=camWorld.clone().addScaledVector(view,Math.min(6,d*r*.20)).addScaledVector(up,-2.34);
 return {camWorld,lookWorld,camUpWorld:up,shipWorld,fwdWorld:view,bank:0,fov,thrustBoost:.10,darkDeposit:true};
}
