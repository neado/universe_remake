export const ID='dys-belt', SYSTEM='dyson-horizon';
export function exact(system,spec) {
  return system===SYSTEM && spec?.id===ID && spec.isAsteroidBelt===true
    && !spec.parentId && !spec.procedural && !spec.isStation && !spec.isComet;
}
export const META=Object.freeze({
  id:'body:'+ID,bodyId:ID,name:'戴森采矿碎岩主带 · 双羽尘幕',
  subtitle:'两翼之间，为什么还藏着一条直尾？',dur:33,fovRange:[13,49],isBodyShowcase:true,
});
export const PHENOMENON='虚构主带 · 换个角度，看两道弯羽与直尾';
export const SOURCES=Object.freeze([
  ['NASA · Swift 与哈勃','https://science.nasa.gov/missions/hubble/nasas-swift-and-hubble-probe-asteroid-collision-debris/'],
  ['哈勃 · 两次观测','https://science.nasa.gov/asset/hubble/hubble-observes-aftermath-of-suspected-asteroid-collision/'],
]);
export const BOUNDARY='太阳系小行星 (596) Scheila 曾出现北亮南暗的双羽。哈勃在 2010 年 12 月 27 日和 2011 年 1 月 4 日观测到尘云变暗约 30%，支持撞击解释。戴森主带是虚构场景。岩面、尘轨和斜光和相对尺度为示意；70% 只调尘光权重，不是逐像素的实测亮度或金属成分。';
export const MODE=Object.freeze({
  full:['100%','两道弯羽，一亮一暗。直尾夹在中间。',1,0],
  dim:['70%','只把尘光权重减三成。暗羽先变得难辨。',.7,0],
  clean:['去尘','移除散射光。留下的是同一块岩体，不是另一时刻的观测。',0,0],
  wings:['只看双羽','隐藏中间的直尾，比较两侧弯羽的亮度和张角。',1,1],
  spine:['只看直尾','隐藏弯羽，看较窄的尘流怎样从背光侧延伸。',1,2],
});
export const VIEWS=Object.freeze({
  field:[.12,'主带'],plume:[.34,'双羽全貌'],crag:[.52,'近看坑缘'],side:[.72,'沿尘幕看'],wake:[.86,'俯视'],
});
// Belt-local +X away from the star; +Y normal to belt; distances are scene units.
export const RADIUS=1690,SECTOR=2.89,RISE=9;
const TRACK=[
  [0,     -26, 69,145,  9, 0, 0,42],
  [.12,   -24, 43,126, 10, 1, 0,35],
  [.34,    -10,32,110, 10, 1, 0,27.5],
  [.43,   -23, 16, 77,  3, 1, 0,23],
  [.52,   -20, 10, 47,  0, 0, 0,19.5],
  [.62,   -18, 29, 47, -3, 2, 0,22],
  [.72,   -12, 59, 21,  4, 1, 0,31],
  [.86,    39, 69, 39,  9, 1, 0,32],
  [1,      48, 53,127,  9, 1, 0,43],
];
export function pose(T,group,raw,aspect=1.5){
  const u=Math.max(0,Math.min(1,Number(raw)||0));
  const i=Math.max(1,TRACK.findIndex(k=>k[0]>=u));
  const a=TRACK[i-1],b=TRACK[i],t=(u-a[0])/(b[0]-a[0]);
  const f=t*t*(3-2*t);
  const [x,y,z,ax,ay,az,fov]=a.slice(1).map((v,j)=>v+(b[j+1]-v)*f);
  const frame=group.userData.dustFan.frame;
  frame.updateWorldMatrix(true,false);
  const aim=new T.Vector3(ax,ay,az),eye=new T.Vector3(x,y,z);
  eye.sub(aim).multiplyScalar(Math.min(3.5,Math.max(1,1.43/(aspect||1.5)))).add(aim);
  const camWorld=frame.localToWorld(eye),lookWorld=frame.localToWorld(aim);
  const fwdWorld=lookWorld.clone().sub(camWorld).normalize();
  const camUpWorld=new T.Vector3(0,1,0).transformDirection(frame.matrixWorld);
  camUpWorld.addScaledVector(fwdWorld,-camUpWorld.dot(fwdWorld)).normalize();
  const shipWorld=camWorld.clone().addScaledVector(fwdWorld,5).addScaledVector(camUpWorld,-3.25);
  return {camWorld,lookWorld,shipWorld,camUpWorld,fwdWorld,bank:0,fov,thrustBoost:.16,dustFan:true};
}
