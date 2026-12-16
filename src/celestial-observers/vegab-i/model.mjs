// Dimensionless, body-fixed coordinate frame. +Y is north; +Z passes through the main lake.
// Fictional geometry and contrast only. Neither the feature scale nor the colour scale is measured.
export const ID = 'vegab-i';
export const ROUTE = 'atlas-orbit:' + ID;
export const ALIAS = 'moon:vega:' + ID;
export const SITES = [
  { name: '近轨', title: '母星升起', hint: '辨认橙色母星下方的弧形湖岸。', radius: 1.38, cy: 1.68, cx: .45, yaw: .1, pitch: -1.005, sun: -.8 },
  { name: '全月', title: '双湖定位', hint: '大湖在低纬，小湖偏北。切换热像，找出两圈热边。', radius: .394, cy: .48, cx: .51, yaw: -.39, pitch: .12, sun: -.69 },
  { name: '弦湖', title: '湖心与湖岸', hint: '点按湖心和亮边，比较两处的相对热度。', radius: 1.96, cy: .50, cx: .50, yaw: 0, pitch: 0, sun: -.64 },
  { name: '北湾', title: '破碎的冷壳', hint: '沿小湖寻找暗斑。冷壳把热边分隔成几段。', radius: 3.43, cy: .48, cx: .51, yaw: -.464, pitch: .493, sun: -.82 },
  { name: '暮线', title: '夜侧余热', hint: '对比明暗交界两侧。外照减弱，岸缘仍在发光。', radius: .623, cy: .64, cx: .57, yaw: -.14, pitch: .023, sun: -1.49 },
];
export const clamp = x => Math.min(1, Math.max(0, x));
const smooth = t => t * t * (3 - 2 * t);
const ramp = (a, b, x) => smooth(clamp((x - a) / (b - a)));
function hash(x, y, z) {
  let h = Math.imul(7331 ^ x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(z, 0x6c8e9cf5);
  h = Math.imul(h ^ h >>> 16, 0x45d9f3b);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const a = smooth(x - i), b = smooth(y - j), c = smooth(z - k);
  const d = 1 - a, e = 1 - b;
  return (1 - c) * (e * (hash(i,j,k)*d + hash(i+1,j,k)*a) + b * (hash(i,j+1,k)*d + hash(i+1,j+1,k)*a))
    + c * (e * (hash(i,j,k+1)*d + hash(i+1,j,k+1)*a) + b * (hash(i,j+1,k+1)*d + hash(i+1,j+1,k+1)*a));
}

export function frame(w, h, site, zoom) {
  const { yaw, pitch, cx, cy, radius } = SITES[site];
  const portrait = w < h * .89;
  const r = site === 0 ? Math.max(h * radius, w * .76)
    : Math.min(h * radius, w * radius * (site === 1 ? 1.11 : 1.31)) * zoom;
  return { w, h, r, ox: w * cx,
    oy: site === 0 ? h * .34 + r : h * (portrait ? .456 : cy),
    sy: Math.sin(yaw), cy: Math.cos(yaw), sp: Math.sin(pitch), cp: Math.cos(pitch) };
}

// Shared inverse orthographic projection for the renderer AND the actual probe.
export function unproject(f, u, v) {
  const a = (u - f.ox) / f.r, b = (f.oy - v) / f.r, d = 1 - a*a - b*b;
  if (d < 0) return null;
  const c = Math.sqrt(d), z = c*f.cp - b*f.sp;
  return { x: a*f.cy + z*f.sy, y: b*f.cp + c*f.sp, z: z*f.cy - a*f.sy, facing: c };
}

function crater(x, y, z, scale) {
  const a = x*scale, b = y*scale, i = Math.floor(a), j = Math.floor(b);
  const r = .043 + hash(i,j,8) * .24;
  const dx = a-i-.373-.254*hash(i,j,19), dy = b-j-.373-.254*hash(i,j,38);
  const t = Math.sqrt(dx*dx + dy*dy) / r;
  return t > 1.3 ? 0 : ((.64*ramp(.66,1,t) - .39) * ramp(1.3,1,t)) * Math.abs(z) * r;
}

// Two different distorted depressions; rim/cap masks derive from the same distance field.
export function sample(x, y, z) {
  const region = noise(x*5, y*5, z*5), b = noise(x*17+region, y*17, z*17);
  const m = noise(x*48, y*48+b, z*48), grit = noise(x*142, y*142, z*142);
  const f = noise(x*385, y*385, z*385), grain = noise(x*940, y*940, z*940);
  const veins = Math.abs(noise(x*24 + m*.48, y*24 + b*.84, z*24) - .5);
  const rough = .52*region + .22*b + .13*m + .08*grit + .05*f;
  const plain = .1*region + .029*b + .012*m + .005*grit + .002*f + .00075*grain
    + .05*crater(x,y,z,7) + .022*crater(x,y,z,19) + .009*crater(x,y,z,54)
    - .003*ramp(.035,.002,veins);
  let lake = 0, shore = 0, wall = 0, island = 0, basin = 0;
  if (z > .58) {
    const north = y > .26;
    const dx = north ? (x+.395)/.109 : x/.21;
    const dy = north ? (y-.473)/.076 : y/.145;
    const skew = north ? -.43 : .32;
    const d = Math.sqrt(dx*dx + (dy-skew*dx)*(dy-skew*dx));
    // Confine the lobe to the shoreline; an unbounded cubic creates false lakes far away.
    const dist = d
      + .31*(b-.5) + .16*(m-.5) + .054*(grit-.5) + .019*(f-.5)
      + (north ? .23*dx*dy : .28*dx*dx*dy) * ramp(1.64,.83,d);
    if (dist < 1.58) {
      basin = north ? 2 : 1;
      lake = ramp(1.03,.972,dist);
      const cracks = noise(x*35 + 5, y*35, z*35)*.73 + .27*m;
      island = ramp(.62,.75,cracks) * lake;
      const gap = north ? .03 + .97*ramp(.29,.64,cracks) : .58 + .42*cracks;
      shore = ramp(.094,.008,Math.abs(dist-.976)) * gap;
      wall = ramp(1,1.09,dist) * ramp(1.31,1.09,dist);
    }
  }
  const bg = .055 + rough*.18 + .025*grain;
  const thermal = clamp(bg + lake*(.24-.2*island) + shore*.84);
  const relief = plain*(1-lake) + lake*(.061 + island*.006 + .001*grit + .00055*grain) + wall*.008;
  const albedo = clamp(.28 + .53*rough + .37*(m-.5) + .25*(f-.5) + .16*(grain-.5) - .27*veins);
  return { relief, thermal, lake, shore, island, wall, basin, albedo };
}

// Relative signal in a virtual instrument, not kelvin, radiance or a prediction.
export function probe(f, u, v) {
  const p = unproject(f, u, v);
  if (!p) return null;
  const s = sample(p.x, p.y, p.z);
  return { value: Math.round(100*s.thermal), feature: s.shore > .32 ? '热岸' : s.island > .5 ? '浮壳'
    : s.lake > .5 ? '湖心冷壳' : s.wall > .25 ? '外壁' : '岩原', basin: s.basin };
}
