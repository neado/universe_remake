// Vela (PSR B0833−45 / J0835−4510), not its fictional companion worlds.
// The geometry in the X-ray layer uses Helfand et al. (2001), §6.1.
// The lighthouse uses an illustrative emission cone, not measured flux.
export const VELA = Object.freeze({
  systemId: 'vela-pulsar', atlasId: 'vela-pulsar-star', exploreId: 'vela-ns',
  periodMs: 89.3, inclination: 53.2, assumedMagneticTilt: 60,
  arcMajor: 25.7, observedArcSeparation: 17.7,
  estimatedDiameterKm: 20, distancePc: 287,
});
const rad = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mounts = new WeakMap();
const SVG = 'http://www.w3.org/2000/svg';
const PALETTE = { blue: '#9defff', warm: '#ffdca3', dim: '#90a9bf', line: '#375570', ink: '#061522', text: '#e8f6ff' };
const MODES = [
  ['pulse', '89.3 ms 灯塔'],
  ['wind', 'X 射线星风'],
];
const css = `
.vela-observation-launch{min-height:36px;white-space:normal}
.vela-orbit-launch{position:fixed;z-index:25;top:105px;left:max(61px,env(safe-area-inset-left));max-width:calc(100vw - 79px);padding:6px 12px;border:1px solid #6db5d1;border-radius:10px;background:#09202dee;color:#d8f6ff;font-family:inherit;font-size:13px;font-weight:650;cursor:pointer}
.vela-observatory{box-sizing:border-box;width:min(740px,95vw);max-width:95vw;max-height:93dvh;padding:clamp(13px,3vw,22px);margin:auto;overflow:auto;background:#0a1727;color:#eaf7ff;border:1px solid #54718a;border-radius:16px;box-shadow:0 0 48px #000b;overscroll-behavior:contain;font:14px/1.45 system-ui}
.vela-observatory::backdrop{background:#030915c7}
.vela-observatory header,.vela-controls{display:flex;align-items:center;justify-content:space-between;gap:8px}
.vela-observatory h2{font-size:clamp(17px,4vw,23px);margin:2px 0 0}
.vela-observatory small,.vela-observatory footer{color:#aabfd4}
.vela-observatory nav{display:flex;flex-wrap:wrap;gap:7px;margin:8px 0}
.vela-observatory button{min-height:38px;padding:4px 9px;border-radius:7px;border:1px solid #5d7c98;background:#182b41;color:#edf6ff;cursor:pointer}
.vela-observatory button[aria-pressed=true]{color:#ffe4af;border-color:#ffdca3;background:#253144}
.vela-observatory button:focus-visible,.vela-observatory input:focus-visible,.vela-observatory a:focus-visible,.vela-observation-launch:focus-visible{outline:2px solid #ffdca3;outline-offset:2px}
.vela-observatory svg{display:block;width:100%;height:auto;background:#061522;border:1px solid #294359;border-radius:10px;box-sizing:border-box}
.vela-observatory svg text{font-family:system-ui,sans-serif}
.vela-controls{margin-top:9px;flex-wrap:wrap}
.vela-controls input{flex:1;min-width:110px;max-width:100%;accent-color:#b4e7ff}
.vela-controls output{color:#ffe4af;font-variant-numeric:tabular-nums}
.vela-observatory p{margin:8px 0}
.vela-observatory footer{border-top:1px solid #31495d;padding-top:6px;font-size:12px}
.vela-observatory a{color:#a9dcff}
@media(max-width:600px){.vela-orbit-launch{top:113px;left:max(57px,env(safe-area-inset-left))}.vela-observatory{max-height:90dvh}.vela-observatory header{align-items:flex-start}.vela-observatory button,.vela-observation-launch{min-height:44px}}
`;

export function isVelaOrbit(systemId, id) {
  return systemId === VELA.systemId && id === VELA.atlasId;
}

export function velaPulseAtPhase(fraction) {
  const phase = clamp(Number.isFinite(fraction) ? fraction : 0, 0, 1);
  const phi = 2 * Math.PI * phase;
  const a = VELA.assumedMagneticTilt * rad;
  const z = VELA.inclination * rad;
  const x = Math.sin(a) * Math.cos(phi), y = Math.sin(a) * Math.sin(phi), axisZ = Math.cos(a);
  const dot = x * Math.sin(z) + axisZ * Math.cos(z);
  const offset = Math.acos(clamp(dot, -1, 1)) / rad;
  const intensity = Math.exp(-0.5 * (offset / 8) ** 2);
  return { phase, offset, intensity, elapsedMs: phase * VELA.periodMs, projected: [y, axisZ * Math.sin(z) - x * Math.cos(z)] };
}

export function projectVelaWind(angle) {
  const view = clamp(Number.isFinite(angle) ? angle : VELA.inclination, 0, 90);
  const h = VELA.observedArcSeparation / (2 * Math.sin(VELA.inclination * rad));
  return {
    view, major: VELA.arcMajor, minor: VELA.arcMajor * Math.cos(view * rad),
    halfShift: h * Math.sin(view * rad), axialLengthFactor: Math.sin(view * rad),
  };
}

function element(doc, name, copy, attrs = {}) {
  const node = doc.createElement(name);
  if (name === 'button') node.type = 'button';
  if (copy) node.textContent = copy;
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function svgNode(root, type, attrs, content = '') {
  const part = root.ownerDocument.createElementNS(SVG, type);
  for (const [key, value] of Object.entries(attrs)) part.setAttribute(key, typeof value === 'number' ? value.toFixed(3) : value);
  if (content) part.textContent = content;
  root.appendChild(part);
  return part;
}
const txt = (root, x, y, copy, size = 15, fill = PALETTE.text, anchor = 'start') =>
  svgNode(root, 'text', { x, y, fill, 'font-size': size, 'text-anchor': anchor }, copy);
function plotPath(count, point) {
  let path = '';
  for (let i = 0; i <= count; i++) {
    const [x, y] = point(i / count);
    path += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  return path;
}
function line(svg, d, color, width = 1, extra = {}) {
  return svgNode(svg, 'path', { d, stroke: color, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', ...extra });
}
function beam(svg, x, y, bx, by, strength) {
  let nx = by - y, ny = x - bx;
  const n = Math.hypot(nx, ny) || 1;
  nx *= 10 / n; ny *= 10 / n;
  svgNode(svg, 'path', {
    d: `M${x} ${y} L${bx+nx} ${by+ny} Q${bx} ${by} ${bx-nx} ${by-ny} Z`,
    fill: PALETTE.warm, 'fill-opacity': strength,
  });
  line(svg, `M${x} ${y} L${bx} ${by}`, PALETTE.warm, 1.25, opacity(strength + .25));
}
function opacity(value) { return { opacity: clamp(value, 0, 1) }; }

function drawPulse(svg, fraction) {
  const p = velaPulseAtPhase(fraction);
  const x = 163, y = 163;
  txt(svg, 23, 28, '磁轴扫掠示意 · 无实测光度', 17);
  line(svg, `M${x} 55 V259`, PALETTE.blue, 1.25, { 'stroke-dasharray': '6 6' });
  txt(svg, x + 8, 64, '自转轴', 14, PALETTE.blue);
  const track = plotPath(88, t => {
    const q = velaPulseAtPhase(t).projected;
    return [x + q[0] * 101, y - q[1] * 101];
  });
  line(svg, track, PALETTE.dim, 1.3, { 'stroke-dasharray': '3 5' });
  svgNode(svg, 'circle', { cx: x, cy: y, r: 16, fill: '#203d53', stroke: '#d1edff', 'stroke-width': 1.2 });
  const [dx,dy] = p.projected;
  const intensity = .26 + .47 * p.intensity;
  beam(svg, x, y, x + dx * 112, y - dy * 112, intensity);
  beam(svg, x, y, x - dx * 112, y + dy * 112, .18);
  if (p.intensity >= .3) {
    svgNode(svg, 'circle', { cx: x, cy: y, r: 19.5, fill: 'none', stroke: PALETTE.warm, 'stroke-width': 2, opacity: .55 });
  }
  svgNode(svg, 'circle', { cx: x, cy: y, r: 3.2, fill: '#fff1bd' });
  txt(svg, x, 277, '磁轴转动，喷流不是这束扫掠光', 14, PALETTE.dim, 'middle');

  const left = 323, right = 600, top = 71, base = 225;
  txt(svg, left, 47, '视线内模拟信号', 16, PALETTE.warm);
  line(svg, `M${left} ${top} V${base} H${right}`, PALETTE.line, 1.2);
  const trace = plotPath(110, t => [left + (right-left) * t, base - 124 * velaPulseAtPhase(t).intensity]);
  line(svg, trace, PALETTE.blue, 2.3);
  const markX = left + (right-left) * p.phase;
  line(svg, `M${markX} ${top} V${base}`, PALETTE.warm, 1.2, { 'stroke-dasharray': '3 4' });
  svgNode(svg, 'circle', { cx: markX, cy: base - 124 * p.intensity, r: 4, fill: PALETTE.warm });
  txt(svg, left, 247, '0', 14, PALETTE.dim);
  txt(svg, right, 247, '89.3 ms', 14, PALETTE.dim, 'end');
  txt(svg, left, 277, '概念曲线，宽度与相位不对应实测', 14, PALETTE.dim);
}

function drawWind(svg, degrees) {
  const p = projectVelaWind(degrees);
  const x = 190, y = 169, scale = 4.25;
  const minor = p.minor * scale, major = p.major * scale, height = p.halfShift * scale;
  const upper = 111 * p.axialLengthFactor, lower = 91 * p.axialLengthFactor;
  txt(svg, 23, 28, '钱德拉 X 射线双弧模型 · 不是照片', 17);
  line(svg, `M${x} 53 V279`, PALETTE.dim, 1.25, { 'stroke-dasharray': '6 6' });
  // Convex-curved layer asymmetries illustrate visibility. The ellipses and
  // their relative centres derive from the published model, not a map fit.
  for (const sign of [-1,1]) {
    const centre = y + sign * height;
    const tint = sign > 0 ? '#62afd4' : '#b7e6ff';
    const ring = plotPath(96, t => {
      const d = t * 2 * Math.PI;
      return [x + major * Math.cos(d), centre - minor * Math.sin(d)];
    });
    line(svg, ring, '#537690', 1.0, { 'stroke-dasharray': '3 5', opacity: .68 });
    for (let i = 0; i < 13; i++) {
      const begin = .23 + (Math.PI-.48) * i/13;
      const end = .29 + (Math.PI-.48) * (i+1)/13;
      const segment = plotPath(6, t => {
        const f = begin + (end-begin) * t;
        return [x + major * Math.cos(f), centre - minor * Math.sin(f)];
      });
      const a = (sign > 0 ? .66 : .90) * (.66 + .32 * Math.sin((i+1)*Math.PI/14));
      for (const [w,k] of [[15,.09],[8,.22],[3,1]]) line(svg, segment, tint, w, opacity(a*k));
    }
  }
  const north = `M${x} ${y} Q${x-4} ${y-upper*.50} ${x-9} ${y-upper*.90} Q${x-5} ${y-upper*1.06} ${x-21} ${y-upper*1.12}`;
  const south = `M${x} ${y} Q${x+6} ${y+lower*.44} ${x+2} ${y+lower}`;
  for (const [w,k] of [[14,.12],[7,.20],[2,.88]]) {
    line(svg,north,'#92d7ff',w,opacity(k));
    line(svg,south,'#6cabdb',w,opacity(k*.53));
  }
  svgNode(svg,'circle',{cx:x,cy:y,r:11,fill:'#afd9ff',opacity:.12});
  svgNode(svg,'circle',{cx:x,cy:y,r:3.1,fill:'#f5f5ff'});
  txt(svg, 17, 289, '转动视角：圆环投影可压成扁弧', 15, PALETTE.dim);
  txt(svg, 347, 77, '粒子流沿自转轴', 18, PALETTE.blue);
  txt(svg, 347, 105, '不是扫过视线的辐射束', 15, PALETTE.dim);
  txt(svg, 347, 148, '中央点：约 20 km 的中子星', 17, PALETTE.warm);
  txt(svg, 347, 174, '用符号标示，实际角尺度未解析', 15, PALETTE.dim);
  txt(svg, 347, 221, '模型弧长半轴 25.7″', 16, PALETTE.text);
  txt(svg, 347, 247, `投影短半轴 ${p.minor.toFixed(1)}″`, 16, PALETTE.text);
  txt(svg, 347, 271, `弧中心间隔 ${(2*p.halfShift).toFixed(1)}″`, 16, PALETTE.text);
}

function addStyle(doc) {
  if (!doc.getElementById('vela-observation-style')) {
    doc.head.appendChild(element(doc, 'style', css, { id: 'vela-observation-style' }));
  }
}
function openVela(button, resetInput, onClose) {
  const doc = button.ownerDocument;
  resetInput?.();
  addStyle(doc);
  const dialog = element(doc,'dialog','',{ class:'vela-observatory','data-vela-panel':'true','aria-label':'船帆座脉冲星 · 脉冲与星风' });
  dialog.innerHTML = `<header><div><small>PSR B0833−45 · 真实中子星</small><h2>船帆座脉冲星：脉冲与星风</h2></div><button type="button" data-vela-close autofocus>关闭</button></header>
    <nav aria-label="观测比较"></nav>
    <svg viewBox="0 0 620 310" role="img" aria-label="脉冲与星风图"></svg>
    <div class="vela-controls"><label for="vela-model-param"></label><input id="vela-model-param" type="range"><output for="vela-model-param"></output></div>
    <p data-vela-note></p><footer>飞行画面的放大比例、颜色、动画速度与附近行星皆为游戏设定；示意图不拟合脉冲光变，也不是拍到中子星表面。</footer>`;
  const $ = s => dialog.querySelector(s);
  const plot = $('svg'), slider = $('input'), visibleLabel = $('label');
  const output = $('output'), note = $('[data-vela-note]');
  let mode = 'pulse', phase = 0, degrees = VELA.inclination;
  function refresh() {
    const pulse = mode === 'pulse';
    const signal = velaPulseAtPhase(phase);
    plot.replaceChildren();
    plot.setAttribute('aria-label', pulse ? '磁轴灯塔扫掠和模拟相位信号' : '钱德拉双弧拟合的视角投影示意');
    if (pulse) drawPulse(plot, phase); else drawWind(plot, degrees);
    visibleLabel.textContent = pulse ? '转过一圈的比例' : '视线与自转轴的夹角';
    const mark = pulse ? `模拟相位 ${Math.round(phase * 100)}% · ${signal.elapsedMs.toFixed(1)} ms` : `视角 ${degrees.toFixed(1)}°`;
    slider.setAttribute('aria-valuetext', mark);
    output.textContent = mark;
    note.textContent = pulse
      ? `每圈约 89.3 毫秒。拖动滑块：模型的磁轴与视线相差 ${signal.offset.toFixed(1)}°，${signal.intensity > .3 ? '辐射束掠过视线' : '辐射束未扫过当前视线'}。光束张角是示意。`
      : `2001 年钱德拉双弧拟合给出约 53.2°；改变视角只是在转动同一模型，不是从新方向拍摄。中央点不是几千 AU 宽的发光弧。`;
  }
  function selectMode(next) {
    mode = next;
    const pulse = mode === 'pulse';
    slider.min = pulse ? '0' : '8';
    slider.max = pulse ? '100' : '88';
    slider.step = pulse ? '1' : '0.1';
    slider.value = pulse ? String(phase*100) : String(degrees);
    for (const b of dialog.querySelectorAll('[data-vela-mode]')) {
      b.setAttribute('aria-pressed',String(b.dataset.velaMode === mode));
    }
    refresh();
  }
  for (const [key, text] of MODES) {
    const b = element(doc, 'button', text, {'data-vela-mode':key,'aria-pressed':'false'});
    b.addEventListener('click', () => selectMode(key));
    $('nav').appendChild(b);
  }
  for (const [text, url] of [
    ['钱德拉观测','https://www.chandra.harvard.edu/photo/2013/vela/index.html'],
    ['双弧论文','https://arxiv.org/abs/astro-ph/0007310'],
    ['周期观测','https://academic.oup.com/mnras/article/482/1/175/5106369'],
  ]) {
    const link = element(doc,'a',text,{href:url,target:'_blank',rel:'noopener noreferrer'});
    $('footer').append(' · ',link);
  }
  slider.addEventListener('input', () => {
    if (mode === 'pulse') phase = clamp(Number(slider.value)/100,0,1);
    else degrees = clamp(Number(slider.value),8,88);
    refresh();
  });
  $('[data-vela-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', event => event.stopPropagation());
  const Observer = doc.defaultView?.MutationObserver;
  const observer = Observer ? new Observer(() => { if (!button.isConnected && dialog.open) dialog.close(); }) : null;
  dialog.addEventListener('close', () => {
    observer?.disconnect();
    dialog.remove();
    onClose?.();
  }, { once:true });
  selectMode('pulse');
  doc.body.appendChild(dialog);
  dialog.showModal();
  observer?.observe(doc.body, { childList:true, subtree:true });
  return dialog;
}
function bindVelaButton(doc, id, resetInput, orbit = false) {
  const button = element(doc,'button','脉冲与星风',{
    class: orbit ? 'vela-observation-launch vela-orbit-launch' : 'btn-ghost vela-observation-launch',
    'data-vela-observation': id, 'aria-haspopup':'dialog',
  });
  const instance = { button, panel:null };
  button.addEventListener('keydown', event => {
    if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
  });
  button.addEventListener('click', () => {
    if (!instance.panel) instance.panel = openVela(button, resetInput, () => { instance.panel=null; });
  });
  return instance;
}
export function createVelaObservation(id, resetInput, doc = globalThis.document) {
  return id === VELA.exploreId && doc ? bindVelaButton(doc, id, resetInput).button : null;
}
export function syncVelaObservation(app, systemId, id, resetInput) {
  if (!app) return;
  const selected = isVelaOrbit(systemId, id);
  const existing = mounts.get(app);
  if (selected && existing) return;
  if (existing) {
    existing.panel?.close();
    existing.button.remove();
    mounts.delete(app);
  }
  if (!selected) return;
  const doc = app.ownerDocument;
  addStyle(doc);
  const instance = bindVelaButton(doc, id, resetInput, true);
  app.appendChild(instance.button);
  mounts.set(app, instance);
}
