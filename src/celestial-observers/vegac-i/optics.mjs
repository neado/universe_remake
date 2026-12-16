import { sun, clamp, temperature, read } from './field.mjs';

function palette(stops) {
  return Uint8ClampedArray.from({ length: 768 }, (_, i) => {
    const u = Math.floor(i / 3) / 255 * (stops.length - 1);
    const j = Math.min(stops.length - 2, Math.floor(u));
    return stops[j][i % 3] * (1 - u + j) + stops[j + 1][i % 3] * (u - j);
  });
}
const thermal = palette([[19, 24, 52], [66, 46, 130], [151, 63, 138], [238, 105, 91], [255, 184, 92], [255, 251, 199]]);
const ice = palette([[18, 17, 50], [39, 53, 97], [24, 133, 152], [94, 215, 201], [238, 255, 211]]);

export function surface(field, channel, angle, output) {
  const s = sun(angle), { size, z, albedo, height } = field;
  const ctx = output.getContext('2d'), image = ctx.createImageData(size, size);
  const rgba = image.data;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = j * size + i, a = albedo[k], depth = z[k];
      if (!depth) continue;
      const x = (i + 0.5) * 2 / size - 1;
      const mu = x * s.x + depth * s.z;
      const dx = (height[k + 1] - height[k - 1]) * size / 4 || 0;
      const dy = (height[k + size] - height[k - size]) * size / 4 || 0;
      const relief = clamp((-dx * s.x + 0.18 * dy) * 0.75, -0.65, 0.65);
      const p = k * 4;
      if (channel === 'visual') {
        const lit = Math.sqrt(clamp(mu + relief * clamp(mu * 6) * depth));
        const glint = clamp(1 - Math.abs(mu)) ** 8 * clamp(mu * 15);
        const luminance = (0.052 + lit * 0.96 + glint * 0.12) * (0.29 + a * 0.95);
        rgba[p] = 4 + 236 * luminance;
        rgba[p + 1] = 9 + 255 * luminance;
        rgba[p + 2] = 18 + 265 * luminance;
      } else {
        const temp = channel === 'heat';
        const v = temp ? temperature(a, mu) : a;
        if (v == null) {
          rgba[p] = 10; rgba[p + 1] = 17; rgba[p + 2] = 33;
        } else {
          const t = Math.round(clamp(temp ? (v - 100) / 210 : (v - 0.12) / 0.78) * 255) * 3;
          const map = temp ? thermal : ice;
          for (let b = 0; b < 3; b++) rgba[p + b] = map[t + b];
        }
      }
      rgba[p + 3] = clamp(depth * depth * size / 3) * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function glow(ctx, x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(2,7,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// Background is a diagrammatic context, not an ephemeris or an image of real Vega.
export function sky(ctx, w, h) {
  let seed = 2532;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.fillStyle = '#020712';
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.74, h * 0.36, w * 0.58, '#103347');
  glow(ctx, w * 0.22, h * 0.6, w * 0.44, '#142239');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < w * h / 140; i++) {
    const x = rnd() * w;
    const v = rnd() + rnd() + rnd() - 1.5;
    const y = (i % 2 ? rnd() : 0.83 - x / w * 0.72 + 0.23 * v) * h;
    const strength = rnd() ** 9;
    ctx.globalAlpha = 0.21 + 0.74 * rnd();
    const r = 0.26 + strength * 0.85;
    ctx.fillStyle = i % 13 === 0 ? '#ffdaac' : '#badbf5';
    ctx.fillRect(x, y, r, r);
    if (strength > 0.985) {
      glow(ctx, x, y, 7, '#609bd788');
      ctx.fillRect(x - 3.5, y, 8, 0.5); ctx.fillRect(x, y - 3.5, 0.5, 8);
    }
  }
  ctx.restore();
}

export function host(ctx, cx, cy, radius) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.29);
  glow(ctx, 0, 0, radius * 2.45, '#46bed136');
  const rings = front => {
    ctx.save();
    ctx.scale(1, 0.24);
    for (let i = 0; i < 280; i++) {
      const r = 1.24 + i / 280 * 1.17;
      if (r > 1.71 && r < 1.82 || r > 2.13 && r < 2.16) continue;
      ctx.strokeStyle = i % 19 < 8 ? '#c3eff3' : '#72bcdf';
      ctx.globalAlpha = (r > 2.19 ? 0.086 : 0.14 + Math.sin(i * 0.11) * 0.08) + Math.sin(i * 12) * 0.04;
      ctx.beginPath(); ctx.arc(0, 0, r * radius, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };
  rings(false);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#35778a';
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  for (let i = 0; i < 260; i++) {
    const t = i / 129 - 1;
    ctx.strokeStyle = i % 17 < 9 ? '#89f6ea' : '#092e56';
    ctx.globalAlpha = 0.10 + 0.06 * Math.sin(t * 38);
    ctx.lineWidth = radius / 60;
    ctx.beginPath();
    ctx.moveTo(-radius, t * radius);
    ctx.bezierCurveTo(-0.4 * radius, (t + 0.12) * radius, 0.2 * radius, (t + 0.12) * radius, radius, (t - 0.04) * radius);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const g = ctx.createRadialGradient(-0.7 * radius, -0.55 * radius, 0, -0.65 * radius, -0.57 * radius, 1.6 * radius);
  g.addColorStop(0, '#d9ffffd1'); g.addColorStop(0.34, '#55e4f444');
  g.addColorStop(0.62, '#03172ecc'); g.addColorStop(0.92, '#030d1efc');
  ctx.fillStyle = g; ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  rings(true);
  ctx.restore();
}

export function projection(w, h, view) {
  const narrow = w < 720;
  const base = narrow ? Math.min(w * 0.435, h * 0.222) : Math.min(w * 0.248, h * 0.35);
  const r = base * view.zoom;
  return { r, cx: w * (narrow ? 0.5 : 0.445) - view.x * r, cy: h * (narrow ? 0.36 : 0.46) - view.y * r };
}

export function trace(ctx, field, { x, y, angle }, w, h) {
  ctx.clearRect(0, 0, w, h);
  const half = Math.sqrt(1 - y * y);
  ctx.beginPath();
  for (let i = 0; i < w; i++) {
    const a = read(field, half * ((i + 0.5) * 2 / w - 1), y, angle)?.a ?? 0;
    ctx.lineTo(i, h * (1 - a));
  }
  ctx.strokeStyle = '#95dfdf'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#48ead283'); g.addColorStop(1, '#62ded005');
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#ffd18c';
  ctx.fillRect((x / Math.max(half, 1e-6) + 1) * 0.5 * w, 0, 1.7, h);
}
