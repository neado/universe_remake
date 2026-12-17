// All lengths here are dimensionless drawing coordinates, not measured distances.
export const ID='car-comet';
export const ROUTE='deep-approach:car-comet';
export const NAME='船底座长尾冰彗星';
export const SIGHTS=[
  ['fan','双尾','TWIN TAILS','旋转视线，找出两尾叠在一起的角度。'],
  ['plasma','离子尾','ION FILAMENTS','背星方向的流丝怎样弯折？调整扰动，比较形态。'],
  ['dust','尘埃尾','DUST SHEET','暖白尘粒散射星光。切换视角，观察扇面如何收窄。'],
  ['coma','彗发','INNER COMA','靠近彗核，观察迎光侧的扇形射流。'],
  ['nucleus','彗核','BILOBATE CORE','改变光照，分辨颈部地形与背光处的阴影。'],
  ['vent','喷口','VENT RIDGE','追踪亮脊上方的尘束。喷口位置和地形为虚构。'],
];

export const radians=angle=>angle*Math.PI/180;
export function section(inclination,station) {
  if (!Number.isFinite(station) || Math.abs(inclination)>90 || !(station>=0 && station<=100) || !Number.isFinite(inclination))
    throw new RangeError('Outside model');
  const u=station/100;
  // Dust centreline: (u, 0.57 u², 0). Tilt from edge-on about the ion axis.
  const k=0.57*Math.sin(radians(inclination));
  return {u,k,offset:k*u*u,opening:Math.atan(k*u)*180/Math.PI};
}

// Camera locations only. Close views use a separate inner-coma scale.
export function camera(w,h,{sight,inclination,station}) {
  const cut=section(inclination,station), m=Math.sin(radians(inclination));
  const s=Math.min(w,h*1.9), wide=w>h;
  const [x,y,length,angle,radius]=[
    [wide?.207:.13,.485+.064*m,.82,-.32*m,.004],
    [-.08,.598,1.24,-.215,0],
    [-.075,.58,1.26,-.52*m,0],
    [.43,.535,4,-.28,.053],
    [.53,.478,7,-.45,.202],
    [.91,.31,11,-.16,.50],
  ][sight];
  const lengthPx=s*length;
  const c=Math.cos(angle), d=Math.sin(angle);
  const px=w*.5+s*(x-.5), py=h*y;
  return {cut,m,r:s*radius,c,d,px,py,lengthPx,point:(u,v)=>[
    px+lengthPx*(u*c-v*d),py+lengthPx*(v*c+u*d)
  ]};
}
