export const ID='imp-inner-lava', SYSTEM='imperial-core';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'赫菲斯托斯内星 · 熔岩流原生飞掠',
  subtitle:'暗色覆壳 · 分叉流瓣 · 暴露热裂口',dur:22,fovRange:[35,51],isBodyShowcase:true});
export const SOURCES=Object.freeze([
  ['NASA/Galileo · Io 普罗米修斯流前缘','https://science.nasa.gov/photojournal/lava-flows-and-ridged-plains-at-prometheus-io/'],
  ['NASA/Galileo · Io 扎马马分叶流缘','https://science.nasa.gov/photojournal/lava-flows-at-zamama-io/'],
  ['USGS · 流动熔岩怎样形成冷壳','https://www.usgs.gov/observatories/hvo/news/volcano-watch-how-do-lava-flows-cool-and-how-long-does-it-take'],
]);
export const BOUNDARY='赫菲斯托斯是虚构岩石行星，不是木卫一。伽利略号拍到 Io 暗色熔岩流与曲折前缘；地球观测表明，表面可以结壳，内里的熔岩仍然很热。此演示不求解流动或冷却：覆壳只隐藏部分裸露热源；色彩非实拍或红外测温，无温度、发射率、流速或实际地形反演。';
export const LAYERS=Object.freeze({
  natural:['组合','星光下的暗流瓣，加上稀疏裸露热裂口的示意自发光。'],
  crust:['更多覆壳','保留同一流场和地形，仅让更多裂口不再直接露出；不是预测冷却时间。'],
  reflected:['仅反照','关掉示意自发光。暗流瓣边界、谷肩和旧地层仍然可见。'],
  glow:['仅暴露区','只突出裸露热裂口的位置。橙色是显示标记，不是红外波段或温度。'],
});
export const VIEWS=Object.freeze({wide:[.28,'全景'],field:[.53,'流前缘近看'],rake:[.72,'晨昏侧掠'],lip:[.88,'流肩斜视']});
export function exact(system,spec){return system===SYSTEM&&spec?.id===ID&&spec.planetType==='lava'
  &&!spec.parentId&&!spec.isStarAnchor&&!spec.isStation&&!spec.procedural;}
export function frame(T,toStar){
 const sun=toStar.clone().normalize();if(sun.lengthSq()<.5)sun.set(1,0,0);
 const east=new T.Vector3(0,1,0).cross(sun);if(east.lengthSq()<1e-5)east.set(0,0,1);
 east.normalize();const north=sun.clone().cross(east).normalize();return {sun,east,north};
}
const KEYS=Object.freeze([
 [0,      -.35,.22,10.7,  .10,.10,.04,37],
 [.28,     .40,.30,3.70,  .06,.05,.06,45],
 [.53,     .10,.23,1.93, -.08,-.09,.66,49],
 [.72,    1.13,.43,2.74,  .25,-.12,.42,44],
 [.88,    -.91,.46,2.39, -.33,.09,.45,46],
 [1,     -1.09,.55,5.45, -.21,.06,.20,44],
]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function track(raw){
 const u=clamp(Number(raw)||0,0,1),i=KEYS.findIndex(x=>x[0]>=u);
 if(i<1)return KEYS[0].slice(1);
 const a=KEYS[i-1],b=KEYS[i],t=(u-a[0])/(b[0]-a[0]),k=t*t*(3-2*t);
 return a.slice(1).map((n,j)=>n+(b[j+1]-n)*k);
}
export function pose(T,center,toStar,radius,u,aspect=1.6){
 const {sun,east,north}=frame(T,toStar);
 const n=(lon,lat)=>sun.clone().multiplyScalar(Math.cos(lon)*Math.cos(lat))
   .addScaledVector(east,Math.sin(lon)*Math.cos(lat)).addScaledVector(north,Math.sin(lat));
 const [lon,lat,d,x,y,s,f]=track(u);
 const margin=clamp(1-aspect,.0,.6);
 const camWorld=center.clone().addScaledVector(n(lon,lat),radius*d*(1+margin*.65));
 const lookWorld=center.clone().addScaledVector(n(x,y),radius*s*(1-margin*.52));
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const camUpWorld=north.clone().lerp(east,.14*Math.sin(lon*1.7)).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,3.3).addScaledVector(camUpWorld,-2.9);
 return {camWorld,lookWorld,shipWorld,camUpWorld,fwdWorld,bank:.05*Math.sin(lon),fov:f+9*margin,thrustBoost:.18};
}
