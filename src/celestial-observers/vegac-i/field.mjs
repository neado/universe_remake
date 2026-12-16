// Projected hemisphere of the fictional moon; x right, y down. No catalog radius in km.
export const ID = 'vegac-i';
export const ROUTE = 'atlas-orbit:' + ID;
export const DESTINATION = 'moon:vega:' + ID;
export const SURFACE = Object.freeze({ emissivity: 0.95, irradiance: 1361 * 40.1 / (1520000000 / 149597870.7) ** 2 });
export const SIGMA = 5.670374419e-8;
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const views = Object.freeze([
  { name: '远轨全貌', x: 0, y: 0, zoom: 1, light: -43, mark: [-0.21, -0.17], note: '从亮坑向外追踪放射纹。点取月面，比较明暗两侧。' },
  { name: '霜冠坑', x: -0.21, y: -0.17, zoom: 2.78, light: -62, mark: [-0.21, -0.17], note: '看坑缘向外伸出的亮纹。切到反照率，检查亮纹是否还在。' },
  { name: '暗原盆地', x: 0.45, y: 0.26, zoom: 2.15, light: 68, mark: [0.42, 0.3], note: '暗原与亮纹的反照率不同。试着把两处换算到相同入射角。' },
  { name: '西缘高地', x: -0.67, y: 0.35, zoom: 1.84, light: 27, mark: [-0.64, 0.34], note: '西缘已近暮色。转动光向，分辨地形暗部和未受光区。' },
]);

export function sun(angle) {
  const r = angle * Math.PI / 180;
  return { x: Math.sin(r), z: Math.cos(r) };
}

export function temperature(albedo, incidence) {
  if (incidence <= 0) return null; // this toy model has no nightside solution
  const q = SURFACE.irradiance * (1 - clamp(albedo)) * clamp(incidence);
  return Math.sqrt(Math.sqrt(q / (SIGMA * SURFACE.emissivity)));
}

export function compareAtSameLight(a, b) {
  // Standard incidence: normal to the local horizontal plane, identical for both samples.
  return temperature(b, 1) - temperature(a, 1);
}

export function read(field, x, y, angle) {
  const z2 = 1 - x * x - y * y;
  if (!(z2 >= 0)) return null;
  const { size, albedo } = field;
  const px = clamp(Math.floor((x + 1) * size / 2), 0, size - 1);
  const py = clamp(Math.floor((y + 1) * size / 2), 0, size - 1);
  const a = albedo[py * size + px];
  const s = sun(angle);
  const mu = clamp(x * s.x + Math.sqrt(z2) * s.z);
  return { x, y, a, mu, kelvin: temperature(a, mu) };
}

// Deterministic value noise, including a repeatable finite lookup for fine ejecta.
function random(seed) {
  let state = seed;
  return () => ((state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296);
}
function makeNoise() {
  const rand = random(53109);
  const a = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x - i, v = y - j;
    u *= u * (3 - 2 * u); v *= v * (3 - 2 * v);
    const l = i & 255, r = (i + 1) & 255, b = (j & 255) << 8, t = ((j + 1) & 255) << 8;
    return (a[l + b] * (1 - u) + a[r + b] * u) * (1 - v) +
      (a[l + t] * (1 - u) + a[r + t] * u) * v;
  };
}

// A fixed, repeatable orthographic map. Landmarks and ray directions are artistic,
// never treated as observations of an actual Vega moon. Height is visually enhanced.
export function* prepareField(size = 1280) {
  const n = makeNoise(), rng = random(26111), count = size * size;
  const albedo = new Float32Array(count), height = new Float32Array(count);
  const z = new Float32Array(count);
  const half = size / 2, inv = 1 / half;
  for (let j = 0; j < size; j++) {
    if (j % 48 === 0) yield;
    const y = (j + 0.5) * inv - 1;
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) * inv - 1, k = i + j * size;
      const z2 = 1 - x * x - y * y;
      if (z2 < -0.015) continue;
      z[k] = Math.sqrt(Math.max(0, z2));
      const u = x + n(5 * x, 5 * y) * 0.095, v = y + n(5 * y, 3 * x) * 0.092;
      const drift = n(u * 3, v * 3) + 0.52 * n(8 * u, 8 * v);
      const dust = n(x * 45, y * 45) + 0.6 * n(x * 100, y * 100) + 0.4 * n(x * 220, y * 220);
      const grit = n(x * 445, y * 445) + 0.7 * n(x * 833, y * 833);
      const plate = n(u * 16, v * 17) + dust * 0.52;
      const basin = clamp(1 - ((u - 0.45) ** 2 * 6 + (v - 0.26) ** 2 * 10) + plate * 0.18);
      // Sinuous grooves crossing the older plains.
      const band = y + 0.48 * x - 0.23 * Math.sin(3 * x - 0.7) + 0.032 * plate;
      const ridge = clamp(1 - Math.abs(band - 0.32) * 5) * Math.sin(208 * band + drift * 4);
      albedo[k] = 0.49 + 0.27 * drift + 0.14 * plate + 0.056 * grit - 0.22 * basin + 0.044 * ridge;
      height[k] = 0.013 * drift + 0.007 * plate + 0.0019 * grit + 0.0018 * ridge - 0.008 * basin;
    }
  }

  function stamp(cx, cy, radius, fresh) {
    const extent = fresh ? radius * 8 : radius * 1.7;
    const minI = Math.max(0, Math.floor((cx + 1 - extent) * half));
    const minJ = Math.max(0, Math.floor((cy + 1 - extent) * half));
    const maxI = Math.min(size, Math.ceil((cx + 1 + extent) * half));
    const maxJ = Math.min(size, Math.ceil((cy + 1 + extent) * half));
    const tilt = cx * cx + cy * cy;
    const squash = 1 / Math.sqrt(Math.max(0.18, 1 - tilt));
    const slope = (squash - 1) / Math.max(0.001, tilt);
    for (let j = minJ; j < maxJ; j++) {
      for (let i = minI; i < maxI; i++) {
        const k = i + j * size;
        if (!z[k]) continue;
        const x = ((i + 0.5) * inv - 1 - cx) / radius, y = ((j + 0.5) * inv - 1 - cy) / radius;
        const offset = slope * (x * cx + y * cy);
        const dx = x + cx * offset, dy = y + cy * offset;
        let r = Math.sqrt(dx * dx + dy * dy);
        if (r > (fresh ? 8 : 1.7)) continue;
        const irregularity = n(x * 4, y * 4) * 0.074 + n(x * 11, y * 11) * 0.028;
        r += irregularity;
        // Broad floor, raised scalloped rim, outer apron and occasional central peak.
        const rim = clamp(1 - Math.abs(r - 1) * (r < 1 ? 5 : 3.5));
        const bowl = clamp((0.97 - r) * 2.4);
        const peak = radius > 0.035 ? clamp(1 - r * 3.5) : 0;
        height[k] += radius * (0.082 * rim ** 2 - 0.118 * bowl + 0.079 * peak);
        albedo[k] += 0.09 * rim - 0.046 * bowl;
        if (fresh) {
          const theta = Math.atan2(dy, dx) + Math.PI;
          const a = theta * 128 / Math.PI;
          const scatter = n(a * 0.20, 35) * 0.76 + n(a, 0) * 0.67 +
            0.48 * n(a * 4, r * 0.7) + n(x * 24, y * 24) * 0.26;
          const streaks = clamp(0.22 + 1.8 * scatter + 0.18 * n(x * 5, y * 5));
          const rays = (clamp(1 - r / 8) ** 1.6) * streaks;
          const halo = clamp(1.8 - Math.abs(r - 1) * 1.5);
          const ice = clamp((0.83 * halo + 1.04 * rays) * (1 - 0.65 * bowl));
          albedo[k] += (0.9 - albedo[k]) * ice;
        }
      }
    }
  }

  for (let i = 0; i < 2200; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * 0.99;
    stamp(Math.cos(a) * r, Math.sin(a) * r, 0.0024 + 0.037 * rng() ** 10, false);
  }
  stamp(0.47, 0.23, 0.155, false);
  stamp(-0.68, 0.34, 0.102, false);
  yield;
  stamp(-0.21, -0.17, 0.095, true);
  for (let i = 0; i < count; i++) albedo[i] = clamp(albedo[i], 0.12, 0.90);
  return { size, albedo, height, z };
}
