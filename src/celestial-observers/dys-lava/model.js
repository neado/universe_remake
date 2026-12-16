export const SYSTEM='dyson-horizon', ID='dys-lava', SIGNATURE='dyson-patera';
export const TAG='虚构熔岩星 · 双湾火山洼地';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'炽壳熔岩伴星 · 碎岸巡礼',
 subtitle:'越过双湾洼地 · 分辨热岸与暗壳 · 同源热信号对照',dur:26,fovRange:[39,58],isBodyShowcase:true});
export const SOURCE='https://science.nasa.gov/photojournal/juno-captures-lava-lake-chors-patera-on-io/';
export const BOUNDARY='炽壳熔岩伴星是虚构行星。Juno 的 JIRAM 在木卫一 Chors Patera 的 4.5–5 微米红外图上看到亮边和较暗的内部。这里只类比这种反差；双湾、颜色、地形与热信号是虚构模型，不是可见光照片或测温。粗采样对同一张信号图做邻域均值，不拟合仪器，不推断成分、喷发或热源机制。';
export const VIEWS=Object.freeze({wide:[.28,'熔岩星'],bay:[.51,'双湾俯瞰'],bank:[.67,'碎岸低掠'],night:[.81,'日夜线'],dyson:[.94,'戴森弧光']});
export const MODES=Object.freeze({
 natural:[0,'组合','热岸比暗壳亮，局部橙光为示意。'],
 relief:[1,'地貌','关掉热信号，沿断崖找出洼地边界。'],
 fine:[2,'细采样','模型热信号 · 原始网格'],
 coarse:[3,'粗采样','模型热信号 · 11 × 11 邻域均值'],
});
export function exact(system,spec){
 return system===SYSTEM && spec?.id===ID && spec.planetType==='lava' && spec.terrainSignature===SIGNATURE
   && !spec.parentId && !spec.procedural && !spec.isStarAnchor && !spec.isStation && !spec.isComet;
}
export function basis(T,light){
 const sun=light.clone().normalize();if(sun.lengthSq()<.5)sun.set(1,0,0);
 const east=new T.Vector3(0,1,0).cross(sun);if(east.lengthSq()<.00001)east.set(0,0,1);
 east.normalize();const north=sun.clone().cross(east).normalize();
 return {sun,east,north};
}
// Travel on angular coordinates: no chord cuts through the planet on the way to the backlit frame.
// Progress, viewing lon/lat/radius, target lon/lat/radius, FOV.
const keys=[
 [0,   -.42,.21,9.8,  .10,.02,.02,41],
 [.28,  .96,.25,3.32,  .83,.05,.09,45],
 [.51,  .82,.07,1.89,  .82,.06,.86,44],
 [.67, 1.23,-.33,1.66, .83,.05,.91,40],
 [.81, 1.79,.48,2.68,  1.15,.14,.25,52],
 [.94, 2.57,.20,3.24,  3.90,.0,.56,55],
 [1,   2.76,.09,5.11,  4.23,.0,.51,53],
];
function track(u){
 const t=Math.min(1,Math.max(0,Number(u)||0));
 const i=keys.findIndex(row=>row[0]>=t);
 if(i<1)return keys[0].slice(1);
 const a=keys[i-1],b=keys[i],v=(t-a[0])/(b[0]-a[0]),k=v*v*(3-2*v);
 return a.slice(1).map((x,j)=>x+k*(b[j+1]-x));
}
export function pose(T,center,light,radius,u,aspect=1.6){
 const {sun,east,north}=basis(T,light);
 const at=(lon,lat,d)=>center.clone().addScaledVector(sun,radius*d*Math.cos(lon)*Math.cos(lat))
  .addScaledVector(east,radius*d*Math.sin(lon)*Math.cos(lat)).addScaledVector(north,radius*d*Math.sin(lat));
 const [lon,lat,d,x,y,s,f]=track(u), narrow=Math.max(0,Math.min(.65,1-aspect));
 const camWorld=at(lon,lat,d*(1+.83*narrow)), lookWorld=at(x,y,s*(1-.45*narrow));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),camUpWorld=north.clone().lerp(east,.09*Math.sin(lon*2)).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,3.3).addScaledVector(camUpWorld,-2.9);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,bank:0,fov:f+narrow*9,thrustBoost:.14};
}
