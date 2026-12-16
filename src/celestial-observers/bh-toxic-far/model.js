export const ID='bh-toxic-far', SYSTEM='gargantua-bh';
export const TAG='深空飞越 · 双波段分叉云';
export const META=Object.freeze({
  id:'body:'+ID,bodyId:ID,name:'硫雾深渊伴星',subtitle:'虚构云层 · 斜臂与细缕',dur:22,isBodyShowcase:true,
});
export const SOURCES=Object.freeze([
  ['晓号 UVI · 283 与 365 nm 滤镜','https://doi.org/10.1186/s40623-017-0772-6'],
  ['金星云纹比较 · 图 4–6','https://doi.org/10.1186/s40623-018-0789-5'],
  ['NASA · 紫外下的金星','https://science.nasa.gov/image-article/apod-2023-july-3-venus-in-ultraviolet-from-akatsuki/'],
]);
export const BOUNDARY='虚构行星。“硫雾”是地名。晓号 UVI 在金星拍到可随波段改变对比度的斜臂和明暗斑。真实滤镜不是同时曝光；这里冻结一幅假想云场，分别加重宽云区与细缕的明暗差，用同一灰阶比较。不是实测光谱，不能推断成分、云高或黑洞效应。';
export const MODES=Object.freeze({
  amber:['琥珀云色','沿暗舌向右看，象牙色云臂分向两侧。云色是艺术设定。',0],
  uv283:['283 nm','宽云区反差较大，分叉内的暗舌更深。',1],
  uv365:['365 nm','斜臂边缘的细缕更显眼，宽暗舌变浅。',2],
});
export const VIEWS=Object.freeze({
  front:[.22,'向光面'],fork:[.43,'分叉近景'],curl:[.62,'北臂回旋'],dusk:[.85,'晨昏弧'],
});
export function exact(system,spec){
  return system===SYSTEM&&spec?.id===ID&&spec.planetType==='toxic'&&!spec.ring&&!spec.parentId&&!spec.procedural;
}

// The game's catalogue lighting point defines +z, not an inferred radiation model.
export function frame(T,direction){
  const z=direction.clone().normalize();
  if(!z.lengthSq())z.set(0,0,1);
  const north=Math.abs(z.y)>.98?new T.Vector3(0,0,1):new T.Vector3(0,1,0);
  const x=north.clone().cross(z).normalize();
  north.crossVectors(z,x);
  return {x,north,z};
}
// Camera position and target in radii. Pausing here locks both to the live body.
const path=[
  [0, -5.2,-1.28,5.3, 0,0,0,42],
  [.22, -.34,.13,3.23, 0,-.015,0,42],
  [.43, .04,.10,2.26, -.055,.015,.92,38],
  [.62, 2.43,1.33,1.74, 0,0,0,41],
  [.85, 2.93,.38,-1.23, 0,0,-.08,43],
  [1, 4.1,1.8,-3.5, 0,0,0,41],
];
export function pose(T,center,toLight,r,u,aspect=1.53){
  const {x,north,z}=frame(T,toLight);
  const p=Math.min(1,Math.max(0,Number.isFinite(u)?u:0));
  const i=Math.max(1,path.findIndex(k=>k[0]>=p));
  const a=path[i-1],b=path[i],t=(p-a[0])/(b[0]-a[0]);
  let [ex,ey,ez,lx,ly,lz,fov]=a.slice(1).map((v,j)=>v+(b[j+1]-v)*t*t*(3-2*t));
  const stretch=1/Math.max(.38,Math.min(1,aspect));
  const at=(a,b,c)=>center.clone().addScaledVector(x,r*a).addScaledVector(north,r*b).addScaledVector(z,r*c);
  const camWorld=at(ex*stretch,ey*stretch,ez*stretch),lookWorld=at(lx,ly,lz);
  const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
  const up=north.addScaledVector(fwdWorld,-north.dot(fwdWorld)).normalize();
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5.7).addScaledVector(up,-2.75);
  return {camWorld,lookWorld,fwdWorld,shipWorld,camUpWorld:up,bank:0,fov,thrustBoost:.14};
}
