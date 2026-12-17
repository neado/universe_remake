export const ID='bin-belt', SYSTEM='cygnus-binary';
export function exact(system, w) {
  return system===SYSTEM && w?.id===ID && w.isAsteroidBelt===true
    && !w.parentId && !w.procedural && !w.isStation && !w.isComet;
}
export const META = Object.freeze({
  id: 'body:'+ID, bodyId:ID, name:'双星潮汐碎岩带 · 一伴双影',
  subtitle:'一颗小伴星，怎样投下两处阴影？',dur:31,fovRange:[12,46],isBodyShowcase:true,
});
export const PHENOMENON='虚构碎岩带 · 寻找一颗小伴星的两处投影';
export const SOURCES=Object.freeze([
  ['ESA · 赫拉号拍下伴星投影','https://www.esa.int/media/didymos-asteroid-eclipsed-by-dimorphos-moonlet'],
  ['NASA · 双小行星的地形','https://science.nasa.gov/solar-system/asteroids/didymos/'],
]);
export const BOUNDARY='在太阳系，赫拉号拍到小伴星 Dimorphos 把影子投在 Didymos 上。这里借用赤道脊和碎块地形，另设两颗光源。星位固定在模型参考时刻，阴影软边、尺度和轨道均为示意。红蓝双星和这片岩带是虚构场景，不是真实天鹅座 X-1 的观测。';
export const MODE=Object.freeze({
  before:['初入','小伴星靠近连线，影子先落在一侧斜坡。',-9],
  middle:['正中','遮住暖光处偏蓝，遮住冷光处偏暖。',0],
  after:['将离','小伴星越过连线，两处阴影一同移动。',9],
  clear:['去影对照','保留伴星、碎石和照明，只取消伴星的遮挡。',0],
});
export const VIEWS=Object.freeze({
  field:[.19,'带面'], pair:[.43,'岩体与伴星'], ridge:[.62,'追踪双影'], limb:[.81,'掠过伴星'],
});
// Local +X is outward, +Y normal to the moving belt plane. Scene units, not km.
export const SECTOR=1.54,RADIUS=1600,RISE=7,ORBIT=36;
export function companion(deg){
  const a=deg*Math.PI/180;
  return [-ORBIT*Math.cos(a),1.1,ORBIT*Math.sin(a)];
}
const TRACK=[
  [0,    -130,  83, 130, -12, 0, 2, 42],
  [.19,  -104,  67,  53, -13, 0, 0, 38],
  [.43,   -76,  33,  49, -13, 0, 0, 24],
  [.52,   -61,  32,  30,  -6, 0, 0, 21],
  [.62,   -52,  16,  17, -11, 1, 0, 16.8],
  [.70,   -50,  15,  29, -21, 1, 4, 28],
  [.81,   -50,  10,  26, -36, 1, 0, 12.9],
  [.91,   -27,  23,  61, -15, 1, 0, 35],
  [1,      13,  71, 108, -10, 0, 0, 39],
];
export function pose(T,group,raw,aspect=1.5){
  const u=Math.max(0,Math.min(1,Number(raw)||0));
  const i=Math.max(1,TRACK.findIndex(k=>k[0]>=u));
  const a=TRACK[i-1],b=TRACK[i],t=(u-a[0])/(b[0]-a[0]);
  const f=t*t*(3-2*t);
  const [x,y,z,ax,ay,az,fov]=a.slice(1).map((v,j)=>v+(b[j+1]-v)*f);
  const frame=group.userData.twinTransit.frame;
  frame.updateWorldMatrix(true,false);
  const aim=new T.Vector3(ax,ay,az),eye=new T.Vector3(x,y,z);
  eye.sub(aim).multiplyScalar(Math.min(3.6,Math.max(1,1.38/(aspect||1.5)))).add(aim);
  const camWorld=frame.localToWorld(eye),lookWorld=frame.localToWorld(aim);
  const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
  const camUpWorld=new T.Vector3(0,1,0).transformDirection(frame.matrixWorld);
  camUpWorld.addScaledVector(fwdWorld,-camUpWorld.dot(fwdWorld)).normalize();
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5).addScaledVector(camUpWorld,-3.25);
  return {camWorld,lookWorld,shipWorld,camUpWorld,fwdWorld,bank:0,fov,thrustBoost:.16,twinTransit:true};
}

