// All distances in this toy model are in fictional equatorial planet radii (Rp).
export const observerId = 'vega-d';
export const routes = Object.freeze(['atlas-orbit:vega-d']);
export const ringMin = 1.16, ringMax = 2.40, depthLimit = 2.5;
export const deg = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deliberately non-periodic spacing. The *same* depth profile supplies both the
// ring shader and the interactive radial occultation instrument.
export function depth(r) {
  if (!(r >= ringMin && r <= ringMax)) return 0;
  const zone = (a, b, edge) => ramp(r, a, a + edge) * (1 - ramp(r, b - edge, b));
  const envelope = .19 * zone(1.16, 1.49, .068)
    + .39 * zone(1.27, 1.50, .022)
    + 1.41 * zone(1.50, 1.905, .008)
    + .33 * zone(1.70, 1.88, .017)
    + .75 * zone(1.977, 2.257, .006)
    + .17 * zone(2.273, 2.323, .01)
    + .34 * zone(2.346, 2.361, .002)
    + .07 * zone(2.365, 2.4, .01);
  const striation = .92 + .13 * Math.sin(49 * r + 2 * Math.sin(17 * r))
    + .17 * Math.sin(157 * r + 4 * Math.sin(39 * r))
    + .12 * Math.sin(298 * r + 3 * Math.cos(57 * r))
    + .10 * Math.sin(710 * r + Math.cos(168 * r)) + .08 * Math.sin(1477 * r);
  return clamp(envelope * striation * (1 - .88 * zone(1.598, 1.613, .002))
    * (1 - .94 * zone(2.136, 2.154, .002)) * (1 - .79 * zone(1.807, 1.812, .001)), 0, depthLimit);
}

// Direct beam only; homogeneous infinitesimal sheet, no multiple scattering.
// In-plane rays use the grazing limit (a true gap is always transparent).
export function transmission(r, elevation) {
  const tau = depth(r);
  return tau === 0 ? 1 : Math.exp(-tau / Math.max(1e-6, Math.abs(Math.sin(elevation * deg))));
}

// Independent experiments, not positions along an ephemeris. Offsets are in
// projected planet radii before camera roll.
export const views = [
  ['双向投影', '看云顶的细窄环影，再看行星投向右上方的暗影。', 22, 12, -54, 17, 1, -.12, 0, 1.73],
  ['掠过环面', '把光源调低，看看宽阔的环影怎样收成一根细线。', 3, 2, 61, -6, 1.36, .28, 0, 2.04],
  ['北极俯瞰', '沿着背光方向寻找行星投在环上的楔形阴影。', 73, 12, 62, -29, .75, -.12, 0, 1.39],
  ['云上日食', '恒星移到环下，浓密的主环在北半球投下暗带。', 18, -24, -25, 29, 2.22, -.37, .29, 1.82],
  ['透光环隙', '从主环移向外环，比较暗隙与两侧的直射透光率。', 47, 34, 15, -27, 2.64, 1.63, -.14, 1.94],
  ['背光尘幕', '行星挡住了大半光线，薄环却因前向散射而更醒目。', 9, -10, 174, 38, 1.08, 0, 0, 2.35],
  ['南极仰望', '从未被照亮的一侧看环，稀薄的外带比致密主环更透光。', -52, 24, -83, -34, 1.35, .28, .12, 2.28],
  ['淡金涡流', '追踪浅色云带弯折的地方。这里是高空云层，不是地表。', 28, 33, -30, -12, 3.35, -.16, -.09, 1.59],
].map(([title, caption, latitude, light, azimuth, roll, zoom, x, y, radius]) =>
  Object.freeze({ title, caption, latitude, light, azimuth, roll, zoom, x, y, radius }));
Object.freeze(views);
