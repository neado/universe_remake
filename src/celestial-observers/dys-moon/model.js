export const ID='dys-moon', PARENT='dys-ice', SYSTEM='dyson-horizon', ROUTE='deep-approach:dys-moon';
export function exact(system,s){
 return system===SYSTEM && s?.id===ID && s.parentId===PARENT && s.planetType==='moon' &&
   s.radius===3.1 && s.color===0x9ca7b8 && !s.isStarAnchor && !s.procedural && !s.isStation && !s.isComet;
}
export const TAG='中央峰回弹 · 台阶状内壁';
export const META=Object.freeze({
 id:'body:'+ID,bodyId:ID,name:'霜岩采矿卫星',subtitle:TAG,dur:38,fovRange:[28,62],isBodyShowcase:true,
});
export const SOURCES=Object.freeze([
 ['NASA · 阿里斯塔克斯坑','https://science.nasa.gov/moon/lunar-craters/'],
 ['LRO · 第谷坑中央峰','https://science.nasa.gov/resource/tycho-craters-central-peak-on-the-moon/'],
]);
export const BOUNDARY='虚构冰岩卫星。NASA 月球勘测轨道器（LRO）拍到阿里斯塔克斯坑的台阶状内壁与第谷坑的中央峰。这里用斜光分别展示坑壁滑塌与深部岩体回弹的形貌。三种地形是拆分对照，并非撞击时序模拟；地形起伏夸张，浅色不能证明冰或矿物成分。';
export const MODES=Object.freeze({
 uplift:['中央峰与台地','坑底几座尖峰连成一脊，长影投向右侧。切到「只留台地」，观察坑壁哪些阴影没有动。',2],
 slump:['只留台地','中央峰和它的投影消失了。沿着坑壁向下看，滑落的岩块在几段不同的高度停住。',1],
 bowl:['初始坑形','去掉滑塌的台阶，陡壁向深处连续弯曲。切回「中央峰与台地」，比较同一面坡。',0],
});
export const VIEWS=Object.freeze({
 parent:[.11,'母星'],wide:[.29,'全貌'],basin:[.50,'俯看撞击坑'],summit:[.65,'中央峰'],wall:[.79,'坑壁台地'],dusk:[.91,'晨昏线'],
});
// Fixed incidence in the local survey frame, independent of the moving orbit.
export const LAMP=[-.836,.304,.456];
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
// Local angles, stand-off in radii, aim xyz, FOV, mother blend.
const track=[
 [0,-.89,.18,12,0,0,0,55,1],
 [.11,-.89,.18,5.6,0,0,0,52,1],
 [.29,-.54,.12,3.55,0,0,0,39,0],
 [.50,-.19,-.18,1.23,0,0,.970,34,0],
 [.65,-.83,-1.05,.62,.001,.003,.960,28,0],
 [.79,-1.01,-.51,.74,.154,.046,.961,32,0],
 [.91,.27,.23,3.41,0,0,0,40,0],
 [1,.60,.34,7.8,0,0,0,48,0],
];
function shot(u){
 const j=track.findIndex(k=>k[0]>=u);
 if(j<=0)return track[0].slice(1);
 const a=track[j-1],b=track[j],t=(u-a[0])/(b[0]-a[0]),w=t*t*(3-2*t);
 return a.slice(1).map((v,i)=>v+(b[i+1]-v)*w);
}
export function pose(T,center,toward,parent,r,raw,aspect=1.6){
 const {x,y,z}=axes(T,toward);
 const u=Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):0;
 let [az,el,d,lx,ly,lz,fov,blend]=shot(u);
 const compact=Math.min(.72,Math.max(0,1.1-aspect));
 d*=1+compact*(1.29-.87*blend);fov+=compact*(8+14*blend);
 const ray=x.clone().multiplyScalar(Math.cos(el)*Math.sin(az)).addScaledVector(y,Math.sin(el)).addScaledVector(z,Math.cos(el)*Math.cos(az));
 // Keep the moving planet beside the moon, not directly behind it.
 const context=blend>0 && parent?.lengthSq()>r*r;
 if(context){
  const away=parent.clone().normalize().negate();
  const side=new T.Vector3(0,1,0).cross(away).normalize();
  const target=away.addScaledVector(side,-.736).addScaledVector(y,.076).normalize();
  const swivel=new T.Quaternion().setFromUnitVectors(ray,target);
  ray.applyQuaternion(new T.Quaternion().slerp(swivel,blend));
 }
 const aim=center.clone().addScaledVector(x,r*lx).addScaledVector(y,r*ly).addScaledVector(z,r*lz);
 const camWorld=aim.clone().addScaledVector(ray,r*d);
 const view=ray.negate();
 if(context)view.lerp(center.clone().add(parent).sub(camWorld).normalize(),.5*blend).normalize();
 const upright=y.clone().lerp(new T.Vector3(0,1,0),blend).normalize();
 const up=upright.addScaledVector(view,-upright.dot(view)).normalize();
 const lookWorld=camWorld.clone().addScaledVector(view,r*d);
 const shipWorld=camWorld.clone().addScaledVector(view,Math.min(3.9,r*d*.12)).addScaledVector(up,-1.44);
 return {camWorld,lookWorld,camUpWorld:up,shipWorld,fwdWorld:view,bank:0,fov,thrustBoost:.08,frostRebound:true};
}

