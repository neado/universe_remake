import { clamp, DEG, wrap } from './model.js';

// Orthographic projection with independent camera latitude and roll.
// Camera-centred east and north become planar x and -y before roll.
export function globe(cx, cy, radius, lon, lat, roll, phase, hours) {
  const c = Math.cos(lat * DEG), s = Math.sin(lat * DEG);
  const a = Math.cos(roll * DEG), b = Math.sin(roll * DEG);
  const sinPhase = Math.sin(phase * DEG);
  const light = [-.84 * sinPhase, -.5425864 * sinPhase, Math.cos(phase * DEG)];
  function point(lambda, phi) {
    const l = (lambda - lon) * DEG, p = phi * DEG;
    const X = Math.cos(p) * Math.sin(l), Z = Math.cos(p) * Math.cos(l), Y = Math.sin(p);
    const n = c * Y - s * Z;
    return {x: cx + radius * (a * X - b * n), y: cy - radius * (b * X + a * n), visible: s * Y + c * Z >= 0};
  }
  function trace(x, y, ray) {
    const u = (x - cx) / radius, v = (y - cy) / radius;
    const r2 = u * u + v * v;
    if (r2 > 1) return false;
    const z = Math.sqrt(1 - r2), e = a * u - b * v, n = -b * u - a * v;
    ray.lat = Math.asin(clamp(c * n + s * z, -1, 1)) / DEG;
    ray.lon = lon + Math.atan2(e, c * z - s * n) / DEG;
    ray.mu = z;
    ray.sun = light[0] * u + light[1] * v + light[2] * z;
    return true;
  }
  return {cx, cy, radius, light, trace, point, hours};
}

export function chart(cx, cy, radius, hours) {
  return {
    cx, cy, radius, hours, flat: true,
    point: (lon, lat) => ({x: cx + wrap(lon) / 180 * radius, y: cy - lat / 180 * radius, visible: true}),
    trace(x, y, ray) {
      const lon = 180 * (x - cx) / radius;
      const lat = 180 * (cy - y) / radius;
      if (Math.abs(lon) > 180 || Math.abs(lat) > 90) return false;
      Object.assign(ray, {lon, lat, sun: .85, mu: 1});
      return true;
    }
  };
}

export function views(width, height, {view, tracer, hours}) {
  const cx = width / 2, cy = height / 2;
  const radius = Math.min(width * .434, height * .454);
  switch (view) {
    case 'chart': return [chart(cx, cy, Math.min(.474 * width, .84 * height), hours)];
    case 'eye': return [globe(cx, cy, radius * 2.45, tracer.lon + 12, tracer.lat, -16, 62, hours)];
    case 'pole': return [globe(cx, cy, radius, 12, 84, 28, 59, hours)];
    case 'south': return [globe(cx, cy, radius, -5, -65, -25, 24, hours)];
    case 'night': return [globe(cx, cy, radius, 39, -8, 38, 132, hours)];
    case 'pair': {
      const side = width >= height;
      const r = side ? Math.min(.223 * width, .35 * height) : Math.min(.19 * height, .42 * width);
      return [0, hours].map((time, i) => {
        const d = i ? 1 : -1;
        return globe(cx + (side ? width * .25 * d : 0), cy + (side ? 0 : height * .245 * d),
          r, tracer.lon + 12, tracer.lat, 0, 26, time);
      });
    }
    default: return [globe(cx, cy, radius, 6, 6, 22, 48, hours)];
  }
}
