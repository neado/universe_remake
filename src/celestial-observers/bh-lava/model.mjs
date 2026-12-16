// Projected pixels are fractions of an unresolved patch, not thermometers.
export const observerId = 'bh-lava';
export const routes = Object.freeze(['deep-approach:bh-lava']);
export const cold = 360, hot = 1470;
export const bands = [1.6, 4.8];
export const clamp = a => Math.max(0, Math.min(1, a));

// Spectral radiance per micrometre in W m⁻² sr⁻¹ µm⁻¹, λ entered in µm.
const c1 = 1.191042972e8, c2 = 14387.76877;
export const planck = (lambda, temp) => c1 / (lambda ** 5 * Math.expm1(c2 / (lambda * temp)));
export const brightness = (lambda, L) => c2 / (lambda * Math.log1p(c1 / (lambda ** 5 * L)));
export function measure(fraction) {
  if (!(fraction >= 0 && fraction <= 1)) throw new RangeError('Out of range hot area');
  return bands.map(lambda => {
    const L = planck(lambda, hot) * fraction + planck(lambda, cold) * (1 - fraction);
    return { lambda, L, T:brightness(lambda, L) };
  });
}

// Equal projected area weighting, omitting sky pixels at the limb.
export function sample({field,width,height}, x, y, radius) {
  let sum = 0, count = 0;
  for (let j = Math.max(0, Math.ceil(y-radius)); j <= Math.min(y+radius,height-1); ++j) {
    const dx = Math.sqrt(Math.max(0,radius*radius - (j-y)**2));
    for (let i = Math.max(0,Math.ceil(x-dx)); i <= Math.min(x+dx,width-1); ++i) {
      const f = field[j*width + i];
      if (f >= 0) { sum += f; ++count; }
    }
  }
  if (!count) return null;
  const fraction = sum/count;
  return { fraction, count, bands:measure(fraction) };
}

// Orthographic plate coordinates in units of the imaginary projected radius.
export const stations = [
  {name:'星影', en:'ECLIPSE',    x:0,     y:0,     zoom:1},
  {name:'北缘', en:'NORTH RIM',  x:-.21,  y:-.818, zoom:2.65},
  {name:'断谷', en:'SHEAR ZONE', x:-.161, y:-.079, zoom:3.8},
  {name:'环湖', en:'PATERA',     x:.278,  y:-.158, zoom:5.9},
  {name:'叠陷', en:'TWIN VENTS', x:-.38,  y:.311,  zoom:6.2},
  {name:'裂口', en:'BREACH',     x:.376,  y:-.095, zoom:15},
  {name:'西盾', en:'WEST FLANK', x:-.69, y:-.301, zoom:4.2},
  {name:'东弧', en:'EAST ARC', x:.638, y:.297, zoom:2.85},
];
