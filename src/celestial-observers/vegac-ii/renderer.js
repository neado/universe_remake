import { clamp, ease, normalDepth, projection } from './optics.js';

// CPU, event-driven renderer: a single reusable raster per camera geometry.
// No shared Three context, external textures, network, or perpetual render loop.
function seeded(initial) {
  let a = initial;
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const random = seeded(0x98b2bc);
const map = Float32Array.from({ length: 256 * 256 }, () => random() - 0.5);
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = (j & 255) << 8, b = ((j + 1) & 255) << 8, l = i & 255, r = (i + 1) & 255;
  x -= i; y -= j;
  x *= x * (3 - 2 * x); y *= y * (3 - 2 * y);
  return ((1 - x) * map[a + l] + x * map[a + r]) * (1 - y)
    + ((1 - x) * map[b + l] + x * map[b + r]) * y;
}
function fbm(x, y) {
  return noise(x, y) + 0.51 * noise(2.03 * x - 17, y * 2.07)
    + 0.28 * noise(x * 4.13, y * 4.22 - 82) + 0.17 * noise(8.3 * x, 8.6 * y)
    + 0.09 * noise(17 * x, 17 * y) + 0.041 * noise(34 * x, 35 * y);
}

function halo(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function sky(ctx, w, h, lens) {
  const rand = seeded(667 + lens);
  const pw = Math.ceil(w / 3), ph = Math.ceil(h / 3);
  const layer = document.createElement('canvas');
  layer.width = pw; layer.height = ph;
  const c = layer.getContext('2d');
  const tile = c.createImageData(pw, ph);
  for (let y = 0, p = 0; y < ph; y++) for (let x = 0; x < pw; x++, p += 4) {
    const u = x / pw, v = y / ph;
    const f = fbm(4.2 * u + lens * 7, v * 4.8);
    const g = fbm(13 * u + f, v * 13 + f);
    const dust = Math.exp(-13 * (v - 0.94 + u * 0.65 + f * 0.25) ** 2)
      * Math.max(0, (f + 0.66 + g * 0.36)) ** 2;
    const gas = Math.exp(-((u - 0.61) ** 2 * 8 + (v - 0.65) ** 2 * 6));
    tile.data[p] = 3 + gas * 7 + dust * 16;
    tile.data[p + 1] = 7 + gas * 16 + dust * 11;
    tile.data[p + 2] = 16 + gas * 28 + dust * 18;
    tile.data[p + 3] = 255;
  }
  c.putImageData(tile, 0, 0);
  ctx.drawImage(layer, 0, 0, w, h);
  const colors = ['#b9d6ff', '#ffffff', '#ffcba4', '#83b6ec'];
  for (let i = 0; i < w * h / 390; i++) {
    const x = rand() * w, y = rand() * h, t = rand() ** 8;
    const r = 0.35 + t * 1.15;
    ctx.globalAlpha = 0.3 + 0.68 * rand();
    if (t > 0.94) halo(ctx, x, y, r * 5.3, '#89c8ff59');
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
}

// Orthographic slab; +z points to the observer and +y down the unrolled image.
// The same tilted plane determines cloud latitude, occultation and ring order.
function disk(ctx, w, h, camera) {
  const { x: cx, y: cy, radius: R, cos, sin, mu } = camera;
  const k = Math.sqrt(1 - mu ** 2);
  const sx = -0.84, sy = -0.49, sz = Math.sqrt(1 - sx * sx - sy * sy);
  const lightDotPole = -k * sy + mu * sz;
  const image = ctx.getImageData(0, 0, w, h), pixels = image.data;
  const line = Math.abs(mu);
  const inv = 1 / R, edge = 2.46 * R;
  const rand = seeded(5733);
  for (let y = Math.max(0, Math.floor(cy - edge)); y < Math.min(h, cy + edge); y++) {
    for (let x = Math.max(0, Math.floor(cx - edge)); x < Math.min(w, cx + edge); x++) {
      const u = ((x - cx) * cos + (y - cy) * sin) * inv;
      const v = (-(x - cx) * sin + (y - cy) * cos) * inv;
      const rr = u * u + v * v, j = (y * w + x) * 4;
      const rin = v / mu, rz = rin * k;
      const r = Math.sqrt(u * u + rin * rin);
      let red = pixels[j], green = pixels[j + 1], blue = pixels[j + 2];
      if (rr <= 1) {
        const z = Math.sqrt(1 - rr), lat = -v * k + mu * z;
        const ndl = sx * u + sy * v + sz * z;
        let light = Math.max(0, ndl) ** 0.68;
        const cloud = fbm(u * 4 + z, 14 * lat + u * 0.26);
        const streak = lat + 0.019 * cloud + 0.005 * fbm(19 * u, 21 * v);
        const jet = 0.13 * Math.sin(18 * streak) + 0.08 * Math.sin(49 * streak)
          + 0.048 * Math.cos(154 * streak + cloud * 5) + 0.03 * Math.sin(297 * streak);
        const plume = fbm(11 * u, 89 * streak) * 0.14 + fbm(32 * u, 239 * streak) * 0.053;
        const polar = ease(0.49, 0.99, Math.abs(streak));
        const albedo = 0.9 + jet + plume;
        // Project the surface point back towards the illuminator; the ray
        // can intersect the ring on its way out, dimming the illuminated face.
        const t = -lat / lightDotPole;
        if (t > 0 && light > 0 && Math.abs(lightDotPole) > 0.001) {
          const sr = Math.sqrt((u + t * sx) ** 2 + (v + t * sy) ** 2 + (z + t * sz) ** 2);
          light *= 0.14 + 0.86 * Math.exp(-normalDepth(sr) / Math.abs(lightDotPole));
        }
        const rim = (1 - z) ** 4 * (0.28 + 0.72 * ease(-0.44, 0.58, ndl));
        const ambient = 0.25 + 0.75 * albedo;
        red = 4 + ambient * 3 + (70 + 43 * polar + 86 * (albedo - 0.66)) * light + 103 * rim;
        green = 11 + ambient * 8 + (199 + 22 * polar) * light * albedo + 159 * rim;
        blue = 21 + ambient * 18 + (244 - 31 * polar) * light * albedo + 178 * rim;
      } else if (rr < 1.61) {
        const scatter = Math.exp(-19 * (rr - 1)) * (0.06 + 0.83 * ease(-0.3, 0.89, sx * u + sy * v));
        red += 45 * scatter; green += 122 * scatter; blue += 170 * scatter;
      }
      if (r > 1.16 && r < 2.45 && (rr > 1 || rz > 0)) {
        const depth = normalDepth(r), alpha = 1 - Math.exp(-depth / line);
        const q = u * sx + v * sy + rz * sz;
        const shadow = q < 0 ? ease(0.92, 1.08, r * r - q * q) : 1;
        const ridges = Math.sin(1138 * r + 0.7 * Math.sin(62 * r)) + Math.cos(1915 * r);
        const reflect = (0.12 + 0.88 * shadow) * (0.91 + 0.06 * ridges + 0.14 * (rand() - 0.5));
        const f = ease(1.42, 2.39, r);
        red = red * (1 - alpha) + alpha * reflect * (236 - f * 65);
        green = green * (1 - alpha) + alpha * reflect * (204 + f * 2);
        blue = blue * (1 - alpha) + alpha * reflect * (163 + f * 78);
      }
      pixels[j] = red; pixels[j + 1] = green; pixels[j + 2] = blue;
    }
  }
  ctx.putImageData(image, 0, 0);
}

// Horizontal sweeps of a ridged height field form the dark Vega-M2 shelf.
// Store the nearest silhouette for each column; relief drives both the
// shading and occlusion. This is an illustration, not a topographic map.
function ice(ctx, w, h) {
  const field = ctx.getImageData(0, 0, w, h), data = field.data;
  const rand = seeded(9227);
  const n = Math.ceil(h * 0.67);
  const top = new Int32Array(w).fill(h);
  const last = new Float32Array(w);
  for (let row = n - 1; row >= 0; row--) {
    const dist = row / n, z = 1 - dist;
    let prev = 0;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const a = (u - 0.47) * (3.5 + 5 * z) + 5.8;
      const b = z * (2.2 + 4 * z);
      const fold = fbm(a * 0.79 + 16, b * 0.82);
      const fissure = Math.abs(fbm(a * 1.5, b * 1.25 + fold * 0.88));
      const crack = Math.exp(-Math.abs(fissure - 0.035) * 39);
      const signal = 0.55 * fold + 0.35 * fissure + 0.042 * crack + 0.024 * noise(28 * a, 21 * b);
      const spine = (0.19 + 0.13 * dist) * signal;
      const yf = h * (0.753 + dist ** 1.67 * 0.495 + spine
        - 0.08 * Math.cos(u * 4.1 + 0.2) + 0.055 * (u - 0.4) ** 2);
      const y = Math.floor(yf);
      const dx = yf - prev, dz = last[x] - yf;
      prev = yf;
      last[x] = yf;
      if (y >= h || y >= top[x]) continue;
      const end = top[x];
      top[x] = Math.max(0, y);
      const shade = clamp((0.29 - 1.45 * dx - 0.14 * dz) / Math.sqrt(1 + dx ** 2 + 0.14 * dz ** 2));
      const glint = shade * (1 - crack * 0.46) * (0.78 + 0.13 * fold - 0.24 * dist);
      for (let yy = top[x]; yy < end; yy++) {
        const p = (yy * w + x) * 4, grit = 0.9 + 0.20 * rand();
        data[p] = 5 + (21 * z + 164 * glint) * grit;
        data[p + 1] = 12 + (35 * z + 192 * glint) * grit;
        data[p + 2] = 19 + (53 * z + 198 * glint) * grit;
      }
    }
  }
  ctx.putImageData(field, 0, 0);
}

export function renderField(canvas, { lens, opening, anchor }) {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  const camera = projection(w, h, lens, opening, anchor);
  sky(ctx, w, h, lens);
  disk(ctx, w, h, camera);
  if (lens === 0) ice(ctx, w, h);
  return camera;
}

export function renderStar(canvas, camera, { radius, transmission }) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const [x, y] = camera.place(radius);
  ctx.save(); ctx.translate(x, y);
  ctx.scale(clamp(canvas.width / 1250, 0.77, 1.4), clamp(canvas.width / 1250, 0.77, 1.4));
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.sqrt(transmission);
  halo(ctx, 0, 0, 50, '#ffad525c'); halo(ctx, 0, 0, 18, '#ffde8ed0');
  ctx.fillStyle = '#fff6c9';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -1.25); ctx.lineTo(36 * (i % 2 ? 0.65 : 1), 0);
    ctx.lineTo(0, 1.25); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#f9dba4'; ctx.lineWidth = 1.25; ctx.shadowColor = '#020817'; ctx.shadowBlur = 3;
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) * Math.PI / 2;
    ctx.beginPath(); ctx.arc(0, 0, 28, t - 0.31, t + 0.31); ctx.stroke();
  }
  ctx.restore();
}
