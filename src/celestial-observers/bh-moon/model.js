export const ID='bh-moon', SYSTEM='gargantua-bh', PARENT='bh-lava', ROUTE='deep-approach:bh-moon';
export const META=Object.freeze({id:'body:bh-moon',bodyId:ID,name:'潮汐灰岩卫星',subtitle:'错开的老坑与完整的新坑 · 同光照回演',dur:31,fovRange:[32,60],isBodyShowcase:true});
export const SOURCES=Object.freeze([
 ['LROC · 月面双坑 M177562995R','https://lroc.im-ldi.com/images/612'],
 ['NASA · 月面撞击坑','https://science.nasa.gov/moon/lunar-craters/'],
 ['NASA / LRO · 断裂与撞击坑','https://science.nasa.gov/photojournal/slipher-crater-fractured-moon-in-3-d/'],
]);
export const BOUNDARY='本卫星与地形均为虚构。“灰岩”不代表石灰岩，“潮汐”不证明成因。LROC 月面影像 M177562995R 只提供形貌类比：老坑被断错，新坑覆盖错痕。过程回演是模型假设，仅表达先后，不能测出年龄、成分或真实位移量。';
export const VIEWS=Object.freeze({
 parent:[.13,'母星同框'],wide:[.39,'向光半球'],trace:[.57,'双坑俯视'],rim:[.73,'掠过坑沿'],depart:[.92,'斜望远坡'],
});
export const MODES=Object.freeze({
 original:['① 老坑成形','沿左侧坑沿追一圈。此时坑壁仍相接，右侧还没有小坑。',0],
 fault:['② 横向错移','上半部向右移。对照左侧老坑错开的两段，再向右找贯穿坡面的错痕。',1],
 today:['③ 新坑覆盖','右侧小坑覆盖错痕，坑沿仍相接。锁定「双坑俯视」后切换三步，比较同一机位和光照。',2],
});
export function exact(system,spec){
 return system===SYSTEM && spec?.id===ID && spec.parentId===PARENT && spec.planetType==='moon' &&
  spec.radius===3.1 && spec.color===0x8e95a3 && !spec.procedural && !spec.isStation && !spec.isComet && !spec.isStarAnchor;
}
// Local chart: old basin on the left; illumination arrives across it from the upper left.
export const TURN=1.02;
export function axes(THREE,toward){
 const sun=toward.clone().normalize();if(!sun.lengthSq())sun.set(0,0,1);
 const up=Math.abs(sun.y)>.95?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
 const lateral=up.cross(sun).normalize();
 const z=sun.clone().multiplyScalar(Math.cos(TURN)).addScaledVector(lateral,Math.sin(TURN));
 const x=lateral.clone().multiplyScalar(Math.cos(TURN)).addScaledVector(sun,-Math.sin(TURN));
 const y=z.clone().cross(x).normalize();
 const tilt=.31;
 return {x:x.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(y,Math.sin(tilt)),
    y:y.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(x,-Math.sin(tilt)),z};
}
const KEYS=[
 [0,  -1.3,.13,15,0,0,54,1],
 [.13,-1.3,.13,6.45,0,0,56,1],
 [.23,-1.1,.18,8.02,0,0,47,.16],
 [.39,-.28,.11,3.3,0,0,43,0],
 [.57,0,0,2.12,-.015,.005,33,0],
 [.73,-.40,-.61,2.29,-.15,.035,36,0],
 [.92,-1.52,.27,3.95,0,0,39,0],
 [1,-1.79,.49,7.40,0,0,48,0],
];
export function track(raw){
 const u=Math.max(0,Math.min(1,Number.isFinite(raw)?raw:0));
 const j=KEYS.findIndex(e=>e[0]>=u);if(j<1)return KEYS[0].slice(1);
 const a=KEYS[j-1],b=KEYS[j],t=(u-a[0])/(b[0]-a[0]),w=t*t*(3-2*t);
 return a.slice(1).map((v,i)=>v+(b[i+1]-v)*w);
}
export function pose(THREE,center,toward,mother,r,u,aspect=1.6){
 const {x,y,z}=axes(THREE,toward);
 let [az,el,d,lx,ly,fov,w]=track(u);
 if(aspect<1.1){const p=Math.min(.76,1.10-aspect);d*=1+1.47*p;fov+=12*p;}
 const start=x.clone().multiplyScalar(Math.cos(el)*Math.sin(az)).addScaledVector(y,Math.sin(el)).addScaledVector(z,Math.cos(el)*Math.cos(az));
 if(mother?.lengthSq()>r*r && w>0){
  const p=mother.clone().normalize(),lateral=y.clone().cross(p).normalize();
  start.lerp(p.negate().addScaledVector(lateral,.52).addScaledVector(y,.14).normalize(),w).normalize();
 }
 const camWorld=center.clone().addScaledVector(start,r*d);
 const point=center.clone().addScaledVector(x,r*lx).addScaledVector(y,r*ly);
 const view=point.sub(camWorld).normalize();
 if(mother?.lengthSq()>r*r && w>0){
  const toParent=center.clone().add(mother).sub(camWorld).normalize();
  view.lerp(toParent,.44*w).normalize();
 }
 const lookWorld=camWorld.clone().addScaledVector(view,r*d);
 const shipWorld=camWorld.clone().addScaledVector(view,Math.min(4.1,r*d*.24)).addScaledVector(y,-2.0);
 return {camWorld,lookWorld,camUpWorld:y,shipWorld,fwdWorld:view,bank:0,fov,thrustBoost:.19,tidalOffset:true};
}
