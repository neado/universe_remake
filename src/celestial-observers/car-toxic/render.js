import { clamp, rate, originAt, advect } from './model.js';
import { sample, sequence, noise } from './clouds.js';
import { views } from './projection.js';

function ramp(stops) {
  const colors = new Float32Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = (stops.length - 1) * i / 255;
    const k = Math.min(stops.length - 2, Math.floor(t));
    for (let c = 0; c < 3; c++) colors[i * 3 + c] = stops[k][c] + (t - k) * (stops[k+1][c] - stops[k][c]);
  }
  return colors;
}
const palettes = {
  amber: ramp([[37,10,9],[88,28,8],[161,62,13],[217,113,20],[248,172,48],[255,212,116],[255,234,176],[255,251,220]]),
  uv: ramp([[7,9,39],[29,22,93],[85,45,153],[171,102,174],[191,168,236],[128,209,245],[166,243,255],[249,255,255]]),
  diff: ramp([[92,246,252],[43,176,196],[19,96,135],[10,22,40],[137,41,43],[249,100,45],[255,228,159]]),
};
const halos = {amber:[255,166,56], uv:[105,164,255], diff:[71,195,213]};
const TAU = 2 * Math.PI;

function star(ctx, x, y, k) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, k * 23);
  g.addColorStop(0, '#fffced');
  g.addColorStop(.04, '#ffe0accc');
  g.addColorStop(.17, '#f985354e');
  g.addColorStop(1, '#ed604200');
  ctx.fillStyle = g;
  ctx.fillRect(x - k*23, y - k*23, k*46, k*46);
  ctx.fillStyle = '#fff9d1';
  ctx.beginPath(); ctx.arc(x, y, k * .69, 0, TAU); ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + .25;
    const r = k * (i % 2 ? .18 : 4);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.fill();
}

function sky(w, h) {
  const layer = document.createElement('canvas');
  layer.width = w; layer.height = h;
  const ctx = layer.getContext('2d');
  const random = sequence(13895);
  const pixels = ctx.createImageData(w,h);
  const p = pixels.data;
  let k = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / w, y = j / h;
    let mist = 0;
    for (let f = 2; f < 150; f *= 2) mist += noise(x * f + 17, y * f + 11) / f ** .77;
    const band = Math.exp(-((y + .74 * x - .82 + .32 * mist) ** 2) * 18);
    const fog = band * (.7 + .57 * mist) * (.9 + random() * .24);
    p[k++] = 5 + fog * (10 + 14 * x);
    p[k++] = 10 + fog * (25 - 14 * x);
    p[k++] = 19 + fog * 30;
    p[k++] = 255;
  }
  ctx.putImageData(pixels,0,0);
  for (let i = 0; i < w * h / 275; i++) {
    const x = w * random(), y = h * random();
    const b = random() ** 6;
    ctx.fillStyle = random() > .3 ? '#a5d8fa' : '#ffdfb1';
    ctx.globalAlpha = .12 + b * .76;
    ctx.fillRect(x, y, .78 + b * .78, .78 + b * .78);
    if (b > .991) star(ctx, x, y, .68 + random() * .62);
  }
  return layer;
}

// Single scattering-inspired edge tint, with a soft day/night transition.
// Difference mode instead compares co-registered texture values, independent of sun.
function paint(pixels, cloud, v, state) {
  const {cx, cy, radius: r, light, hours} = v;
  const {width: w, height: h, data: p} = pixels;
  const x1 = Math.max(0, Math.floor(cx - r * 1.32)), x2 = Math.min(w, Math.ceil(cx + r * 1.32));
  const y1 = Math.max(0, Math.floor(cy - r * 1.32)), y2 = Math.min(h, Math.ceil(cy + r * 1.32));
  const color = palettes[state.band], glow = halos[state.band];
  const difference = state.band === 'diff';
  const ray = {};
  for (let y = y1; y < y2; y++) {
    let prev = null;
    for (let x = x1; x < x2; x++) {
      const k = (y * w + x) * 4;
      if (!v.trace(x + .5, y + .5, ray)) {
        if (v.flat) continue;
        const u = (x + .5 - cx) / r, t = (y + .5 - cy) / r;
        const l = Math.sqrt(u*u + t*t) - 1;
        if (l > .32) continue;
        const a = Math.max(0, .16 + light[0]*u + light[1]*t);
        const m = (.88 * Math.exp(-l * 160) + .31 * Math.exp(-l * 32) + .12 * Math.exp(-l * 13)) * a;
        p[k] += m * glow[0]; p[k+1] += m * glow[1]; p[k+2] += m * glow[2];
        continue;
      }
      const {lon, lat, mu, sun} = ray;
      const value = sample(cloud, lon - hours * rate(lat), lat);
      const d = difference ? clamp(.5 + (value - sample(cloud, lon, lat)) / 285) * 255 : value;
      const idx = Math.round(d) * 3;
      const scarp = prev == null ? 0 : clamp((value - prev) / 115, -.23, .23) * mu;
      prev = value;
      const day = Math.sqrt(clamp((sun + .09) / 1.03));
      const glare = (1 - mu) ** 3 * Math.max(0, .32 + sun * 1.3);
      const illumination = difference ? 1 : .058 + day * (1 + scarp) * (.87 + mu * .13);
      const rim = difference ? 0 : glare * .65 + .14 * Math.exp(-Math.abs(sun) * 17);
      const scatter = difference ? 0 : (1 - mu) ** 2 * day * .19 + .042 * (1 - day);
      p[k] = color[idx] * illumination + glow[0] * rim + scatter * 99;
      p[k+1] = color[idx+1] * illumination + glow[1] * rim + scatter * 184;
      p[k+2] = color[idx+2] * illumination + glow[2] * rim + scatter * 254;
    }
  }
}

function annotation(ctx, v, state, index) {
  const {cx,cy,radius:r,point,hours} = v;
  const {tracer,view} = state;
  ctx.save();
  ctx.font = '12px "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.lineWidth = 1;
  if (v.flat) {
    ctx.strokeStyle = '#ebf6ff55';
    for (let i = -5; i <= 5; i++) {
      const x = cx + i * r / 6;
      ctx.beginPath(); ctx.moveTo(x, cy-r/2); ctx.lineTo(x,cy+r/2); ctx.stroke();
      if (i % 2 === 0) {
        ctx.fillStyle = '#bbcadf';
        ctx.fillText(Math.abs(i*30)+'°'+(i<0?'W':i>0?'E':''), x, cy + r/2 + 22);
      }
    }
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(cx-r,cy+i*r/6); ctx.lineTo(cx+r,cy+i*r/6); ctx.stroke();
    }
  }
  if (view === 'pair') {
    ctx.fillStyle = '#d7e8ff';
    ctx.fillText((index ? 'B  + ' : 'A  + ') + hours + ' h', cx, cy+r+24);
  }
  if (state.marks) {
    ctx.shadowColor = '#060e1e'; ctx.shadowBlur = 3;
    const marker = t => point(advect(tracer.lon,tracer.lat,t), tracer.lat);
    let prev = null;
    ctx.setLineDash([3,4]); ctx.strokeStyle = '#ffffffc7'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const now = marker(i * hours / 60);
      if (prev?.visible && now.visible && Math.abs(prev.x - now.x) < r) ctx.lineTo(now.x, now.y);
      else ctx.moveTo(now.x, now.y);
      prev = now;
    }
    ctx.stroke(); ctx.setLineDash([]);
    const start = marker(0), end = marker(hours);
    if (start.visible && hours) {
      ctx.strokeStyle = '#fff'; ctx.strokeRect(start.x - 4, start.y - 4, 8, 8);
    }
    if (end.visible) {
      ctx.strokeStyle = '#82fff5'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(end.x,end.y,10,0,TAU); ctx.stroke();
      for (let i=0; i<4; i++) {
        const a = i*TAU/4;
        ctx.beginPath(); ctx.moveTo(end.x+Math.cos(a)*12, end.y+Math.sin(a)*12);
        ctx.lineTo(end.x+Math.cos(a)*18, end.y+Math.sin(a)*18); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function instrument(canvas, cloud) {
  const ctx = canvas.getContext('2d', {willReadFrequently:true, alpha:false});
  let background, lenses = [];
  function draw(state) {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, 1600 / canvas.clientWidth, 1050 / canvas.clientHeight);
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (!w || !h) return;
    if (!background || w !== canvas.width || h !== canvas.height) {
      canvas.width = w; canvas.height = h;
      background = sky(w,h);
    }
    ctx.drawImage(background,0,0);
    lenses = views(w,h,state);
    if (state.view === 'night') {
      const v = lenses[0];
      star(ctx, v.cx - v.radius * .97, v.cy - v.radius * .62, v.radius / 20);
    }
    const pixels = ctx.getImageData(0,0,w,h);
    lenses.forEach(v => paint(pixels,cloud,v,state));
    ctx.putImageData(pixels,0,0);
    lenses.forEach((v,i) => annotation(ctx,v,state,i));
  }
  function pick(x, y) {
    const ray = {};
    for (const v of lenses) {
      if (v.trace(x * canvas.width / canvas.clientWidth, y * canvas.height / canvas.clientHeight, ray)) {
        return originAt(ray.lon,ray.lat,v.hours);
      }
    }
    return null;
  }
  return {draw, pick};
}
