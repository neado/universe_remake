export const ID='car-icegiant',SYSTEM='carina-pillars';
export const META=Object.freeze({id:'body:car-icegiant',bodyId:ID,name:'湛蓝远轨冰巨星',subtitle:'南极云环 · 几何变暗对照',dur:18.5,isBodyShowcase:true});
export const SOURCES=Object.freeze([
 ['NASA / Webb NIRCam · 南极高纬云带','https://science.nasa.gov/asset/webb/neptune-close-up-nircam/'],
 ['NASA/JPL · 旅行者 2 号的海王星南极影像','https://www.jpl.nasa.gov/images/pia01995-neptunes-south-polar-region/'],
 ['HST 原始研究 · 盘缘变暗校正用于比较暗涡','https://iopscience.iop.org/article/10.3847/1538-3881/aaa6d6'],
]);
export const BOUNDARY='湛蓝远轨是虚构冰巨星。Webb 近红外影像在海王星南极附近辨认出一圈高纬云；旅行者 2 号另一次可见光观测在南极附近拍到疑似云影。这里只借鉴极区形貌，不合成两个时期。几何对照只减去模型的一项视角变暗，保留实际日照侧和明暗界线；不是原始数据，也没有标定波长、云高、成分或风速。';
export const MODES=Object.freeze({
 natural:['原生斜角变暗','盘缘看起来更暗；南极亮云环在实际恒星照亮的一侧。'],
 normalized:['移除视角变暗','保持这同一机位、同一日照和极区形状。只减去掠视造成的变暗，暗面依旧不亮。'],
});
export const VIEWS=Object.freeze({wide:[.23,'极区全景'],collar:[.48,'近看白色云环'],edge:[.69,'晨昏侧翼'],south:[.86,'从南面俯看']});
export const TILT=.39;
export function exact(s,w){return s===SYSTEM&&w?.id===ID&&w.planetType==='iceGiant'&&w.ring===true&&!w.parentId&&!w.procedural;}
export function frame(T,toStar){
 const sun=toStar.clone().normalize();if(sun.lengthSq()===0)sun.set(1,0,0);
 const j=Math.abs(sun.y)>.97?new T.Vector3(0,0,1):new T.Vector3(0,1,0);
 const perpendicular=j.addScaledVector(sun,-j.dot(sun)).normalize();
 const north=perpendicular.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(sun,-Math.sin(TILT));
 const x=sun.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(perpendicular,Math.sin(TILT));
 const z=x.clone().cross(north);
 return {x,north,z,sun};
}
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
export function viewGain(mu,mode){
 const value=limit(Number.isFinite(mu)?mu:0,.075,1);
 return mode==='normalized'?1:Math.pow(value,.52);
}
const keys=[
 [0,3.04,-3.10,7.5,0,-.07,0,43],
 [.23,2.11,-2.36,3.16,0,-.07,0,43],
 [.48,1.30,-1.62,1.49,.28,-.58,.30,40],
 [.69,-.56,-1.93,2.33,.05,-.14,.02,48],
 [.86,1.09,-3.52,1.35,.05,-.04,0,41],
 [1,2.10,-3.55,3.71,0,-.05,0,46],
];
export function track(u){
 const at=limit(Number.isFinite(u)?u:0,0,1);
 const i=keys.findIndex(k=>k[0]>=at);if(i<=0)return keys[0].slice(1);
 const a=keys[i-1],b=keys[i],v=(at-a[0])/(b[0]-a[0]),f=v*v*(3-2*v);
 return a.slice(1).map((q,j)=>q+(b[j+1]-q)*f);
}
export function pose(T,center,toStar,r,u,aspect=1.53){
 const {x,north,z}=frame(T,toStar);
 let [ex,ey,ez,tx,ty,tz,fov]=track(u);
 if(aspect<1){const stretch=1+.68*(1-limit(aspect,.42,1));ex*=stretch;ey*=stretch;ez*=stretch;fov+=5*(stretch-1);}
 const pos=(a,b,c)=>center.clone().addScaledVector(x,a*r).addScaledVector(north,b*r).addScaledVector(z,c*r);
 const camWorld=pos(ex,ey,ez),lookWorld=pos(tx,ty,tz),fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5.6).addScaledVector(north,-2.8);
 return {camWorld,lookWorld,fwdWorld,shipWorld,camUpWorld:north,bank:0,fov,thrustBoost:.14};
}
