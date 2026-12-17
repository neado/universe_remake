export const ID='bin-desert', SYSTEM='cygnus-binary', SIGNATURE='mesa-lights';
export const META=Object.freeze({id:'body:'+ID,bodyId:ID,name:'双影红沙行星 · 一岩两影',
 subtitle:'在沙谷寻找交叠的暗影，逐次遮去一颗星',dur:28,fovRange:[29,58],isBodyShowcase:true});
export const SOURCES=[
 ['NASA · Coprates 峡谷台地 / HiRISE PIA09651','https://science.nasa.gov/photojournal/layered-mesa-in-coprates-chasma/'],
 ['NASA · 层状基岩与暗沙 / HiRISE PIA24946','https://science.nasa.gov/photojournal/layered-bedrock/']
];
export const BOUNDARY='这是虚构行星，不是真实天鹅座 X-1 的观测。岩层和暗沙参考火星影像，起伏夸张。取游戏双星在起始星位的方向，固定两束模拟侧光；星盘、亮度和颜色为示意。比较时公转照常，接管后恢复当前星位。';
export const VIEWS={orb:[.21,'行星'],gorge:[.39,'裂谷'],tip:[.55,'双影'],rock:[.72,'侧望'],last:[.88,'暮线']};
export const MODES={
 both:[0,'双星','沿台地看向谷底：暗影两侧，哪一边只剩冷光？'],
 warm:[1,'仅暖星','遮住冷星。暖星照不到的地方，原先靠冷星照亮。'],
 cool:[2,'仅冷星','遮住暖星。比较另一端的影尖，岩台并没有动。'],
 neutral:[3,'统一岩色','把岩沙换成同一种灰，保留双星和地形。色边仍在，说明它来自光。'],
};
export function exact(system,s){
 return system===SYSTEM&&s?.id===ID&&s.terrainSignature===SIGNATURE&&s.planetType==='desert'
  &&!s.parentId&&!s.procedural&&!s.ring&&!s.isStarAnchor&&!s.isStation&&!s.isAsteroidBelt&&!s.isComet;
}
// Set a reproducible exposure from actual catalog-epoch stellar directions.
export function surveyFrame(T,center,{bluePos,redPos}){
 const warm=redPos.clone().sub(center).normalize(),cool=bluePos.clone().sub(center).normalize();
 const north=cool.clone().sub(warm).normalize(),mid=cool.clone().add(warm).normalize();
 const across=north.clone().cross(mid).normalize(),theta=.305;
 const up=across.multiplyScalar(Math.cos(theta)).addScaledVector(mid,Math.sin(theta));
 const west=up.clone().cross(north).normalize();
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(up,north,west));
 const inv=q.clone().invert();
 return {q,warm:warm.applyQuaternion(inv),cool:cool.applyQuaternion(inv)};
}
// Angular tour follows the live orbit. Long range changes never chord through the planet.
const tour=[
 [0, -1.35,.28,9.5,  -.98,.04,.15,43],
 [.21,-.77,.15,3.45,  -.64,.05,.10,42],
 [.39,-.24,-.15,1.83, -.12,.01,.98,43],
 [.55, .018,-.065,1.335,.018,.006,.973,33],
 [.72, .052,-.31,1.26,.016,.006,.982,32],
 [.88, .48,-.29,1.82,.098,.06,.68,48],
 [1,1.06,-.21,5.1, .53,.08,.19,53],
];
export function pose(T,group,radius,uRaw,aspect=1.6){
 const u=Math.max(0,Math.min(1,Number(uRaw)||0));
 const i=Math.max(1,tour.findIndex(a=>a[0]>=u));
 const a=tour[i-1],b=tour[i],s=(u-a[0])/(b[0]-a[0]);
 const [l,f,d,al,af,ar,fov]=a.slice(1).map((n,j)=>n+(b[j+1]-n)*s*s*(3-2*s));
 const center=group.getWorldPosition(new T.Vector3());
 const q=group.userData.planetBody.quaternion;
 const pt=(x,y,dist)=>new T.Vector3(Math.cos(x)*Math.cos(y),Math.sin(y),-Math.sin(x)*Math.cos(y))
   .applyQuaternion(q).multiplyScalar(radius*dist).add(center);
 const narrow=Math.max(0,Math.min(.65,1-aspect));
 const camWorld=pt(l,f,d+(d-.84)*narrow*1.53),lookWorld=pt(al,af,ar);
 const camUpWorld=new T.Vector3(0,1,.135*Math.cos(6*u)).normalize().applyQuaternion(q);
 const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
 const shipWorld=camWorld.clone().addScaledVector(fwdWorld,1.84).addScaledVector(camUpWorld,-1.58);
 return {camWorld,lookWorld,camUpWorld,fwdWorld,shipWorld,bank:0,fov:fov+8*narrow,thrustBoost:.07,mesaLights:true};
}

