import { clamp, DEG, tracers, wrap } from './model.js';

// The atmosphere is painted once on a periodic longitude chart. Distorting the chart
// rather than screen pixels makes the same filaments visible from different viewpoints.
const W = 2048, H = W / 2;
export function sequence(seed) {
  let n = seed >>> 0;
  return () => ((n = Math.imul(1664525, n) + 1013904223 >>> 0) / 4294967296);
}

const random = sequence(11477);
const grid = Float32Array.from({length: 65536}, () => 2 * random() - 1);
export function noise(x, y, repeat = 256) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const a = ix & (repeat - 1), b = (ix + 1) & (repeat - 1);
  const c = (iy & 255) << 8, d = ((iy + 1) & 255) << 8;
  const u = x - ix, v = y - iy;
  const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  const top = grid[c + a] * (1 - s) + grid[c + b] * s;
  return top * (1 - t) + (grid[d + a] * (1 - s) + grid[d + b] * s) * t;
}

function lace(x, y, layers) {
  let gain = .58, sum = 0;
  for (let i = 0, n = 8; i < layers; i++, n *= 2) {
    sum += noise(x * n, y * n, Math.min(256, n)) * gain;
    gain *= .58;
  }
  return sum;
}

const storms = [...tracers];
for (let i = 0; i < 64; i++) {
  const lon = random() * 360 - 180, lat = random() * 145 - 72;
  if (tracers.some(t => Math.hypot(t.lon - lon, t.lat - lat) < t.width * 1.22)) continue;
  storms.push({ lon, lat, width: 2 + random() ** 2 * 8, turn: (random() - .5) * 8 });
}

function stormField(lon, lat, zones) {
  let x = lon, y = lat, eye = 0, spiral = 0, shear = 0;
  for (const s of zones) {
    const polarScale = Math.cos(s.lat * DEG);
    const a = wrap(lon - s.lon) * polarScale / s.width, b = (lat - s.lat) / s.width;
    const r2 = a * a + b * b;
    if (r2 > 5) continue;
    const r = Math.sqrt(r2);
    const angle = s.turn * Math.exp(-r2 * 1.4);
    const u = Math.sin(angle), v = Math.cos(angle);
    x += (a * (v - 1) - b * u) * s.width / polarScale;
    y += (b * (v - 1) + a * u) * s.width;
    if (s.width > 11) {
      shear = Math.max(shear, Math.abs(angle) * r2 * .61);
      const phase = 17 * r + Math.atan2(b, a) * 2 + angle * .6;
      spiral += Math.exp(-r2 * 1.9) * (.16 + .21 * Math.cos(phase));
      eye += .91 * Math.exp(-r2 * 70);
    }
  }
  const polar = clamp((89.9 - Math.abs(lat)) * .08);
  // Break up the fastest spiral folds before resampling them onto the pixel grid.
  const convection = noise(lon * 64 / 360,lat * .23,64);
  const wisps = noise(lon * 128 / 360 + convection * .7,lat * .6,128);
  const shiver = noise(lon * 256 / 360 + wisps * .8,lat * 1.35,256);
  const long = (x + convection * shear * .66) / 360;
  const north = (y + (.71 * convection + .24 * wisps) * shear) / 360;
  const warp = lace(long + 3.71, north * 1.6, 5);
  const curl = lace(long - .18, north * 2.9 + .042 * warp, 6);
  const dx = long + .047 * warp - .033 * curl;
  const dy = north + .027 * warp + .018 * curl;
  const plume = lace(dx, 3.5 * dy, 7);
  const front = dy + .015 * plume;
  const streaks = lace(dx + .11, front * 10, 6);
  const bands = .09 * Math.sin(front * 85) + .07 * Math.sin(front * 191);
  const comb = Math.abs(Math.sin(front * 312 + streaks * 3));
  const grain = .028 * shiver + .041 * wisps + .06 * convection;
  const flow = .47 + .37 * plume + (.25 - .11 * shear) * streaks + .21 * curl
    + bands + (.083 - .046 * shear) * comb + grain + spiral - eye;
  const pole = .52 + .17 * Math.cos(lat * .85);
  return clamp(pole + polar * (flow - pole));
}

export function* bakeRows() {
  const cloud = new Uint8ClampedArray(W * H);
  for (let j = 0; j < H; j++) {
    const lat = 90 - 180 * j / (H - 1);
    const zones = storms.filter(s => Math.abs(lat - s.lat) < s.width * 2.24);
    for (let i = 0; i < W; i++) cloud[i + j * W] = 255 * stormField(i * 360 / W - 180, lat, zones);
    if (j % 8 === 7) yield (j + 1) / H;
  }
  return cloud;
}

// Bilinear interpolation wraps longitude but clamps the two pole rows.
export function sample(cloud, lon, lat) {
  const x = (lon + 180) * (W / 360);
  const y = clamp((90 - lat) * ((H - 1) / 180), 0, H - 1);
  const ix = Math.floor(x), iy = Math.floor(y);
  const i = ix & (W - 1), k = (ix + 1) & (W - 1), j = iy * W, l = Math.min(H - 1, iy + 1) * W;
  const s = x - ix, t = y - iy;
  return (cloud[j + i] * (1 - s) + cloud[j + k] * s) * (1 - t)
    + (cloud[l + i] * (1 - s) + cloud[l + k] * s) * t;
}
