// A local, dimensionless observation model. R is the fictional cloud-top radius.
// The catalog's ZXY transform remains on the native mesh. Here the viewer
// moves relative to the equatorial plane, with roll measured on the image.
export const ID = 'bin-icegiant';
export const SYSTEM = 'cygnus-binary';
export const ROUTE = 'deep-approach:' + ID;
export const SHADOW = .26;
export const SOURCES = [
  ['哈勃 · 暗涡伴云','https://science.nasa.gov/missions/hubble/hubble-tracks-the-lifecycle-of-giant-storms-on-neptune/'],
  ['韦布 · 尘环','https://science.nasa.gov/asset/webb/neptune-close-up-nircam/'],
  ['NASA · 真实 X-1','https://imagine.gsfc.nasa.gov/features/yba/CygX1_mass/cygX1_more.html']
];

export function matches(scene) {
  const d = scene?.wonderDive;
  return Boolean(d?.active && scene.currentSystemId === SYSTEM &&
    d.systemId === SYSTEM && d.bodyId === ID);
}

export const FRAMES = [
  // Name, caption, radius/height, horizontal & vertical center offsets in
  // viewport heights, ring elevation, roll, cloud longitude, blue and red rays.
  ['双照','两色光分别穿过尘环，在云顶留下错开的弧影。',
    .403, .042, .008, 20, -24, -.08, [-.84,.2,.405], [1.,.16,-.32]],
  ['风眼','暗涡并不发光。试着沿外沿找那一簇白色伴云。',
    1.15, .035, -.06, 27, -21, -.29, [-.52,.57,.66], [.6,.03,.65]],
  ['薄刃','几乎平视环面，宽阔的尘带只剩一道亮刃。',
    .52, -.33, -.045, 3.4, -9, .52, [.81,.37,-.58], [.81,-.36,-.53]],
  ['极冠','从北侧俯视，比较极光带与同心尘环的中心。',
    .332, -.019, .01, 67, 34, 1.14, [-.56,.65,.26], [.4,-.69,.1]],
  ['环隙','沿环隙向外看，浅蓝的细环横穿琥珀色尘幕。',
    .74, -.68, .42, 30, 10, 1.95, [.51,.51,.22], [.64,-.34,-.24]],
  ['弧影','切换单星照明，观察环影在另一侧露出的缺口。',
    .627, .26, .016, -36, -31, -.57, [-.8,.55,.24], [-.36,-.22,.86]],
  ['背照','星光退到云沿之后，夜半球的极光浮了出来。',
    .584, .16, -.17, 24, 12, .24, [-.63,.42,-1.4], [-.54,.1,-1.18]],
  ['远望','追踪环盘上的两束阴影：它们来自行星本身。',
    .239, -.071, .017, -38, 44, 1.8, [.67,.14,.46], [.8,-.68,.16]]
];

export const clamp = (x, lo, hi) => Math.max(lo,Math.min(hi,x));
const unit = x => x.map(v => v/Math.hypot(...x));
const RAD = Math.PI / 180;
export function camera(index, aspect, {yaw=0, tilt=0, zoom=1, time=0}={}) {
  const [,,radius,x,y,elevation,roll,lon,blue,red] = FRAMES[index];
  const fit = Math.min(1, aspect * (radius < .45 ? 1.055 : 1.12));
  const beta = clamp(elevation+tilt,-83,83);
  return {
    x:x*fit, y:y*fit, radius:radius*fit*zoom, beta, roll:roll*RAD,
    axis:[0, Math.cos(beta*RAD), Math.sin(beta*RAD)], lon:lon+yaw+time*.014,
    blue:unit(blue), red:unit(red)
  };
}

const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export function passage(p, ray, axis) {
  const h = dot(axis,ray);
  if(Math.abs(h)<1e-5) return Infinity;
  const t = -dot(axis,p)/h;
  return t<=0 ? Infinity : Math.hypot(...p.map((x,i) => x+t*ray[i]));
}
// An unattenuated incidence probe. A radius refers to the crossing on
// the way to a source, not a claim of opacity or measured albedo.
export function probe(cam, x, y) {
  const a = (x-cam.x)/cam.radius, b=(y-cam.y)/cam.radius;
  const z2 = 1-a*a-b*b;
  if(z2<0) return null;
  const c=Math.cos(cam.roll), s=Math.sin(cam.roll);
  const p=[c*a+s*b,c*b-s*a,Math.sqrt(z2)];
  const light = dir => ({
    cosine:Math.max(0,dot(p,dir)), crossing:passage(p,dir,cam.axis)
  });
  return {latitude:Math.asin(clamp(dot(p,cam.axis),-1,1))/RAD,
    blue:light(cam.blue),red:light(cam.red)};
}
