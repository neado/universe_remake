import { kerrCriticalCurve, SCHWARZSCHILD_SCREEN_RADIUS, KERR_SPIN_LIMIT } from '../data/kerr-critical-curve.js';

const ATLAS = 'gargantua-star', EXPLORE = 'bh-core';
const mounts = new WeakMap();
const cx = 178, cy = 128, scale = 19;
const px = x => cx + scale * x, py = y => cy - scale * y;
const path = p => 'M' + p.map(([x,y]) => px(x).toFixed(3) + ',' + py(y).toFixed(3)).join('L') + 'Z';
const unit = ' r_g';
const presets = [
  ['zero','无自旋',0,90],
  ['pole','高速 · 沿轴',KERR_SPIN_LIMIT,0],
  ['edge','高速 · 侧视',KERR_SPIN_LIMIT,90],
];
const css = [
  '.gargantua-launch{min-height:40px;color:#ffe3b5;background:#1e1a1d;border:1px solid #bd89596e;border-radius:9px;padding:.4em .75em;white-space:normal;cursor:pointer}',
  '.gargantua-orbit-launch{position:fixed;top:105px;left:max(61px,env(safe-area-inset-left));max-width:calc(100vw - 79px);z-index:25}',
  '.gargantua-launch:focus-visible,.gargantua-observatory :is(button,input,a):focus-visible{outline:2px solid #ffdf9b;outline-offset:3px}',
  '.gargantua-observatory{box-sizing:border-box;max-width:97vw;width:770px;max-height:95dvh;overflow:auto;margin:auto;padding:clamp(14px,3vw,25px);border:1px solid #b4825688;border-radius:15px;box-shadow:0 20px 75px #000a;color:#f0f1f6;background:radial-gradient(ellipse at top left,#231a27,#0a101a 77%);font:14px/1.47 system-ui,sans-serif;letter-spacing:normal;text-align:left}',
  '.gargantua-observatory::backdrop{background:#05070cae}',
  '.gargantua-observatory header,.gargantua-observatory label,.gargantua-presets{display:flex;justify-content:space-between;align-items:center;gap:8px}',
  '.gargantua-observatory h2{font-size:clamp(18px,3.2vw,23px);line-height:1.24;margin:.2em 0 .28em;color:#ffe8c3}',
  '.gargantua-observatory small{color:#efc68f;letter-spacing:.08em}',
  '.gargantua-observatory button{color:#e8eff9;background:#141c29;border:1px solid #475871;border-radius:8px;padding:.38em .55em;min-height:40px;font:inherit;white-space:nowrap;cursor:pointer}',
  '.gargantua-observatory button[aria-pressed=true]{border-color:#f0ae69;background:#583521;color:#fff2d3}',
  '.gargantua-body{display:grid;grid-template-columns:minmax(0,1.17fr) minmax(0,1fr);gap:15px;align-items:center;margin:.6em 0}',
  '.gargantua-visual{min-width:0;text-align:center}.gargantua-visual svg{display:block;width:100%;max-height:335px;margin:auto}',
  '.gargantua-legend{display:flex;justify-content:center;gap:1em;flex-wrap:wrap;font-size:12px;color:#c7d5e8;margin:.15em 0}',
  '.gargantua-legend span::before{content:"";display:inline-block;width:1.3em;margin-right:.35em;vertical-align:.25em;border-top:2px solid #ffc786}',
  '.gargantua-legend span+span::before{border-top:2px dashed #81c6f1}',
  '.gargantua-observatory label{margin:.45em 0;font-weight:600}',
  '.gargantua-observatory output,.gargantua-stats strong{color:#ffdaaa;font-variant-numeric:tabular-nums}',
  '.gargantua-observatory input[type=range]{width:100%;display:block;min-height:32px;accent-color:#f4c280;touch-action:pan-y;cursor:pointer;margin:0}',
  '.gargantua-stats{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:.65em 0 0}',
  '.gargantua-stats div{background:#172130;padding:.36em .62em;border-radius:.45em}.gargantua-stats dt{color:#b9cbe1;font-size:12px}.gargantua-stats dd{margin:0;font-size:16px}',
  '.gargantua-coord{font-size:12.5px;color:#b9cbe1;margin:.35em 0 0}',
  '.gargantua-observatory footer{border-top:1px solid #7890ac5c;margin-top:.5em;padding-top:.5em}',
  '.gargantua-observatory footer p{color:#c3d0de;font-size:12.5px;margin:.3em 0}',
  '.gargantua-observatory footer b{color:#f5dcb6}',
  '.gargantua-observatory footer a{color:#9ad6fa;text-underline-offset:3px}',
  '@media(max-width:610px){.gargantua-body{grid-template-columns:minmax(0,1fr);gap:3px}.gargantua-visual svg{height:min(214px,28dvh)}.gargantua-orbit-launch{top:113px;left:max(57px,env(safe-area-inset-left))}}',
  '@media(max-width:378px){.gargantua-observatory{font-size:13px}.gargantua-presets{justify-content:flex-start;flex-wrap:wrap}}',
].join('\n');

const grid = [-6,-4,-2,0,2,4,6].map(n => {
  const x = px(n), y = py(n);
  return '<path stroke="#7693b1" stroke-opacity="' + (n === 0 ? '.62' : '.22') + '"' + ' d="M' + x + ' 14V242M31 ' + y + 'H327"/>' +
    '<text x="' + x + '" y="260" text-anchor="middle">' + n + '</text>' +
    (n ? '<text x="15" y="' + (y + 4) + '" text-anchor="middle">' + n + '</text>' : '');
}).join('');

function addStyle(doc) {
  if (doc.getElementById('gargantua-observation-style')) return;
  const s = doc.createElement('style');
  s.id = 'gargantua-observation-style';
  s.textContent = css;
  doc.head.append(s);
}

function openObservation(button, resetInput, closing) {
  const doc = button.ownerDocument;
  if (doc.querySelector('dialog.gargantua-observatory[open]')) return null;
  resetInput?.();
  addStyle(doc);
  const panel = doc.createElement('dialog');
  panel.className = 'gargantua-observatory';
  panel.setAttribute('aria-labelledby', 'gargantua-title');
  panel.innerHTML = '<header><div><small>虚构天体 / 广义相对论模型</small><h2 id="gargantua-title">卡冈图雅 · 光线捕获边界</h2></div><button data-gargantua-close type="button">关闭</button></header>' +
    '<div class="gargantua-body"><div class="gargantua-visual">' +
    '<svg viewBox="0 0 366 276" role="img" aria-label="远处观察者像平面上的光线捕获临界曲线；横纵坐标以引力半径为单位">' +
    '<rect x="31" y="14" width="296" height="228" rx="7" fill="#080d16" stroke="#425570"/>' +
    '<g fill="#aebfd4" font-size="10">' + grid + '</g>' +
    '<g fill="#a9c1db" font-size="12"><text x="342" y="260">α</text><text x="26" y="12" text-anchor="middle">β</text></g>' +
    '<path data-gargantua-curve fill="#e6aa611e" stroke="#ffc786" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<circle data-gargantua-reference cx="' + cx + '" cy="' + cy + '" r="' + (SCHWARZSCHILD_SCREEN_RADIUS * scale) + '" fill="none" stroke="#81c6f1" stroke-width="1.4" stroke-dasharray="5 4"/>' +
    '<path data-gargantua-displacement fill="none" stroke="#ffc786" stroke-width="1" stroke-dasharray="3 3"/>' +
    '<circle data-gargantua-mid cy="' + cy + '" r="3" fill="#ffdda9" stroke="#141927"/></svg>' +
    '<div class="gargantua-legend"><span>当前模型</span><span>同质量 · 无自旋</span></div></div>' +
    '<section aria-label="黑洞模型参数"><label for="gargantua-spin">自旋 a*<output data-gargantua-spin-label for="gargantua-spin"></output></label>' +
    '<input id="gargantua-spin" autofocus type="range" min="0" max="99" value="99">' +
    '<label for="gargantua-inclination">视线与自旋轴夹角<output data-gargantua-inc-label for="gargantua-inclination"></output></label>' +
    '<input id="gargantua-inclination" type="range" min="0" max="90" value="60">' +
    '<div class="gargantua-presets">' + presets.map(([k,label]) => '<button type="button" data-gargantua-preset="' + k + '" aria-pressed="false">' + label + '</button>').join('') + '</div>' +
    '<dl class="gargantua-stats"><div><dt>临界曲线横宽</dt><dd><strong data-gargantua-width></strong></dd></div><div><dt>横向中点偏移</dt><dd><strong data-gargantua-offset></strong></dd></div></dl>' +
    '<p class="gargantua-coord">视界径向坐标：<span data-gargantua-horizon></span>。这是黑洞附近的坐标，不是图上的半径。单位 r_g = GM/c²。</p></section></div>' +
    '<footer><p data-gargantua-boundary><b>模型与观测不同：</b>实线标出远处光线被捕获与逃逸的分界，不绘制亮度。卡冈图雅是虚构的，飞行画面的发光盘与光弧是艺术近似。</p>' +
    '<p><b>真实观测参照：</b>EHT 在 1.3 毫米重建的是亮发射环：<a href="https://doi.org/10.3847/2041-8213/ab0ec7" target="_blank" rel="noopener noreferrer">M87*</a> 42 ± 3 微角秒，<a href="https://doi.org/10.3847/2041-8213/ac6674" target="_blank" rel="noopener noreferrer">Sgr A*</a> 51.8 ± 2.3 微角秒。亮环并不是事件视界，也不能直接等同于临界曲线。</p>' +
    '<p><a href="https://doi.org/10.1103/PhysRevD.101.044031" target="_blank" rel="noopener noreferrer">克尔透镜方程</a> · <a href="https://doi.org/10.1088/0264-9381/32/6/065001" target="_blank" rel="noopener noreferrer">电影成像模型</a></p></footer>';
  const get = s => panel.querySelector(s);
  const spin = get('#gargantua-spin'), inclination = get('#gargantua-inclination');
  const controls = Array.from(panel.querySelectorAll('[data-gargantua-preset]'));
  function update() {
    const a = Number(spin.value) / 100, theta = Number(inclination.value);
    const model = kerrCriticalCurve(a, theta);
    const delta = model.displacement;
    get('[data-gargantua-spin-label]').textContent = a.toFixed(2);
    get('[data-gargantua-inc-label]').textContent = theta + '°';
    spin.setAttribute('aria-valuetext', a.toFixed(2));
    inclination.setAttribute('aria-valuetext', theta + ' 度');
    get('[data-gargantua-width]').textContent = model.width.toFixed(2) + unit;
    get('[data-gargantua-offset]').textContent = (delta > .005 ? '+' : '') + delta.toFixed(2) + unit;
    get('[data-gargantua-horizon]').textContent = model.outerHorizon.toFixed(2) + unit;
    get('[data-gargantua-curve]').setAttribute('d', path(model.curve));
    get('[data-gargantua-mid]').setAttribute('cx', px(delta));
    get('[data-gargantua-displacement]').setAttribute('d', 'M' + cx + ' ' + cy + 'H' + px(delta));
    for (const [i, ctrl] of controls.entries()) {
      const [, , a0, theta0] = presets[i];
      ctrl.setAttribute('aria-pressed', String(a === a0 && (a0 === 0 || theta === theta0)));
    }
  }
  spin.addEventListener('input', update);
  inclination.addEventListener('input', update);
  for (const [i, ctrl] of controls.entries()) {
    ctrl.addEventListener('click', () => {
      const [, , a, theta] = presets[i];
      spin.value = String(Math.round(a * 100));
      inclination.value = String(theta);
      update();
    });
  }
  panel.addEventListener('keydown', e => e.stopPropagation());
  get('[data-gargantua-close]').addEventListener('click', () => panel.close());
  const verifyRoute = () => {
    if (panel.open && (!button.isConnected || doc.body.classList.contains('session-active'))) panel.close();
  };
  const observer = new doc.defaultView.MutationObserver(verifyRoute);
  const sessionObserver = new doc.defaultView.MutationObserver(verifyRoute);
  panel.addEventListener('close', () => {
    observer.disconnect();
    sessionObserver.disconnect();
    panel.remove();
    closing(panel);
    if (button.isConnected && !doc.body.classList.contains('session-active')) button.focus({preventScroll:true});
  }, { once:true });
  update();
  doc.body.append(panel);
  panel.showModal();
  observer.observe(doc.body, { childList:true, subtree:true });
  sessionObserver.observe(doc.body, { attributes:true, attributeFilter:['class'] });
  return panel;
}

function attachButton(doc, id, resetInput, orbit) {
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = orbit ? 'gargantua-launch gargantua-orbit-launch' : 'gargantua-launch';
  button.dataset.gargantuaObservation = id;
  button.setAttribute('aria-haspopup','dialog');
  button.textContent = '光线捕获 · 自旋对照';
  const entry = { button, panel:null };
  button.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  });
  button.addEventListener('click', () => {
    if (!entry.panel?.open) entry.panel = openObservation(button, resetInput, panel => {
      if (entry.panel === panel) entry.panel = null;
    });
  });
  return entry;
}

export function createGargantuaObservation(id, resetInput, doc = globalThis.document) {
  if (!doc || id !== EXPLORE) return null;
  addStyle(doc);
  return attachButton(doc, id, resetInput, false).button;
}

export function syncGargantuaObservation(app, systemId, id, resetInput) {
  if (!app) return;
  const enabled = systemId === 'gargantua' && id === ATLAS;
  const active = mounts.get(app);
  if (active) {
    if (enabled) return;
    active.panel?.close();
    active.button.remove();
    mounts.delete(app);
  }
  if (!enabled) return;
  addStyle(app.ownerDocument);
  const mount = attachButton(app.ownerDocument, id, resetInput, true);
  app.append(mount.button);
  mounts.set(app, mount);
}
