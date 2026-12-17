// Local visual coordinates from STAR_SYSTEMS/gargantua-bh/bh-belt; not SI.
export const belt = Object.freeze({ id:'bh-belt', name:'洛希碎岩陨石带', inner:680, outer:920, count:420 });

// First-order Newtonian geodesic separation surrogate. Independent of the
// illustrated disk: neither lensing nor material strength comes from this.
export function gradient(r) {
  if (!Number.isFinite(r) || r < belt.inner || r > belt.outer) throw new RangeError('Outside bh-belt');
  const radial = (belt.outer/r)**3;
  return {radial, transverse:-radial/2};
}

// Optical plates: shadow x/y, angular radius in screen heights, disk angle,
// foreground lane [y, incline, curvature, scatter], and rock x/y/size/seed.
// Positions and apparent sizes are art direction, not mass measurements.
export function cameraParallax(anchor, radius, pass=0) {
  const sample=(radius-anchor)/(belt.outer-belt.inner);
  const motion=sample+pass;
  return { far: motion*.033, middle: motion*.177, near: motion*.55,
    depth: Math.max(.72,1+sample*.14+pass*.73) };
}

export const views = [
  { title:'外缘巡弋', code:'OUTER DRIFT', note:'以外缘为基准。向左拖动画面，向内取样。', r:920,
    shadow:[.630,.367,.193,-.235], lane:[.562,-.22,-.60,.070], rock:[.245,.569,.311,106] },
  { title:'掠过暗影', code:'OCCULTATION', note:'石块遮断亮弧，暗影不是黑洞的实体表面。', r:875,
    shadow:[.432,.518,.395,.235], lane:[.44,.61,.44,.065], rock:[.638,.525,.172,278] },
  { title:'尘脊侧视', code:'EDGE ON', note:'低曝光沿环带侧望。细小岩屑在盘光边缘交叠。', r:845,
    shadow:[.762,.451,.129,-.045], lane:[.531,-.044,.017,.027], rock:[.361,.516,.144,813], exposure:.38 },
  { title:'岩壁近照', code:'SCARP', note:'侧光显出撞击坑与脊线。岩性和地貌均为虚构。', r:815,
    shadow:[.263,.358,.113,-.518], lane:[.646,.25,.51,.074], rock:[.814,.532,.49,301] },
  { title:'潮差取样', code:'TIDAL AXES', note:'金色向外拉伸，青色向内压缩。箭长表示相对潮差。', r:790, vectors:true,
    shadow:[.782,.343,.178,.71], lane:[.503,-.662,.88,.048], rock:[.466,.466,.128,415] },
  { title:'内弧俯巡', code:'RING TRACE', note:'顺着内弧转向，岩屑的亮面始终朝向盘光。', r:750,
    shadow:[.424,.285,.10,-.368], lane:[.634,-.44,-1.72,.049], rock:[.752,.394,.196,909], exposure:.86 },
  { title:'断面逆光', code:'BACKLIGHT', note:'重叠的暗面轮廓揭示前后层次，不代表真实岩块密度。', r:715,
    shadow:[.646,.782,.481,-.435], lane:[.433,-.185,.475,.093], rock:[.468,.289,.198,345], exposure:.8 },
  { title:'内缘复测', code:'INNER LIMIT', note:'对照外缘：相同长度下，内缘的径向潮差约为 2.48 倍。', r:680, vectors:true,
    shadow:[.198,.426,.265,.16], lane:[.633,.289,-.99,.112], rock:[.62,.465,.125,746] },
];
