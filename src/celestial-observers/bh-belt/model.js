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
export const views = [
  { title:'外缘巡弋', code:'OUTER DRIFT', note:'以外缘为基准。向左拖动画面，向内取样。', r:920,
    shadow:[.608,.393,.208,-.147], lane:[.675,-.21,-.54,.09], rock:[.31,.565,.146,106] },
  { title:'掠过暗影', code:'OCCULTATION', note:'石块遮断亮弧，暗影不是黑洞的实体表面。', r:875,
    shadow:[.432,.54,.385,.235], lane:[.47,.61,.44,.068], rock:[.617,.54,.107,278] },
  { title:'尘脊侧视', code:'EDGE ON', note:'沿环带侧望，远近岩屑重叠成一条暗脊。', r:845,
    shadow:[.729,.448,.128,-.045], lane:[.53,-.044,.017,.025], rock:[.37,.497,.105,813] },
  { title:'岩壁近照', code:'SCARP', note:'侧光显出撞击坑与脊线。岩性和地貌均为虚构。', r:815,
    shadow:[.263,.381,.105,-.518], lane:[.69,.25,.28,.128], rock:[.719,.569,.398,301] },
  { title:'潮差取样', code:'TIDAL AXES', note:'金色向外拉伸，青色向内压缩。箭长表示相对潮差。', r:790, vectors:true,
    shadow:[.826,.331,.178,.71], lane:[.476,-.72,.88,.066], rock:[.466,.466,.128,415] },
  { title:'内弧俯巡', code:'RING TRACE', note:'顺着内弧转向，岩屑的亮面始终朝向盘光。', r:750,
    shadow:[.386,.275,.103,-.368], lane:[.646,-.42,-1.72,.052], rock:[.72,.442,.133,909] },
  { title:'断面逆光', code:'BACKLIGHT', note:'重叠的暗面轮廓揭示前后层次，不代表真实岩块密度。', r:715,
    shadow:[.66,.782,.478,-.335], lane:[.392,-.162,.475,.123], rock:[.527,.314,.196,345] },
  { title:'内缘复测', code:'INNER LIMIT', note:'对照外缘：相同长度下，内缘的径向潮差约为 2.48 倍。', r:680, vectors:true,
    shadow:[.198,.426,.265,.16], lane:[.633,.289,-.99,.112], rock:[.62,.465,.125,746] },
];
