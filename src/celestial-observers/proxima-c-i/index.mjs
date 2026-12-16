// Cross-entry seam: one fictional atlas entity, no solar-system or substring aliases.
export const BOREAS = Object.freeze({
  id: 'proxima-c-i', name: 'Boreas', systemId: 'alpha-centauri', parentId: 'proxima-c',
  route: 'atlas-orbit:proxima-c-i', classification: 'fictional-satellite'
});
export const MODES = Object.freeze(['natural', 'survey', 'occultation']);
const TAU = Math.PI * 2, RAD = Math.PI / 180, W = 1000, H = 530;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const mix = (a, b, x) => a + (b - a) * x;
const fract = x => x - Math.floor(x);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (x, y, z) => { const m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; };

export function isBoreasOrbit({view, systemId, body} = {}) {
  return view === 'orbit' && systemId === BOREAS.systemId && body?.isMoon === true
    && body?.id === BOREAS.id && body?.parentId === BOREAS.parentId;
}

export function geometry(phase, mode = 'natural') {
  if (!Number.isFinite(phase) || !MODES.includes(mode)) throw new TypeError('Invalid Boreas geometry');
  const angle = clamp(phase, 0, 180), a = angle * RAD;
  // Orthographic sphere; the coordinate origin points toward the camera.
  const star = Object.freeze([-0.935 * Math.sin(a), 0.3546477123 * Math.sin(a), Math.cos(a)]);
  // Deliberately schematic: the offset and penumbra are not orbital ephemerides.
  const separation = Math.abs(angle - 88);
  const attenuation = mode === 'occultation' ? mix(0.075, 1, smooth(7, 29, separation)) : 1;
  return Object.freeze({angle, star, illuminated: (1 + Math.cos(a)) * 0.5, attenuation});
}

function noise(x, y, z) {
  const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
  const f = smooth(0, 1, x - a), g = smooth(0, 1, y - b), h = smooth(0, 1, z - c);
  return mix(
    mix(mix(hash(a,b,c), hash(a+1,b,c), f), mix(hash(a,b+1,c), hash(a+1,b+1,c), f), g),
    mix(mix(hash(a,b,c+1), hash(a+1,b,c+1), f), mix(hash(a,b+1,c+1), hash(a+1,b+1,c+1), f), g), h);
}
const BASINS = [
  [unit(-0.53, 0.32, 0.84), 0.22], [unit(0.39, -0.43, 0.64), 0.15],
  [unit(-0.71, -0.29, 0.62), 0.105], [unit(0.18, 0.69, 0.67), 0.12],
  [unit(0.56, 0.25, 0.67), 0.07], [unit(-0.14, -0.7, 0.6), 0.07]
];
const RIFTS = [unit(0.27, 0.88, -0.16), unit(-0.48, 0.76, 0.38), unit(0.54, 0.8, -0.37)];
const feature = (nx, ny, nz) => {
  const normal = [nx, ny, nz];
  const broad = noise(nx * 3.7 + 9.3, ny * 3.7 + 4.2, nz * 3.7);
  const grain = noise(nx * 27 + 0.9, ny * 27, nz * 27 + 5);
  const medium = noise(nx * 11.7, ny * 11.7 + 4.1, nz * 11.7 + 2.3);
  let rim = 0, basin = 0, fissure = 0;
  for (const [axis, size] of BASINS) {
    const d = (1 - dot(normal, axis)) / (1 - Math.cos(size));
    rim += Math.exp(-Math.pow((d - 1) / 0.27, 2)) * (0.7 + 0.3 * grain);
    basin += 1 - smooth(0.11, 0.83, d);
  }
  for (let i = 0; i < RIFTS.length; i += 1) {
    const d = Math.abs(dot(normal, RIFTS[i]) + (broad - 0.5) * 0.24
      + Math.sin(nx * (7 + i * 3) + nz * 4 + i) * 0.043);
    const width = 0.012 + i * 0.002;
    const gate = smooth(0.16, 0.5, medium) * smooth(0.12, 0.53, broad + ny * 0.13);
    fissure = Math.max(fissure, (1 - smooth(width * 0.25, width, d)) * gate);
  }
  const albedo = clamp(0.62 + broad * 0.22 + medium * 0.14 + grain * 0.09
    + rim * 0.24 - basin * 0.14 - fissure * 0.56);
  return {albedo, fissure, edge: clamp(rim), basin: clamp(basin), frost: smooth(0.42, 0.9, broad + 0.17 * ny)};
};

/** Stable synthetic surface sample. The caller supplies unit normals. */
export function sampleSurface(nx, ny, nz, state, mode = 'natural') {
  const s = feature(nx, ny, nz);
  return shade(nx, ny, nz, s, state, mode);
}
function shade(nx, ny, nz, s, state, mode, out = [0, 0, 0], at = 0) {
  const sun = Math.max(0, nx * state.star[0] + ny * state.star[1] + nz * state.star[2]);
  const rim = 1 - smooth(0.03, 0.40, nz);
  if (mode === 'survey') {
    const contour = Math.pow(1 - Math.abs(Math.sin(s.albedo * 34)), 13);
    out[at] = clamp(17 + 117 * s.albedo + 103 * s.edge, 0, 255);
    out[at + 1] = clamp(37 + 111 * s.albedo + 58 * contour - 29 * s.basin, 0, 255);
    out[at + 2] = clamp(57 + 147 * s.albedo + 40 * contour - 8 * s.fissure, 0, 255);
    return out;
  }
  const light = 0.09 + state.attenuation * 0.94 * Math.pow(sun, 0.79);
  const ice = s.albedo * light;
  const reflected = 7 * rim + 4 * s.frost;
  out[at] = clamp(9 + 215 * ice + 16 * sun * state.attenuation + reflected, 0, 255);
  out[at + 1] = clamp(14 + 218 * ice + 10 * s.frost + reflected, 0, 255);
  out[at + 2] = clamp(26 + 219 * ice + 13 * s.frost + 1.9 * reflected, 0, 255);
  return out;
}
function buildRaster(doc, size = 312) {
  const layer = doc.createElement('canvas');
  layer.width = layer.height = size;
  const ctx = layer.getContext('2d');
  if (!ctx) throw new Error('Boreas requires a 2D canvas');
  const image = ctx.createImageData(size, size);
  const normals = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x + 0.5 - size / 2) / (size / 2 - 1), ny = (size / 2 - y - 0.5) / (size / 2 - 1);
      const rr = nx * nx + ny * ny;
      if (rr >= 1.012) continue;
      const nz = Math.sqrt(Math.max(0, 1 - rr));
      normals.push([(y * size + x) * 4, nx, ny, nz, feature(nx, ny, nz), 255 * (1 - smooth(0.981, 1.012, rr))]);
    }
  }
  let lastMode = null;
  return (state, mode) => {
    // Pseudo-color is independent of phase; the surrounding inset still redraws.
    if (mode === 'survey' && lastMode === mode) return layer;
    const pixels = image.data;
    for (const [at, x, y, z, f, alpha] of normals) {
      shade(x, y, z, f, state, mode, pixels, at);
      pixels[at + 3] = alpha;
    }
    ctx.putImageData(image, 0, 0);
    lastMode = mode;
    return layer;
  };
}

function drawParent(ctx, x, y, angle, mode) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.28);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#a3aaca80';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath(); ctx.ellipse(0, 0, 47 + i * 2.3, 15 + i * .9, 0, Math.PI, TAU); ctx.stroke();
  }
  const g = ctx.createRadialGradient(-10, -10, 2, 2, 2, 34);
  g.addColorStop(0, '#9cacc8'); g.addColorStop(.47, '#5e6c97'); g.addColorStop(.81, '#314365'); g.addColorStop(1, '#131729');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 31, 0, TAU); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.lineWidth = 3;
  for (let i = -4; i <= 4; i += 1) {
    ctx.strokeStyle = i % 2 ? '#8d99ba50' : '#343b545a';
    ctx.beginPath(); ctx.moveTo(-34, i * 6); ctx.quadraticCurveTo(0, i * 6 + 5, 34, i * 6); ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 6; i += 1) {
    ctx.strokeStyle = '#b5c2dd80';
    ctx.beginPath(); ctx.ellipse(0, 0, 47 + i * 2.3, 15 + i * .9, 0, 0, Math.PI); ctx.stroke();
  }
  ctx.setLineDash([3, 7]);
  ctx.strokeStyle = '#6f8ca569';
  ctx.beginPath(); ctx.ellipse(0, 0, 93, 30, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  const a = (angle + 29) * RAD;
  const [u, v] = [93 * Math.cos(a), 30 * Math.sin(a)];
  ctx.fillStyle = mode === 'occultation' ? '#f3b8a1' : '#aef2ed';
  ctx.beginPath(); ctx.arc(u, v, 4, 0, TAU); ctx.fill();
  ctx.restore();
}

export function createBoreasRenderer(canvas, doc, {evidence = false} = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Boreas requires a 2D canvas');
  const sky = doc.createElement('canvas'); sky.width = W; sky.height = H;
  const bg = sky.getContext('2d');
  const p = bg.createRadialGradient(335, 240, 23, 470, 240, 670);
  p.addColorStop(0, '#172c3e'); p.addColorStop(.48, '#111b2b'); p.addColorStop(1, '#080d18');
  bg.fillStyle = p; bg.fillRect(0, 0, W, H);
  const glow = bg.createRadialGradient(145, 124, 0, 145, 124, 324);
  glow.addColorStop(0, '#9c45462e'); glow.addColorStop(1, '#9c454600');
  bg.fillStyle = glow; bg.fillRect(0, 0, W, H);
  for (let i = 0; i < 380; ++i) {
    const x = hash(i, 17, 3) * W, y = hash(i, 31, 5) * H, a = hash(i, 11, 7);
    bg.fillStyle = 'rgba(' + (i % 5 === 0 ? '245,192,181,' : '192,217,239,') + (0.12 + a * a * .55).toFixed(3) + ')';
    bg.beginPath(); bg.arc(x, y, .27 + a * a * .83, 0, TAU); bg.fill();
  }
  bg.strokeStyle = '#adcdeb2a'; bg.lineWidth = 1;
  for (const [x, y, dx, dy] of [[27,26,1,1],[W-27,26,-1,1],[27,H-26,1,-1],[W-27,H-26,-1,-1]]) {
    bg.beginPath(); bg.moveTo(x + dx * 19,y); bg.lineTo(x,y); bg.lineTo(x,y + dy * 19); bg.stroke();
  }
  const raster = buildRaster(doc);
  const glyph = (s, x, y, color = '#94adbc', size = 14) => {
    ctx.font = size + 'px ui-monospace, monospace'; ctx.fillStyle = color; ctx.fillText(s, x, y);
  };
  return (state, mode, marks) => {
    ctx.drawImage(sky, 0, 0);
    const cx = 398, cy = 265, d = 406;
    ctx.strokeStyle = '#95c5d450'; ctx.lineWidth = 1;
    ctx.setLineDash([1, 8]); ctx.beginPath(); ctx.arc(cx, cy, 221, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.drawImage(raster(state, mode), cx - d / 2, cy - d / 2, d, d);
    drawParent(ctx, 798, 260, state.angle, mode);
    glyph('PARENT GEOMETRY', 696, 151);
    glyph('PROXIMA c', 696, 359, '#c4d4e7', 22);
    glyph('DIAGRAM / NOT TO SCALE', 696, 383);
    if (evidence) glyph('FICTIONAL COMPONENT / NOT A PHOTO', 680, 53, '#f1bfac', 13);
    glyph('01 / BOREAS', 52, 50, '#b4d8e4', 17);
    glyph('SYNTHETIC RECONSTRUCTION', 52, 491);
    glyph(String(state.angle).padStart(3, '0') + ' DEG   ·   ' + mode.toUpperCase(), 704, 491, '#c3dded', 15);
    if (marks) {
      ctx.strokeStyle = '#9de6dbb8'; ctx.lineWidth = 1;
      for (const [x,y,end,label,ty] of [[272,143,108,'A / FROST',163],[373,403,110,'B / RIFT',421],[504,356,654,'C / BASIN',387]]) {
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x + (end-x)*.55,ty); ctx.lineTo(end,ty); ctx.stroke();
        ctx.beginPath(); ctx.arc(x,y,4,0,TAU); ctx.stroke();
        glyph(label, end === 654 ? end - 67 : 52, ty - 9, '#c1fff1');
      }
    }
  };
}

const CSS = ":host{display:block;color:#e5eff8;font-family:system-ui,\"Noto Sans SC\",sans-serif;--ice:#95d7d2;--muted:#a3b9ca;font-size:14px}\n*{box-sizing:border-box}\narticle{max-width:1120px;margin:auto;padding:clamp(14px,3vw,31px);border:1px solid #2c455c;border-radius:19px;background:linear-gradient(152deg,#172437,#0b1423 62%);box-shadow:0 15px 55px #03081091}\nheader{display:flex;justify-content:space-between;gap:12px;align-items:flex-end;margin-bottom:15px}\np,h2,figure{margin:0}\n.kicker{font:600 11px/1.45 ui-monospace,monospace;letter-spacing:.16em;color:var(--ice)}\n.kicker i{display:inline-block;width:7px;height:7px;vertical-align:1px;margin-right:5px;border-radius:50%;background:#87e2c8;box-shadow:0 0 12px #87e2c875}\nh2{font-size:clamp(29px,5vw,53px);letter-spacing:.02em;line-height:1.1;margin:7px 0}\nh2 span{font-family:ui-monospace,monospace;font-size:.53em;font-weight:500;letter-spacing:.18em;color:#9cb9d5;vertical-align:.11em}\n.sub,.explain{color:var(--muted);font-size:13px;line-height:1.55}\n.flag{display:flex;align-items:center;gap:9px 14px;flex-wrap:wrap;padding:9px 12px;background:#1d2a3a;border-radius:8px;margin:0 0 14px;color:#c3d0dd;font-size:12px}\n.flag strong{color:#f1bfac;letter-spacing:.06em}\nfigure{border:1px solid #314657;border-radius:12px;overflow:hidden;background:#0e1827}\ncanvas{display:block;width:100%;height:auto;aspect-ratio:1000/530}\nfigcaption{display:flex;flex-wrap:wrap;gap:4px 16px;justify-content:space-between;padding:8px 11px;color:#c1d3e3;font-size:12px}\n.controls{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:19px;padding:16px 0 13px;align-items:end}\nfieldset{min-width:0;margin:0;border:0;padding:0}legend,label{font-weight:650;color:#c6d8e5}legend{padding:0 0 7px}.channels{display:flex;flex-wrap:wrap;gap:6px}\nbutton{background:#16273a;border:1px solid #3a576c;color:#e5eff8;border-radius:7px;padding:7px 11px;font:inherit;cursor:pointer;white-space:nowrap}\nbutton[aria-pressed=true]{color:#09242b;background:#98dfd8;border-color:#b8f7ee;font-weight:650}\nbutton:hover{border-color:#94dfdd}button:focus-visible,input:focus-visible{outline:2px solid #b7f6ec;outline-offset:3px}\n.exit{border-color:#64778a;background:#29384c}.exit span{margin-left:5px;color:#acdedd}\n.phase input{display:block;width:100%;margin:8px 0 1px;accent-color:#98dfd8}.limits{display:flex;justify-content:space-between;color:var(--muted);font-size:11px}\n.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.metrics div{background:#162537;border:1px solid #263a51;border-radius:7px;padding:7px 11px}.metrics span,.metrics strong{display:block}.metrics span{color:#b3c5d5;font-size:11px}.metrics strong{font:600 clamp(15px,2.7vw,21px)/1.45 ui-monospace,monospace;color:#cee9f0}\nfooter{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:11px 0 8px;font-size:12px}footer input{accent-color:#98dfd8;vertical-align:-2px}\n@media(max-width:570px){.controls{grid-template-columns:minmax(0,1fr);gap:13px}button{padding:6px 8px}header{align-items:center}.exit span{display:none}}";
export function mountBoreas(host, options = {}) {
  if (!host?.ownerDocument || typeof host.append !== 'function') throw new TypeError('Boreas needs a DOM host');
  const doc = host.ownerDocument;
  const element = doc.createElement('section');
  const shadow = element.attachShadow({mode: 'open'});
  element.setAttribute('aria-label', '北风 · 比邻星 c-I 观测台');
  shadow.innerHTML = '<style>' + CSS + '</style>' +
    '<article>' +
    '<header><div><p class="kicker"><i></i> ATLAS DRIFT / ALPHA CENTAURI / 02–01</p><h2>北风 <span>BOREAS</span></h2>' +
    '<p class="sub">比邻星 c-I · 冰壳卫星观测台</p></div><button class="exit" type="button">退出观测 <span aria-hidden="true">↗</span></button></header>' +
    '<div class="flag"><strong>虚构卫星 / 模拟画面</strong><span>非实测数据，天体尺寸与距离不按比例</span></div>' +
    '<figure><canvas width="1000" height="530" role="img" aria-label="北风虚构冰卫星与母星几何示意，图下有数值说明"></canvas>' +
    '<figcaption><span>01 / 冰霜台地 · 裂隙与撞击盆地</span><span>02 / 母星冰巨星环系示意</span></figcaption></figure>' +
    '<div class="controls"><fieldset><legend>观测通道</legend><div class="channels">' +
    '<button type="button" data-mode="natural">可见光</button><button type="button" data-mode="survey">地貌测绘</button>' +
    '<button type="button" data-mode="occultation">掩星推演</button></div></fieldset>' +
    '<div class="phase"><label for="boreas-phase">模拟相位角</label><input id="boreas-phase" type="range" min="0" max="180" step="1">' +
    '<div class="limits"><span>0° 满相</span><span>180° 新相</span></div></div></div>' +
    '<div class="metrics" role="status" aria-live="polite"><div><span>相位角</span><strong data-angle></strong></div>' +
    '<div><span>几何亮面</span><strong data-lit></strong></div><div><span>模拟入射光</span><strong data-light></strong></div></div>' +
    '<footer><label><input type="checkbox" data-marks> 显示地貌标记</label><button type="button" data-reset>回到初始视角</button></footer><p class="explain"></p></article>';
  const canvas = shadow.querySelector('canvas');
  const modes = [...shadow.querySelectorAll('[data-mode]')], input = shadow.querySelector('[type=range]');
  const marksInput = shadow.querySelector('[data-marks]');
  const render = createBoreasRenderer(canvas, doc);
  const closeButton = shadow.querySelector('.exit');
  const number = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 1});
  const percent = x => number.format(x * 100) + '%';
  let phase = 64, mode = 'natural', marks = false, active = true;
  const restore = options.returnFocus ?? doc.activeElement;
  const update = () => {
    const state = geometry(phase, mode);
    render(state, mode, marks);
    input.value = phase; marksInput.checked = marks;
    input.setAttribute('aria-valuetext', phase + ' 度，几何亮面 ' + percent(state.illuminated));
    for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    shadow.querySelector('[data-angle]').textContent = phase + '°';
    shadow.querySelector('[data-lit]').textContent = percent(state.illuminated);
    shadow.querySelector('[data-light]').textContent = percent(state.attenuation);
    shadow.querySelector('.explain').textContent = mode === 'survey'
      ? '测绘模式将合成冰霜、裂隙与撞击盆地映射为伪彩色，不受日照变化影响。'
      : mode === 'occultation'
        ? '在 88° 附近加入简化母星半影。几何亮面与入射光系数分开显示，并非实际掩星预测。'
        : '相位角是模拟光源与观测方向的夹角。蓝白冰壳、环系及地名均为游戏设定。';
  };
  const detach = restoreFocus => {
    if (!active) return;
    active = false; lifecycle.abort(); element.remove();
    if (restoreFocus && restore !== element && restore?.isConnected && typeof restore.focus === 'function') {
      restore.focus({preventScroll: true});
    }
  };
  // The host may have already moved focus to a new route before disposing us.
  const dispose = () => detach(Boolean(shadow.activeElement) || element.matches(':focus'));
  const close = () => {
    if (!active) return;
    detach(true);
    options.onExit?.();
  };
  const lifecycle = new AbortController(), cfg = {signal: lifecycle.signal};
  for (const b of modes) b.addEventListener('click', () => { mode = b.dataset.mode; update(); }, cfg);
  input.addEventListener('input', () => { phase = Number(input.value); update(); }, cfg);
  marksInput.addEventListener('change', () => { marks = marksInput.checked; update(); }, cfg);
  shadow.querySelector('[data-reset]').addEventListener('click', () => { phase = 64; mode = 'natural'; marks = false; update(); }, cfg);
  closeButton.addEventListener('click', close, cfg);
  shadow.addEventListener('keydown', e => {
    // Host-wide shortcuts must not fire when adjusting a local control.
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }, cfg);
  update(); host.append(element);
  if (options.focus !== false) closeButton.focus({preventScroll: true});
  return Object.freeze({element, dispose});
}
