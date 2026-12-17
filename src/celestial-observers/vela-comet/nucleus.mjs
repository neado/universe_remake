// All positions in the comet's co-moving frame. The spin axis is the x axis.
// Longitudes wrap; all features and ejecta sources live on this same surface.
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
export const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
export const scale = (a, k) => a.map((v) => v * k);
export const unit = (a) => scale(a, 1 / (Math.hypot(...a) || 1));
export const rnd = (seed) => () =>
  ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
const { sin, cos, sqrt, abs, exp, floor, min, max, PI } = Math;
const mix = (a, b, t) => a + t * (b - a);
const ease = (t) => t * t * (3 - 2 * t);
const gate = (t) => ease(max(0, min(1, t)));
const roll = rnd(0x51e7);
const lattice = Float32Array.from({ length: 65536 }, () => roll() - 0.5);
function noise(x, y, z) {
  const i = floor(x),
    j = floor(y),
    k = floor(z),
    a = ease(x - i),
    b = ease(y - j),
    c = ease(z - k);
  const o = i + j * 149 + k * 833;
  const row = (p) => mix(lattice[p & 65535], lattice[(p + 1) & 65535], a);
  return mix(mix(row(o), row(o + 149), b), mix(row(o + 833), row(o + 982), b), c);
}
// Depressions in the active wall. Axial coordinate, longitude, radius, depth.
const pits = [
  [0.35, 1.48, 0.19, 0.145],
  [0.51, 1.62, 0.054, 0.066],
  [0.16, 1.3, 0.084, 0.065],
  [-0.58, 1.78, 0.155, 0.095],
  [-0.76, 0.8, 0.1, 0.07],
  [-0.07, 0.33, 0.095, 0.094],
  [0.36, -1.52, 0.22, 0.17],
  [0.74, -0.85, 0.14, 0.08],
  [-0.45, 2.95, 0.12, 0.125],
].map(([a, t, r, d]) => [a, cos(t), sin(t), 1 / (r * r), d]);

export function surface(x, t) {
  const r = sqrt(max(0, 1 - x * x)),
    c = cos(t),
    s = sin(t),
    y = c * r,
    z = s * r;
  const n = noise(3 * x + 5, 2 * y, 2 * z);
  const f = noise(8 * x, 6 * y, 5 * z);
  const w = x + 0.15 * y - 0.092 * z + 0.18 * n;
  // A split, oblique contact, a fractured mesa and a collapsed shoulder.
  let h = 1 - 0.46 * exp(-((w + 0.16) ** 2) * 23) + 0.12 * x + 0.21 * n + 0.083 * f;
  h -= 0.12 * gate((0.23 - z + 0.1 * f) * 10) * gate((x - 0.32) * 24);
  h += 0.09 * gate((y + 0.27 * x + 0.2 * f - 0.23) * 26);
  h += 0.058 * gate((w + 0.29 - 0.05 * f) * 88) - 0.038 * gate((w - 0.35 - 0.1 * f) * 72);
  for (const [u, a, b, ir, d] of pits) {
    const q = ir * ((x - u) ** 2 * 2.35 + r * ((c - a) ** 2 + (s - b) ** 2) * 0.51);
    if (q < 2.1) h += d * r * (0.21 * gate((1.64 - q) * 2.2) - 1.34 * gate((1 - q) * 2.9));
  }
  let lo = 0,
    amp = 0.109;
  for (let q = 12; q < 430; q *= 2.07) {
    const v = noise(q * x * 0.92 + 11, q * (0.69 * y - 0.28 * z + 0.1 * x), q * z * 0.77);
    lo += amp * (0.205 - abs(v + 0.04));
    amp *= 0.61;
  }
  const bed = 10 * (y * 0.59 + x * 0.47 - z * 0.22 + 0.21 * n + 0.08 * f);
  const layer = bed + 0.76 * lo;
  h += lo + 0.029 * (gate((layer - floor(layer) - 0.46) * 8) - (layer - floor(layer)));
  const p = 1.49 * x + (0.22 * z + 0.1 * y) * h + 0.067 * n + 0.023 * f + 0.36 * lo * x;
  return [
    p,
    0.83 * y * h - 0.35 * x + 0.14 * n - 0.11 * z,
    0.77 * z * h + 0.09 * y + 0.15 * n + 0.06 * f,
  ];
}
export const exhaust = [
  { x: -0.115, t: 0.29, dir: unit([-0.34, 1, 0.33]), len: 3.1, power: 1 },
  { x: 0.345, t: 1.335, dir: unit([-0.52, 0.52, 1]), len: 1.72, power: 0.58 },
  { x: -0.78, t: 1.02, dir: unit([-1, 0.43, 0.28]), len: 2.12, power: 0.66 },
  { x: 0.46, t: -1.44, dir: unit([0.06, 0.52, -1]), len: 2.48, power: 0.8 },
  { x: -0.45, t: 2.93, dir: unit([-0.32, -1, 0.24]), len: 1.79, power: 0.41 },
].map((v) => ({ ...v, point: surface(v.x, v.t) }));
export const wind = unit([1, -0.34, -0.375]);
export const sun = scale(wind, -1);
export const transverse = unit(cross(wind, [0.19, 0.38, 1]));
export const normal = unit(cross(wind, transverse));
export function stream(t, dust, bend = 1) {
  const offset = dust ? (t * 0.149 + t * t * 0.04) * bend : 0.041 * sin(t * 1.7) * min(t, 2);
  const twist = dust ? 0.28 * offset : 0.05 * t + 0.058 * sin(t * 3.42);
  return add(add(scale(wind, t), transverse, offset), normal, twist);
}
export function frame(yaw, pitch, tilt) {
  const side = [cos(yaw), 0, -sin(yaw)],
    toward = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)];
  const up = cross(toward, side),
    r = add(scale(side, cos(tilt)), up, -sin(tilt));
  return [r, cross(toward, r), toward];
}
export function rocks() {
  const roll = rnd(0x9ce4),
    rings = 278,
    arcs = 422;
  const pos = [],
    index = [],
    normals = [],
    tone = [];
  const idx = (x, j) => x * arcs + ((j + arcs) % arcs);
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j < arcs; j++) {
      pos.push(surface(-cos((i * PI) / rings), (j * 2 * PI) / arcs));
      tone.push(1);
      if (i > 0)
        index.push(
          idx(i - 1, j),
          idx(i - 1, j + 1),
          idx(i, j),
          idx(i, j + 1),
          idx(i, j),
          idx(i - 1, j + 1),
        );
    }
  for (let i = 0; i <= rings; i++)
    for (let j = 0; j < arcs; j++) {
      const a = add(pos[idx(min(rings, i + 1), j)], pos[idx(max(0, i - 1), j)], -1);
      const ring = max(1, min(rings - 1, i)),
        b = add(pos[idx(ring, j + 1)], pos[idx(ring, j - 1)], -1);
      normals.push(unit(cross(b, a)));
    }
  // Angular talus: varied sizes clustered in fields. Separate vertices preserve facet edges.
  for (let i = 0; i < 5600; i++) {
    const ix = floor((0.1 + 0.8 * roll()) * rings) * arcs + floor(roll() * arcs);
    const p = pos[ix],
      n = normals[ix],
      r = 0.002 + 0.022 * roll() ** 5 * (1.12 + noise(...scale(p, 4)));
    const anchor = add(p, n, -0.19 * r),
      u = unit(cross(n, [0.45, 0.6, 0.7])),
      v = cross(n, u);
    const crown = add(add(anchor, n, (0.51 + roll() * 0.74) * r), v, 0.35 * r * roll());
    const disc = [],
      a0 = roll() * PI;
    for (let j = 0; j < 5; j++) {
      const a = a0 + j * PI * 0.4;
      disc.push(add(add(anchor, u, r * (0.6 + roll()) * cos(a)), v, 0.83 * r * sin(a)));
    }
    const value = 0.47 + 0.83 * roll();
    for (let j = 0; j < 5; j++) {
      const a = disc[j],
        b = disc[(j + 1) % 5],
        face = unit(cross(add(a, crown, -1), add(b, crown, -1)));
      const k = pos.length;
      index.push(k, k + 1, k + 2);
      pos.push(crown, a, b);
      normals.push(face, face, face);
      tone.push(value, value, value);
    }
  }
  const attr = new Float32Array(pos.length * 7);
  pos.forEach((p, i) => {
    attr.set(p, 7 * i);
    attr.set(normals[i], 7 * i + 3);
    attr[7 * i + 6] = tone[i];
  });
  return { attr, index: new Uint32Array(index) };
}

// Periodic, deterministic noise atlas for regolith and wind-sheared filaments.
export function noiseTile(size = 512) {
  const roll = rnd(5632),
    buf = new Float32Array(size * size),
    bytes = new Uint8Array(size * size * 4);
  for (let n = 8; n <= size; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, () => roll() - 0.5);
    for (let y = 0; y < size; y++) {
      const j = (y * n) / size,
        v = ease(j % 1),
        a = floor(j) * n,
        b = (a + n) % (n * n);
      for (let x = 0; x < size; x++) {
        const i = (x * n) / size,
          u = ease(i % 1),
          l = floor(i),
          r = (l + 1) % n,
          k = y * size + x;
        const h = mix(mix(grid[a + l], grid[a + r], u), mix(grid[b + l], grid[b + r], u), v);
        buf[k] += h * (8 / n) ** 0.62;
        if (n === 32) bytes[4 * k + 2] = max(0, min(255, 128 + buf[k] * 141));
        if (n === size) {
          bytes[4 * k] = max(0, min(255, 128 + buf[k] * 144));
          bytes[4 * k + 1] = max(0, min(255, 128 + (buf[k] - (bytes[4 * k + 2] - 128) / 141) * 548));
          bytes[4 * k + 3] = roll() * 255;
        }
      }
    }
  }
  return bytes;
}
