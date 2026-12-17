export const SYSTEM='dyson-horizon',ID='dys-desert',ROUTE='deep-approach:dys-desert';
export const TAG='峡谷滑坡 · 双舌与旧台地';
export const META=Object.freeze({
 id:'body:'+ID,bodyId:ID,name:'焦土峡谷内行星',subtitle:TAG,dur:41,fovRange:[25,54],isBodyShowcase:true,
});
export function exact(system,s){
 return system===SYSTEM && s?.id===ID && !s.parentId && s.planetType==='desert'
  && s.radius===13 && s.color===0xc86432 && !s.isStarAnchor && !s.isStation && !s.procedural && !s.isComet;
}
export const SOURCES=Object.freeze([
 ['NASA · 奥菲尔峡谷','https://science.nasa.gov/photojournal/ophir-chasma/'],
 ['NASA · 卡普里峡谷','https://science.nasa.gov/photojournal/capri-chasma-landslides/'],
 ['NASA · 厄俄斯峡谷','https://science.nasa.gov/photojournal/eos-chasma-landslides/'],
]);
export const BOUNDARY='虚构行星。NASA 火星轨道影像中可见谷壁的碗状缺口、顺坡沟纹和舌状前缘。这里借用这些形貌，夸大起伏，在固定斜光下逐一移去堆积层。一处滑坡沿旧台地分流的情景为模型，不是地质时序复原，也不能据此判断有水或冰。退出巡礼恢复实时日照。';
export const MODES=Object.freeze({
 both:['两股堆积','俯视峡谷，顺着沟纹找两股浅色碎屑的末端。中间的暗色台地也属于滑坡堆积吗？',2],
 west:['撤去右股','右侧谷底露出来了。左股与上游堆积保留，台地的暗影也仍在。',1],
 depth:['相对厚度','蓝灰为基底，橙色到浅黄表示模型堆积加厚。图上按全网格最厚处归一化；颜色不代表温度。',3],
 bed:['只看基底','两股堆积都已移去。北壁缺口与中间的台地仍在，说明台地不属于模型中的滑坡堆积。',0],
});
export const VIEWS=Object.freeze({
 wide:[.19,'全貌'],rim:[.31,'断崖'],trough:[.48,'俯视峡谷'],fan:[.62,'碎屑前缘'],mesa:[.76,'旧台地'],dusk:[.92,'暮线'],
});
// Survey lamps are local to this body. The inertial frame never rotates to
// chase the lamp. Free flight uses the actual moving star direction instead.
export const LAMP=[-.781,-.173,.601];
export const YAW=-1.11;
const track=[
 [0,-.91,.10,9.5,0,0,0,48],
 [.19,-.62,.15,3.46,0,0,0,40],
 [.31,-1.16,-.38,1.52,-.083,.018,.941,32],
 [.48,-.04,-.13,.89,0,.001,.938,33],
 [.62,.27,-.96,.60,-.10,-.052,.929,29],
 [.76,.82,-.66,.53,.018,-.028,.933,30],
 [.92,.38,.27,3.22,0,0,0,42],
 [1,.83,.36,6.4,0,0,0,51],
];
function shot(u){
 const j=track.findIndex(k=>k[0]>=u);
 if(j<=0)return track[0].slice(1);
 const a=track[j-1],b=track[j],t=(u-a[0])/(b[0]-a[0]),w=t*t*(3-2*t);
 return a.slice(1).map((v,i)=>v+(b[i+1]-v)*w);
}
export function pose(T,center,r,raw,aspect=1.6){
 const u=Number.isFinite(raw)?Math.max(0,Math.min(1,raw)):0;
 let [az,el,d,lx,ly,lz,fov]=shot(u);
 const compact=Math.min(.78,Math.max(0,1.1-aspect));
 d*=1+compact*1.4;fov+=compact*12;
 const y=new T.Vector3(0,1,0);
 const aim=new T.Vector3(lx,ly,lz).applyAxisAngle(y,YAW).multiplyScalar(r).add(center);
 const view=new T.Vector3(-Math.cos(el)*Math.sin(az+YAW),-Math.sin(el),-Math.cos(el)*Math.cos(az+YAW));
 const camWorld=aim.clone().addScaledVector(view,-r*d);
 const up=y.addScaledVector(view,-y.dot(view)).normalize();
 const shipWorld=camWorld.clone().addScaledVector(view,Math.min(3.9,r*d*.12)).addScaledVector(up,-1.44);
 return {camWorld,lookWorld:aim,camUpWorld:up,shipWorld,fwdWorld:view,bank:0,fov,thrustBoost:.08,slideRunout:true};
}
