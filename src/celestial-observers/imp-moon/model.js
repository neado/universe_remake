export const ID='imp-moon',SYSTEM='imperial-core',PARENT='imp-desert', ROUTE='deep-approach:imp-moon';
export const META=Object.freeze({id:'body:imp-moon',bodyId:ID,name:'苍白要塞卫星',subtitle:'银白射纹穿过低原 · 斜光辨认坑缘',dur:21,fovRange:[40,51],isBodyShowcase:true});
export const SOURCES=Object.freeze([
 ['NASA / LRO · 第谷坑的亮射纹','https://science.nasa.gov/resource/tycho-crater-on-the-moon-labeled/'],
 ['NASA / LRO · 低日照下的第谷坑','https://science.nasa.gov/svs/hyperwall-tycho-central-peak/'],
 ['NASA · 月球近远侧的高地和暗平原','https://science.nasa.gov/svs/lunar-far-side-from-luna-3-to-lro/'],
]);
export const BOUNDARY='虚构无大气卫星，名称不代表人造建筑。NASA/LRO 的实拍为月球第谷射纹、低日照崎岖地形和暗平原类比。此处颜色、坑深、尺度和照明为模型；坑密度只在相似受撞击条件下提示相对先后，不能从深浅、射纹或坑数直接定年，也不推断成分或火山史。';
export const LIGHTS=Object.freeze({
 natural:['自然光','母星系恒星方向；亮射纹跨过较平暗区和多坑高地。'],
 west:['左侧斜光','同机位模拟左侧光，坑影向右。仍受照的亮射纹固定在地面。'],
 east:['右侧斜光','同机位模拟右侧光，坑影换边；亮射纹不是阴影，也不会发光。'],
 reflectance:['反照示意','用合成均匀光隔离模型材质。不是实测反照率、颜色或数字高程图。'],
});
export const VIEWS=Object.freeze({
 wide:[.23,'两种地表全貌'],close:[.49,'跨平原射纹'],rim:[.66,'迎面掠过坑缘'],plain:[.86,'斜看平原边界'],
});
export function exact(system,spec){
 return system===SYSTEM&&spec?.id===ID&&spec.planetType==='moon'&&spec.parentId===PARENT&&spec.radius===3.1&&spec.color===0x9aa3b2&&
  !spec.procedural&&!spec.isComet&&!spec.isStation&&!spec.isStarAnchor;
}
export function axes(THREE,toStar){
 const z=toStar.clone().normalize();
 if(z.lengthSq()===0)z.set(0,0,1);
 const pole=Math.abs(z.y)>.95?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
 const x=pole.cross(z).normalize(), y=z.clone().cross(x).normalize();
 return {x,y,z};
}
// East, north, sunward. Distances are multiples of visual radius; angles and
// sizes are explicitly staged, not a prediction of a physical moon orbit.
const KEYS=[
 [0,    2.9,1.35,11.4,  0,.02,0,  49],
 [.23,  .76,.40,3.22,  -.08,.02,0, 44],
 [.49,  .30,.12,2.40,  -.04,-.01,0, 46],
 [.66, -.44,.02,1.96,   .16,-.27,.03, 46],
 [.86, 1.38,.57,2.82,  -.21,.23,0,47],
 [1,   2.15,1.0,4.94,   0,.05,0, 50],
];
export function track(raw){
 const u=Math.max(0,Math.min(1,Number.isFinite(raw)?raw:0));
 const k=KEYS.findIndex(e=>e[0]>=u);
 if(k<=0)return KEYS[0].slice(1);
 const a=KEYS[k-1],b=KEYS[k], t=(u-a[0])/(b[0]-a[0]);
 const w=t*t*(3-2*t);
 return a.slice(1).map((value,i)=>value+(b[i+1]-value)*w);
}
export function pose(THREE,center,toStar,r,u,aspect=1.6){
 const {x,y,z}=axes(THREE,toStar);
 const pos=(a,b,c)=>center.clone().addScaledVector(x,a*r).addScaledVector(y,b*r).addScaledVector(z,c*r);
 let [ex,ey,ez,lx,ly,lz,fov]=track(u);
 if(aspect<1.05){const d=Math.max(0,Math.min(.69,1.05-aspect));ez*=1+1.33*d;ex*=1+.56*d;fov+=16*d;}
 const camWorld=pos(ex,ey,ez),lookWorld=pos(lx,ly,lz);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const offset=Math.min(4.6,Math.max(1.70,.30*ez*r));
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,offset).addScaledVector(y,-2.10);
 return {camWorld,lookWorld,camUpWorld:y,shipWorld,fwdWorld,bank:0,fov,thrustBoost:.17};
}
