export const ID='dys-gas-moon', SYSTEM='dyson-horizon', PARENT='dys-gas';
export const META=Object.freeze({
 id:'body:'+ID,bodyId:ID,name:'赫利俄斯冰霜卫星 · 冰幕重影',
 subtitle:'同一条裂隙，换个方向数一数亮柱',dur:39,fovRange:[30,56],isBodyShowcase:true,
});
export const TAG='虚构卫星 · 冰幕折叠与独立喷流';
export function exact(sys,s){
 return sys===SYSTEM&&s?.id===ID&&s.parentId===PARENT&&s.planetType==='ice'
   &&s.radius===4.4&&s.color===0x93c5fd&&!s.procedural&&!s.isComet&&!s.isStation&&!s.isStarAnchor;
}
export const SOURCES=[
 ['卡西尼 · 虎纹与喷发区','https://science.nasa.gov/photojournal/tiger-stripes-on-enceladus-fracture-zones-and-plumes-sources/'],
 ['JPL · 冰幕与实拍对比','https://www.jpl.nasa.gov/images/pia19061-enceladus-curtains-comparing-data-and-simulation/'],
 ['JPL · 视角模拟','https://www.jpl.nasa.gov/images/pia19060-icy-curtain-eruptions-on-enceladus-create-an-illusion-of-discrete-jets-simulation/'],
];
export const BOUNDARY='赫利俄斯冰霜卫星是虚构天体。卡西尼土卫二影像和 JPL 模拟 PIA19061 提示，弯曲冰幕沿视线重叠，会看起来像分立的亮柱；部分喷流仍需独立源解释。这里用一条弯曲喷发带和一股独立喷流作示意，南极朝上。比例、光照与浓度为模型设定，不能据此认定有水、海洋或燃料。';
export const MODES=Object.freeze({
 all:['叠加','除了弯曲的喷发带，旁边还有一股独立喷流。切到「只留冰幕」，看哪道亮光消失。',2],
 veil:['只留冰幕','只剩一条连续冰幕。对比「沿缝」和「横看」，亮柱随视角分合，不能按亮柱数喷口。',1],
 off:['停喷对照','停喷只为显示地形。沿着最深的青灰色裂缝找冰幕的源头。',0]
});
export const VIEWS=Object.freeze({
 parent:[.097,'母星同框'],wide:[.28,'冰月全景'],fold:[.48,'沿缝'],cross:[.65,'横看'],
 trace:[.78,'裂缝俯视'],grazing:[.915,'低掠']
});
// Local +Y points to the southern polar field. A comparison frame, not a spin law.
export function axes(T,light){
 const sun=light.clone().normalize();
 if(!sun.lengthSq())sun.set(0,0,1);
 const ref=Math.abs(sun.y)>.97?new T.Vector3(0,0,1):new T.Vector3(0,-1,0);
 const q=ref.cross(sun).normalize(),v=sun.clone().cross(q);
 const s=.235,c=Math.sqrt(1-s*s),a=.735,b=Math.sqrt(1-a*a);
 const y=v.clone().multiplyScalar(c).addScaledVector(sun,s);
 const h=sun.clone().multiplyScalar(c).addScaledVector(v,-s);
 const x=h.clone().multiplyScalar(-a).addScaledVector(q,-b);
 return {x,y,z:x.clone().cross(y)};
}
// t, azimuth, elevation, camera-target distance (radii), aim, FOV, parent blend.
const keys=[
 [0,    -.66,.08,9.3,  0,.10,0,52,1],
 [.097, -.66,.08,5.25, 0,.09,0,54,1],
 [.195,-1.03,.10,5.78, 0,.05,0,48,0],
 [.28,  -.42,.02,3.97, 0,.103,0,39,0],
 [.37,  -.23,.01,2.17, -.028,.759,0,37,0],
 [.48,  .19,.01,1.64, -.015,1.126,0,32,0],
 [.65, -1.55,.16,1.67, -.017,1.104,0,32,0],
 [.78, -1.08,1.28,1.48,-.02,.975,0,34,0],
 [.915, -.54,.37,.95, .013,1.038,.002,35,0],
 [1,    -.17,.02,5.2,0,.08,0,39,0],
];
export function track(raw){
 const t=Number.isFinite(raw)?Math.min(1,Math.max(raw,0)):0;
 const j=keys.findIndex(k=>k[0]>=t);
 if(j<=0)return keys[0].slice(1);
 const a=keys[j-1],b=keys[j],u=(t-a[0])/(b[0]-a[0]),f=u*u*(3-2*u);
 return a.slice(1).map((n,i)=>n+(b[i+1]-n)*f);
}
export function pose(T,center,light,mother,r,u,aspect=1.6){
 const {x,y,z}=axes(T,light);
 let [az,el,d,lx,ly,lz,fov,w]=track(u);
 const portrait=Math.max(0,Math.min(.78,1.22-aspect));
 d*=1+portrait*1.25; fov+=portrait*11;
 const aim=center.clone().addScaledVector(x,r*lx).addScaledVector(y,r*ly).addScaledVector(z,r*lz);
 const delta=z.clone().multiplyScalar(Math.cos(az)*Math.cos(el)).addScaledVector(x,Math.sin(az)*Math.cos(el)).addScaledVector(y,Math.sin(el));
 const parent=w>0&&mother?.lengthSq()>4*r*r;
 if(parent){
  const to=mother.clone().normalize(),off=y.clone().cross(to).normalize();
  const heading=to.negate().addScaledVector(off,.91).addScaledVector(y,.11).normalize();
  const spin=new T.Quaternion().setFromUnitVectors(delta,heading);
  delta.applyQuaternion(new T.Quaternion().slerp(spin,w));
 }
 const camWorld=aim.clone().addScaledVector(delta,d*r);
 const view=delta.negate();
 if(parent)view.lerp(mother.clone().add(center).sub(camWorld).normalize(),.48*w).normalize();
 const up=y.clone().addScaledVector(view,-y.dot(view)).normalize();
 const lookWorld=camWorld.clone().addScaledVector(view,d*r);
 const shipWorld=camWorld.clone().addScaledVector(view,Math.min(3.6,d*r*.19)).addScaledVector(up,-Math.min(d*r*.22,1.65));
 return {camWorld,lookWorld,shipWorld,camUpWorld:up,fwdWorld:view,bank:0,fov,thrustBoost:.12,cryoVeil:true};
}

