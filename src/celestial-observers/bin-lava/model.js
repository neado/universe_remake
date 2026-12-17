export const SYSTEM='cygnus-binary',ID='bin-lava',SIGNATURE='ash-island';
export const TAG='虚构行星 · 绕岛的两道更新前沿';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'灼热潮汐火山星 · 逆行的火线',subtitle:'越过灰崖，跟踪两道绕岛相遇的热前沿',dur:28,fovRange:[32,64],isBodyShowcase:true});
export const SOURCES=[
 ['NASA · 洛基火山洼地的岛屿','https://science.nasa.gov/photojournal/the-islands-of-loki-as-viewed-by-voyager-1-and-junos-jiram/'],
 ['de Kleer 等 · 掩星热图，2017','https://www.nature.com/articles/nature22339'],
];
export const BOUNDARY='这是虚构行星，不是木卫一或真实天鹅座 X-1 的观测结果。旅行者 1 号与朱诺号记录了洛基火山洼地中的岛屿。2015 年掩星观测的热图支持两道更新前沿绕岛会合，并非直接拍到岩浆运动。模型用两处起点和不同阻力演示更新次序；亮处表示新近更新，不是测温或流速，也不能据此断定发生了翻壳。地貌、色彩与时间皆为示意；巡礼固定入场时的双星光向便于对照。';
export const VIEWS={wide:[.18,'灰烬半球'],basin:[.43,'洼地俯视'],cliff:[.57,'横越岛脊'],east:[.72,'东岸近看'],edge:[.9,'晨昏侧掠']};
export const STAGES={
 start:[.18,'初起','西侧两处先后变亮，暗色湖壳尚未大范围更新。'],
 split:[.5,'绕岛','北、南两道亮带从高地两侧绕行，身后渐暗。'],
 meet:[.88,'会合','两道前沿在东岸汇合，中央高地没有被覆盖。'],
 cold:[-1,'仅反照','关闭热信号。灰崖与冷岛轮廓仍在。'],
};
export function exact(system,spec){
 return system===SYSTEM&&spec?.id===ID&&spec.planetType==='lava'&&spec.planetVariant===1&&spec.terrainSignature===SIGNATURE
   &&!spec.parentId&&!spec.isStarAnchor&&!spec.isStation&&!spec.procedural&&!spec.ring&&!spec.isComet&&!spec.isAsteroidBelt;
}
export function axes(T,light){
 const to=light.clone().normalize();if(to.lengthSq()<.1)to.set(0,0,1);
 const east=new T.Vector3(0,1,0).cross(to);
 if(east.lengthSq()<1e-6)east.set(0,0,1);
 east.normalize();
 const z=to.clone().multiplyScalar(.58).addScaledVector(east,Math.sqrt(1-.58*.58));
 const y=to.clone().cross(east).normalize(),x=y.clone().cross(z);
 return {x,y,z};
}
// Curved camera rail stays inside the satellite periapsis at all aspect ratios.
// fraction, eye lon/lat/d, aim lon/lat/d, vertical fov
const rail=[
 [0,    -.73, .57,3.98, -.5,.12,.27,58],
 [.18,  -.34, .24,3.44, -.30,.04,.11,42],
 [.43,   .02, .01,1.84,  .01,.01,.94,42],
 [.57,  -.45,-.22,1.46, -.03,.00,.97,37],
 [.72,   .43, .13,1.54,  .19,.00,.97,32],
 [.90,  1.04, .26,2.31,  .50,.025,.62,50],
 [1,    1.63, .22,3.66, 1.84,.03,.31,53],
];
export function pose(T,center,basis,radius,t,aspect=1.6){
 const u=Math.max(0,Math.min(1,Number(t)||0)),k=Math.max(1,rail.findIndex(r=>r[0]>=u));
 const a=rail[k-1],b=rail[k],p=(u-a[0])/(b[0]-a[0]);
 const [lon,lat,d,az,el,s,f]=a.slice(1).map((n,j)=>n+(b[j+1]-n)*p*p*(3-2*p));
 const point=(l,w,r)=>center.clone()
  .addScaledVector(basis.x,radius*r*Math.sin(l)*Math.cos(w))
  .addScaledVector(basis.y,radius*r*Math.sin(w))
  .addScaledVector(basis.z,radius*r*Math.cos(l)*Math.cos(w));
 const narrow=Math.min(.66,Math.max(0,1-aspect));
 const camWorld=point(lon,lat,Math.min(3.98,d+(d-1)*narrow*1.32)),lookWorld=point(az,el,s);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize(),camUpWorld=basis.y.clone();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,3.7).addScaledVector(camUpWorld,-3.1);
 return {camWorld,lookWorld,shipWorld,fwdWorld,camUpWorld,fov:Math.min(64,f+27*narrow),bank:0,thrustBoost:.14,ashIsland:true};
}

