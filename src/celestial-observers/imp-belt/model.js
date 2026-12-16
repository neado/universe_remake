export const ID='imp-belt',SYSTEM='imperial-core';
// Locate this survey sector away from the foreground occlusion of the imperial city world.
export const SECTOR_ROTATION=1.82;
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'核心外缘小行星带 · 带面测巡',
 subtitle:'沿带与俯视 · 实体碎岩视差 · 模型采样阈值',dur:24,fovRange:[39,54],isBodyShowcase:true});
export const PHENOMENON='虚构倾斜带面 · 沿带叠投影与俯视视差';
export const SOURCES=Object.freeze([
 ['NASA / Dawn · 主带实际间隔与非均匀分布','https://science.nasa.gov/mission/dawn/faq/'],
 ['NASA / Dawn · 灶神星的撞击地形与散落碎块','https://science.nasa.gov/mission/dawn/science/vesta/'],
 ['NASA / Dawn · 灶神星近拍与撞击盆地','https://science.nasa.gov/resource/dawn-mission-to-vesta-10th-anniversary/'],
]);
export const BOUNDARY='这是虚构小行星带；近处群聚、数量、尺寸和间隔均为游戏压缩示意，不是主带实测，也不能用来反算距离、丰度或轨道。Dawn 在真实主带飞过宽阔空域，近拍的是灶神星等个体。本画面没有重建灶神星，不代表真实带是拥挤岩群。';
export const MODE=Object.freeze({all:['全部碎岩','示意全体；沿带看时，多层碎岩叠进同一视野。'],coarse:['只显较大碎岩','对比尺寸检测阈值：小碎岩暂隐藏，较大块保持原位；不改变实际密度。']});
export const VIEWS=Object.freeze({wide:[.20,'斜俯宽景'],edge:[.40,'沿带薄层'],face:[.61,'俯视分离'],flank:[.81,'近岩侧掠']});
export function exact(system,spec){
 return system===SYSTEM&&spec?.id===ID&&spec.isAsteroidBelt===true&&!spec.parentId&&!spec.isStation&&!spec.procedural;
}
const KEYS=Object.freeze([
 [0,   .23,1524,240,  .50,1704,2,46],
 [.20, .30,1547,183,  .56,1704,1,45],
 [.40, .357,1736,61,  .57,1698,0,44],
 [.61, .562,1709,359, .56,1704,1,52],
 [.81, .541,1661,61,  .557,1708,6,38],
 [.92, .584,1626,75,  .552,1704,6,41],
 [1,   .61,1550,205,  .55,1717,3,48],
]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function track(raw){
 const u=clamp(Number(raw)||0,0,1),i=KEYS.findIndex(x=>x[0]>=u);
 if(i<1)return KEYS[0].slice(1);
 const a=KEYS[i-1],b=KEYS[i],t=(u-a[0])/(b[0]-a[0]),k=t*t*(3-2*t);
 return a.slice(1).map((x,j)=>x+(b[j+1]-x)*k);
}
export function pose(T,belt,u,aspect=1.5){
 belt.updateWorldMatrix(true,false);
 const [a,r,y,b,s,z,f]=track(u);
 const pt=(a,r,y)=>new T.Vector3(Math.cos(a+SECTOR_ROTATION)*r,y,Math.sin(a+SECTOR_ROTATION)*r);
 const radialRoom=1+clamp(1-aspect,0,.62)*.29;
 const aimLocal=pt(b,s,z),cameraLocal=pt(a,r,y);
 cameraLocal.sub(aimLocal).multiplyScalar(radialRoom).add(aimLocal);
 const camWorld=belt.localToWorld(cameraLocal),lookWorld=belt.localToWorld(aimLocal);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const normal=new T.Vector3(0,1,0).transformDirection(belt.matrixWorld);
 // Use the belt's radial direction as horizon only for steep viewing.
 // Smoothly rotate the up vector to tangent, so the camera never flips.
 const tangent=new T.Vector3(Math.sin(a+SECTOR_ROTATION),0,-Math.cos(a+SECTOR_ROTATION)).transformDirection(belt.matrixWorld);
 const upBlend=clamp((Math.abs(fwdWorld.dot(normal))-.58)/.38,0,1);
 const camUpWorld=normal.clone().lerp(tangent,upBlend*upBlend*(3-2*upBlend)).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,4).addScaledVector(normal,-3);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,bank:0,fov:f+6*(radialRoom-1),thrustBoost:.20,beltSurvey:true};
}
export function incline(THREE,belt,camera){
 belt.updateWorldMatrix(true,false);
 const n=new THREE.Vector3(0,1,0).transformDirection(belt.matrixWorld), dir=camera.getWorldDirection(new THREE.Vector3());
 return Math.asin(clamp(Math.abs(dir.dot(n)),0,1))*180/Math.PI;
}
