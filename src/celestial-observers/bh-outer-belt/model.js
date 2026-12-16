export const ID='bh-outer-belt',SYSTEM='gargantua-bh';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'外缘碎石带 · 双叶投影',
 subtitle:'亮颈连接的扁岩 · 机位不动时转动模型',dur:26,fovRange:[10,42],isBodyShowcase:true});
export const PHENOMENON='虚构外带 · 转过双叶体，观察轮廓如何合拢';
export const SOURCES=Object.freeze([
 ['NASA · 接触双体与亮颈','https://science.nasa.gov/solar-system/kuiper-belt/arrokoth-2014-mu69/facts/'],
 ['New Horizons · 离去侧的轮廓','https://www.nasa.gov/missions/new-horizons-evocative-farewell-glance-at-ultima-thule/'],
 ['NASA · 小叶上的凹陷','https://science.nasa.gov/resource/kuiper-belt-object-arrokoth-2014-mu69/']
]);
export const BOUNDARY='虚构带内的一块模型。新视野号飞越太阳系的 Arrokoth，拍到扁平大叶、较圆的小叶和亮颈；离去侧的轮廓帮助辨认厚度。这里只借用形貌，尺寸、岩色、视角和姿态均为示意，不是实测或轨道演算。“暗物质”是旧地名，不代表物质成分、暗物质探测或黑洞潮汐证据。';
export const MODE=Object.freeze({
 open:['展开','先找大叶和小叶之间的浅色窄颈。',0],
 oblique:['斜转','小叶移到前景，亮颈在投影中变窄。',-.76],
 end:['端视姿态','小叶挡住大叶的一部分。单一轮廓不能判定两叶的厚度。',-1.54]
});
export const VIEWS=Object.freeze({wide:[.20,'碎石带'],broad:[.43,'双叶正景'],neck:[.61,'接颈特写'],edge:[.84,'扁叶侧景']});
export const SECTOR=1.34,RADIUS=2740,OFFSET_Y=14;
export function exact(sys,w){
 return sys===SYSTEM&&w?.id===ID&&w.isAsteroidBelt===true&&!w.parentId&&!w.isStation&&!w.procedural;
}
// Eye, aim and vertical field of view in a moving local frame. +X is radial,
// +Y normal, +Z tangential. The route never crosses the occupied layer.
const KEYS=[
 [0,   -147,122,-161,  -8,-3,-17,39],
 [.20, -104, 70, -65,   0,-3, 1,29],
 [.43,  -49, 50,  -4,   0, 0, 0,25],
 [.61,  -28, 47,  15,  -2, 2, 4,15],
 [.74,  -72, 46,  27,   0, 1, 1,22],
 [.84, -148, 45,  14,   0, 0, 0,11.2],
 [1,   -183,144, 196,  12,-6,11,42]
];
export function track(raw){
 const u=Math.max(0,Math.min(1,Number(raw)||0)),i=KEYS.findIndex(x=>x[0]>=u);
 if(i<1)return KEYS[0].slice(1);
 const a=KEYS[i-1],b=KEYS[i],t=(u-a[0])/(b[0]-a[0]),f=t*t*(3-2*t);
 return a.slice(1).map((x,j)=>x+(b[j+1]-x)*f);
}
export function pose(T,belt,u,aspect=1.5){
 const shell=belt.userData.outerShape.shell;
 shell.updateWorldMatrix(true,false);
 const [x,y,z,a,b,c,f]=track(u),aim=new T.Vector3(a,b,c),eye=new T.Vector3(x,y,z);
 const room=Math.min(3.2,Math.max(1,1.36/Math.max(.1,aspect||1.5)));
 eye.sub(aim).multiplyScalar(room).add(aim);
 const camWorld=shell.localToWorld(eye),lookWorld=shell.localToWorld(aim);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const camUpWorld=new T.Vector3(.22,1,-.17).transformDirection(shell.matrixWorld);
 const normal=new T.Vector3(0,1,0).transformDirection(shell.matrixWorld);
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,4).addScaledVector(normal,-2.5);
 return {camWorld,lookWorld,camUpWorld,shipWorld,fwdWorld,bank:0,fov:f,thrustBoost:.19,outerShape:true};
}
