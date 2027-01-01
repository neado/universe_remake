// Notus is fictional. Modelled *direct* transmission of a uniform circular
// aperture, not an estimate of the moon's actual brightness or an ephemeris.
// The instrument and its graph share a linear, byte-quantized transmission
// texture. This keeps narrow gaps in phase even on GPUs with different trig.
export const ELEVATION = 12 * Math.PI / 180;
const R_MAX = 3, SIZE = 2048;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const ringTransmission = Uint8Array.from({length: SIZE}, (_, i) => {
  const r = (i + .5) * R_MAX / SIZE;
  const belts = smooth(1.25, 1.34, r) * (1 - smooth(2.82, 2.855, r));
  const core = .06 + .32 * smooth(1.38, 1.80, r) * (1 - smooth(2.3, 2.79, r));
  const gap = smooth(.05, .095, Math.abs(r - 2.10)) * (.22 + .78 * smooth(.01, .045, Math.abs(r - 1.53)));
  const waves = 1 + .24 * Math.sin(112*r) + .18 * Math.sin(51*r) + .12 * Math.sin(187*r);
  return Math.round(255 * Math.exp(-belts * core * gap * waves / Math.sin(ELEVATION)));
});

// Aperture and projected parent follow precisely the same q-space convention
// as the optical shader. East and north here are screen axes, not sky angles.
export function sightline(moonX, moonY, moonR, narrow) {
  return {
    aperture: [moonX - .215*moonR, moonY - .415*moonR, .047*moonR],
    xScale: 1 - .24 * narrow,
  };
}

export function parentAt(geometry, t) {
  const u = t - .5;
  return [(-.70 + .29*u) * geometry.xScale, -.20 + .43*u, .56];
}

export function transmissionAt(parent, x, y) {
  const px = (x - parent[0]) / parent[2], py = (y - parent[1]) / parent[2];
  const across = -.09 * px + .996 * py;
  if (across >= 0) return 1; // Far side is behind the moon.
  const r = Math.hypot(.996*px + .09*py, across / Math.sin(ELEVATION));
  const idx = r * SIZE / R_MAX - .5;
  const i = Math.floor(idx);
  if (i < 0 || i >= SIZE-1) return 1;
  const a = ringTransmission[i], b = ringTransmission[i+1];
  return (a + (idx - i) * (b - a)) / 255;
}

// Fixed-area quadrature on the projected aperture. Recompute once per layout,
// not per slider tick, exposure change, rotation, or switched comparison.
export function scan(geometry) {
  const [x,y,r] = geometry.aperture;
  const points = [];
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      if (i*i + j*j <= 36) points.push([x + i*r/6, y + j*r/6]);
    }
  }
  return Array.from({ length: 101 }, (_, index) => {
    const parent = parentAt(geometry, index / 100);
    let sum = 0;
    for (const [u,v] of points) sum += transmissionAt(parent, u, v);
    return sum / points.length;
  });
}
