export const ID='bin-moon', PARENT='bin-lava', SYSTEM='cygnus-binary', ROUTE='deep-approach:bin-moon';
export function exact(system,s){
 return system===SYSTEM && s?.id===ID && s.parentId===PARENT && s.planetType==='moon' &&
   s.radius===3 && s.color===0x94a3b8 && !s.isStarAnchor && !s.procedural && !s.isStation && !s.isComet;
}
export const META=Object.freeze({
 id:'body:bin-moon',bodyId:ID,name:'焦岩潮汐卫星',subtitle:'缺口那头 · 一道没入暗原的旧坑缘',dur:38,fovRange:[30,64],isBodyShowcase:true,
});
export const SOURCES=Object.freeze([
 ['LROC · 雨海岩岛','https://www.lroc.im-ldi.com/images/671'],
 ['LROC · 残存的坑缘','https://www.lroc.im-ldi.com/images/560'],
 ['NASA · 月面撞击坑','https://science.nasa.gov/moon/lunar-craters/'],
]);
export const BOUNDARY='虚构双星与卫星，非天鹅座 X-1 实测。参照月面 M193132768L 的熔岩缺口和 M186105790L 的残壁；模拟同一处低日照，用一束斜光代替双星照明。移除填层只作地形对照，不是历史复原。暗色不证明岩性，分区来自模型而非光谱反演。';
export const MODES=Object.freeze({
 mare:['凝固暗原','暗色平原从缺口延伸到坑底，留下几座岩岛。换到「移除填层」，看看它们原来长在哪。',2],
 source:['物质分区','蓝灰为假设的熔岩填层，赭色为更早的岩体。取消投影，用同一张地形区分暗色与阴影。',1],
 bare:['移除填层','旧坑底和被埋的小坑重现。左侧低口仍在，右侧的高壁没有移动。',0],
});
export const VIEWS=Object.freeze({
 parent:[.11,'母星'],wide:[.29,'全貌'],basin:[.50,'俯看旧坑'],islands:[.65,'岩岛'],gate:[.79,'穿过缺口'],dusk:[.91,'暮线'],
});
// Equivalent survey lamp: camera and relief share a local frame as the
// moon moves so a difference in shadow between paired views is meaningful.
export const LAMP=[-.872,.287,.397];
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
 [.50,.035,-.04,1.18,-.025,-.018,.978,34,0],
 [.65,.10,-1.24,.93,-.082,.016,.981,30,0],
 [.79,-.94,-.32,.73,-.195,-.075,.955,31,0],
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
 d*=1+compact*(blend>0?.42:1.29);fov+=compact*(blend>0?22:8);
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
 return {camWorld,lookWorld,camUpWorld:up,shipWorld,fwdWorld:view,bank:0,fov,thrustBoost:.08,mareBreach:true};
}

