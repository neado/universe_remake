export const ID='car-rock-moon', SYSTEM='carina-pillars', PARENT='car-gas', ROUTE='deep-approach:car-rock-moon';
export const META=Object.freeze({id:'body:car-rock-moon',bodyId:ID,name:'卡西尼灰岩外卫星',subtitle:'斜列凹坑切过折肩 · 同机位剥离局部起伏',dur:26,fovRange:[44,61],isBodyShowcase:true});
export const SOURCES=Object.freeze([
 ['NASA / 卡西尼 · 土卫九的沟槽和凹坑链','https://science.nasa.gov/resource/peering-at-phoebe/'],
 ['NASA / 卡西尼 · 从不同方向观察土卫九','https://science.nasa.gov/resource/arrival-and-departure-at-phoebe/'],
 ['NASA / 卡西尼 · 土卫七的不规则轮廓','https://science.nasa.gov/resource/spongy-hyperion/'],
]);
export const BOUNDARY='这颗天然卫星及其形貌为虚构；“灰岩”只是设定名称，不代表石灰岩成分。卡西尼实拍的土卫九凹坑链、土卫七不规则轮廓只作形貌类比，不确定本体成分、密度、形成机制或地面可达性。压平对照仅移除局部模型起伏，不代表测高或真实地面。';
export const VIEWS=Object.freeze({
 parent:[.14,'母星与外卫星'],wide:[.38,'折肩全貌'],chain:[.59,'凹坑链近景'],rim:[.77,'沿肩掠过'],depart:[.95,'不规则背坡'],
});
export const MODES=Object.freeze({
 natural:['场景自然光','显示模型在场景恒星方向的完整起伏。'],
 low:['台架斜照','近景同机位，合成灯在折肩参考地平线上方 12°；不是实际日照时刻。'],
 smooth:['压平局部对照','同一机位与 12° 合成灯，只移去小尺度沟槽和坑壁起伏；长轴与大轮廓仍在。'],
});
export function exact(system,spec){
 return system===SYSTEM&&spec?.id===ID&&spec.parentId===PARENT&&spec.planetType==='moon'&&spec.radius===3.8&&spec.color===0x9aa4b2&&
 !spec.procedural&&!spec.isStation&&!spec.isComet&&!spec.isStarAnchor;
}
export function axes(THREE,toward){
 const z=toward.clone().normalize();if(z.lengthSq()===0)z.set(0,0,1);
 const up=Math.abs(z.y)>.95?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
 const x=up.cross(z).normalize();return {x,y:z.clone().cross(x).normalize(),z};
}
const KEYS=[
 [0,   2.66,.18,12.8, 0,.03, 55,1.0],
 [.14, 2.62,.13,6.35, 0,.01, 59,1.0],
 [.27, 1.69,.18,7.10, 0,.02, 49,.0],
 [.38, .48,.26,3.75,-.05,.04, 46,0],
 [.59, .24,.14,2.81, -.065,.05, 45,0],
 [.77,-.61,.21,2.45,-.18,.05, 49,0],
 [.95,-.92,.58,4.07,-.10,.05, 47,0],
 [1,  -1.13,.48,6.50, .02,.06, 48,0],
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
 if(aspect<1.1){const p=Math.min(.70,1.10-aspect);d*=1+1.36*p;fov+=12*p;}
 const start=x.clone().multiplyScalar(Math.cos(el)*Math.sin(az)).addScaledVector(y,Math.sin(el)).addScaledVector(z,Math.cos(el)*Math.cos(az));
 if(mother?.lengthSq()>r*r && w>0){
  const p=mother.clone().normalize();
  const lateral=y.clone().cross(p).normalize();
  const parentLook=p.multiplyScalar(-1).addScaledVector(lateral,.52).addScaledVector(y,.14).normalize();
  start.lerp(parentLook,w).normalize();
 }
 const camWorld=center.clone().addScaledVector(start,r*d);
 const point=center.clone().addScaledVector(x,r*lx).addScaledVector(y,r*ly);
 const view=point.sub(camWorld).normalize();
 if(mother?.lengthSq()>r*r && w>0){
  const toParent=center.clone().add(mother).sub(camWorld).normalize();
  view.lerp(toParent,.44*w).normalize();
 }
 const lookWorld=camWorld.clone().addScaledVector(view,r*d);
 const shipWorld=camWorld.clone().addScaledVector(view,Math.min(4.1,r*d*.29)).addScaledVector(y,-2.0);
 return {camWorld,lookWorld,camUpWorld:y,shipWorld,fwdWorld:view,bank:0,fov,thrustBoost:.19,cassiniAsh:true};
}
