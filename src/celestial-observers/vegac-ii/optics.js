/** Vega-M2 is a fictional catalogue moon. Radii below are in projected Vega c
 * equatorial radii; neither the orbit nor the rings are measured parameters. */
export const target = Object.freeze({
  systemId: 'vega', bodyId: 'vega-c', moonId: 'vegac-ii',
  key: 'moon:vega:vegac-ii', route: 'atlas-orbit:vegac-ii', name: 'Vega-M2',
});
export const limits = Object.freeze({ min: 1.12, max: 2.52, minB: 5, maxB: 65 });
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b));
export function ease(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function band(r, start, end, feather) {
  return ease(start, start + feather, r) * (1 - ease(end - feather, end, r));
}

// Deliberately invented optical depth field. All lenses, the profile and the
// photometer sample this one field; display grit is NOT integrated as signal.
export function normalDepth(r) {
  if (r < 1.165 || r > 2.448) return 0;
  const weave = 1 + 0.12 * Math.sin(138 * r + Math.cos(74 * r))
    + 0.085 * Math.sin(355 * r) + 0.04 * Math.cos(827 * r);
  const base = 0.095 * band(r, 1.165, 1.397, 0.026)
    + 0.42 * band(r, 1.315, 1.358, 0.006)
    + 0.63 * band(r, 1.405, 1.729, 0.012)
    + 0.48 * band(r, 1.546, 1.678, 0.032)
    + 0.019 * band(r, 1.729, 1.837, 0.011)
    + 0.27 * band(r, 1.797, 1.812, 0.003)
    + 0.37 * band(r, 1.828, 2.241, 0.018)
    + 0.19 * band(r, 1.91, 2.037, 0.015)
    + 0.12 * band(r, 2.28, 2.339, 0.011)
    + 0.037 * band(r, 2.362, 2.448, 0.035);
  return base * weave * (1 - 0.91 * band(r, 2.067, 2.102, 0.006))
    * (1 - 0.44 * band(r, 1.484, 1.51, 0.004));
}

export function measure(radius, opening) {
  if (!Number.isFinite(radius) || !Number.isFinite(opening)) throw new TypeError('Expected finite radius and opening');
  if (radius < limits.min || radius > limits.max || Math.abs(opening) < limits.minB
      || Math.abs(opening) > limits.maxB) throw new RangeError('Outside Vega-M2 model domain');
  const depth = normalDepth(radius);
  const mu = Math.abs(Math.sin(opening * Math.PI / 180));
  const transmission = Math.exp(-depth / mu);
  return { radius, opening, depth, transmission };
}

export function describe(r) {
  if (r < 1.165 || r > 2.448) return '环外基线';
  if (r < 1.405) return '内侧尘纱';
  if (r < 1.729) return '厚实主环';
  if (r < 1.828) return r >= 1.797 && r <= 1.812 ? '隙中细环' : '主环间隙';
  if (r < 2.241) return r > 2.067 && r < 2.102 ? '外环狭缝' : '外侧亮带';
  return '远端薄环';
}

// The star crosses the projected major axis: its true sheet radius equals
// its distance from the centre on screen and it never passes behind the disk.
export function projection(width, height, lens, opening, anchor) {
  const roll = [-13, -23, 17, -34][lens] * Math.PI / 180;
  const cos = Math.cos(roll), sin = Math.sin(roll);
  const mu = Math.sin(opening * Math.PI / 180);
  const radius = Math.min(width, height * 1.72) * [0.161, 0.203, 0.365, 1.03][lens];
  const x = lens === 0 ? width * 0.433 : lens === 1 ? width * 0.495 : width * 0.56 - anchor * radius * cos;
  const y = lens === 0 ? height * 0.446 : lens === 1 ? height * 0.50 : height * 0.51 - anchor * radius * sin;
  const place = r => [x + r * radius * cos, y + r * radius * sin];
  return { x, y, cos, sin, radius, mu, place };
}
