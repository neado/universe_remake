export const ID = 'kep-gas-moon';
export const SYSTEM = 'kepler-oceanica';
export const ROUTE = 'deep-approach:' + ID;
export const NAME = '羽流冰火山卫星';
export const matches = (system, id, route) => system === SYSTEM && id === ID && route === ROUTE;
export const radians = d => d * Math.PI / 180;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
// An illustrative forward lobe, not an inversion of Cassini photometry.
// Scattering angle = pi - phase. Normalise at phase 90°.
export function phaseGain(phase, g = .6) {
  return Math.pow((1 + g*g)/(1 + g*g + 2*g*Math.cos(radians(phase))), 1.5);
}
export const STATIONS = [
  ['冰幕初升','看冰粒怎样从蓝色裂隙升起。逆光下，冰幕的褶皱比周围更亮。',28,14,-25,164,.85,-.135,-.115,.49,.211,.17],
  ['赫利俄斯过境','拉远到整颗冰月。羽流的高度和母星视尺寸都经过艺术夸张。',-20,6,-34,104,2.94,-.21,-.05,.51,.05,.36],
  ['侧视成束','沿裂隙望去，许多冰粒叠在同一条视线上。亮柱不一定对应单个喷口。',87,8,12,158,.88,-.12,-.12,-.64,.161,.2],
  ['俯视裂隙','从上方追踪弯曲的源线。关闭羽流，检查裂隙是否真的中断。',-43,67,-31,95,.73,.0,.04,1.4,.35,.3],
  ['掠过夜缘','当喷口转到地平线之后，仍有一部分冰粒高到足以越过月缘。',-51,-21,-24,171,.86,.24,-.19,-.59,.32,.33],
  ['追光剖面','固定喷发强度，只移动光源。比较两个相位角，亮度变化不代表喷发有变。',-71,22,23,159,.77,.08,-.08,-.6,.25,.16],
  ['远侧冰原','面向背离喷口的一极。层层交错的旧裂纹只表示虚构的表面形态。',40,-49,-32,57,1.60,-.27,.03,.605,.215,.135],
  ['源区横越','贴近褶皱，看较大的模拟冰粒在细雾前掠过。拖动画面可改变视线。',57,24,39,126,.43,-.11,.0,1.55,.42,.18]
].map(([name, note, yaw, elevation, roll, phase, span, cx, cy, px, py, radius], i) =>
  Object.freeze({ i, name, note, yaw, elevation, roll, phase, span, cx, cy, px, py, radius, plume:true }));
export function camera(state, aspect) {
  const { i, yaw, elevation, roll, span, cx, cy, px, py, radius } = state;
  const [a,b,c] = [yaw,elevation,roll].map(radians);
  const [sa,sb,sc] = [a,b,c].map(Math.sin), [ca,cb,cc] = [a,b,c].map(Math.cos);
  const right = [ca*cc - sa*sb*sc, cb*sc,-sa*cc - ca*sb*sc];
  const up = [-ca*sc - sa*sb*cc, cb*cc,sa*sc - ca*sb*cc];
  const eye = [sa*cb,sb,ca*cb];
  const vent = i === 1 || i === 6 ? 0 : 1;
  const fit = clamp(aspect / 1.25,.31,1);
  const view = span * Math.max(1,(vent ? .72 : 1.14) / aspect);
  const origin = [cx*fit*view - vent*right[1], cy*view - vent*up[1]];
  // Parent is a scenic backdrop at deliberately compressed distance.
  const base = STATIONS[i];
  const planet = [(px*fit+.006*(yaw-base.yaw))*span, (py+.006*(elevation-base.elevation))*span, radius*span];
  return { right, up, eye, origin, view, planet };
}
// A folded fracture in x/z, on the +Y cap. Ice and spray use this same locus.
export function seam(x) {
  return .052*Math.sin(14*x+.24)+.016*Math.sin(47*x)+.004*Math.cos(80*x)+.27*x;
}

// Unitless parallax aid. Equal weights along x (same source distribution as
// the renderer), integrated onto the horizontal sensor axis. Not photometry.
export function sourceTrace(state, bins=120) {
  const { right }=camera(state,1);
  const samples=new Float64Array(960);
  for(let i=0;i<samples.length;i++){
    const x=.64*((i+.5)/samples.length-.5), z=seam(x), y=Math.sqrt(.982**2-x*x-z*z);
    samples[i]=x*right[0]+y*right[1]+z*right[2];
  }
  const min=Math.min(...samples), extent=Math.max(...samples)-min;
  const profile=new Float64Array(bins);
  for(const u of samples) {
    const centre=2+(bins-5)*(u-min)/extent;
    for(let k=Math.floor(centre)-2;k<=Math.ceil(centre)+2;k++){
      profile[k]+=Math.exp(-.5*(centre-k)**2);
    }
  }
  const total=profile.reduce((a,b)=>a+b,0);
  return Array.from(profile,x=>x/total);
}
