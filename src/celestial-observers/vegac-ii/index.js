import { clamp, describe, limits, measure, target } from './optics.js';
import { renderField, renderStar } from './renderer.js';
import { style } from './style.js';

export { target };
const pct = value => (100 * value).toFixed(1) + '%';
const radii = [2.475, 2.084, 1.771, 1.604];
const lensNames = ['冰原', '全环', '环缘', '微隙'];

function template() {
  return `<style>${style}</style>
    <section aria-label="Vega-M2 环掩星观测仪">
      <div class="stage">
        <canvas id="field" aria-hidden="true"></canvas>
        <canvas id="star" aria-hidden="true"></canvas>
        <header>
          <div class="title">
            <small>VEGA-M2 &nbsp; / &nbsp; ORBITAL OPTICS</small>
            <h2>星光穿过冰环</h2>
          </div>
          <button type="button" id="exit" aria-label="退出观测">退出观测 <span>×</span></button>
        </header>
        <div class="lower">
          <div class="lens" role="group" aria-label="构图">
            ${lensNames.map((name, n) => `<button type="button" data-lens="${n}">${name}</button>`).join('')}
          </div>
          <span class="label">Vega c / Vega-M2 · 虚构系统</span>
        </div>
      </div>
      <div class="console">
        <div class="reading">
          <small>背景星透射率 · 模型</small>
          <output id="transmission" for="radius opening"></output>
          <div class="depth">法向光深 <b id="tau"></b></div>
          <button type="button" id="pin">记下读数</button>
        </div>
        <div class="track">
          <div class="line"><strong id="zone"></strong><span id="radial"></span></div>
          <div class="graph">
            <canvas id="plot" aria-hidden="true"></canvas>
            <input id="radius" type="range" aria-label="沿环半径移动背景星" min="1120" max="2520" step="1">
          </div>
          <div class="shortcuts" role="group" aria-label="测光位置">
            ${['主环', '环隙', '狭缝', '环外'].map((name, i) => `<button type="button" data-point="${3-i}">${name}</button>`).join('')}
          </div>
        </div>
        <div class="angle">
          <div class="line"><label for="opening">环面张角</label><b id="degrees"></b></div>
          <input id="opening" type="range" min="5" max="65" step="1" aria-label="视线与环面夹角绝对值">
          <div class="sides" role="group" aria-label="模拟观测侧">
            <button type="button" data-side="1">北侧</button>
            <button type="button" data-side="-1">南侧</button>
          </div>
        </div>
        <div class="hint" aria-live="polite" id="hint"></div>
      </div>
    </section>`;
}

function plot(canvas, reading, pinned) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
  const d = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
  const ctx = canvas.getContext('2d');
  ctx.scale(d, d);
  const dx = r => (r - limits.min) / (limits.max - limits.min) * (w - 8) + 4;
  const dy = t => h - 5 - t * (h - 10);
  ctx.strokeStyle = '#46617473';
  for (const t of [0, 0.5, 1]) {
    ctx.beginPath(); ctx.moveTo(4, dy(t)); ctx.lineTo(w - 4, dy(t)); ctx.stroke();
  }
  const gradient = ctx.createLinearGradient(0, 4, 0, h);
  gradient.addColorStop(0, '#71e0ee40'); gradient.addColorStop(1, '#7cc9e300');
  const curve = new Path2D();
  for (let i = 0; i <= 840; i++) {
    const r = clamp(limits.min + i / 840 * (limits.max - limits.min), limits.min, limits.max);
    const point = measure(r, reading.opening);
    curve.lineTo(dx(r), dy(point.transmission));
  }
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = '#9de7ec'; ctx.stroke(curve);
  curve.lineTo(w - 4, h); curve.lineTo(4, h);
  ctx.fillStyle = gradient; ctx.fill(curve);
  for (const point of [pinned, reading]) {
    if (!point) continue;
    const x = dx(point.radius), y = dy(point.transmission);
    ctx.strokeStyle = ctx.fillStyle = point === reading ? '#ffd495' : '#e8e6f5';
    ctx.setLineDash(point === reading ? [] : [2, 3]);
    ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x, h); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

/** Host provides a dedicated, sized element. No mutation of host children,
 * saves, shared renderer or global inputs; call dispose() on a host transition. */
export function mountVegaM2(host, { onExit = () => {} } = {}) {
  if (!(host instanceof HTMLElement) || typeof onExit !== 'function') throw new TypeError('Expected an HTML host and exit callback');
  const restore = document.activeElement;
  const root = document.createElement('div');
  root.style.cssText = 'width:100%;height:100%;display:block;overflow:auto';
  const view = root.attachShadow({ mode: 'open' });
  view.innerHTML = template();
  host.append(root);
  const get = id => view.getElementById(id);
  const stage = view.querySelector('.stage');
  const state = { radius: 2.475, opening: 25, lens: 0, anchor: 1.78 };
  let camera, pinned, disposed = false, frame, idle;
  const snapshot = () => ({ ...measure(state.radius, state.opening), lens: state.lens, pinned: pinned && { ...pinned } });
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal });
  const redraw = () => {
    if (disposed) return;
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1620 / bounds.width, 1150 / bounds.height);
    for (const canvas of [get('field'), get('star')]) {
      canvas.width = Math.max(1, Math.round(bounds.width * scale));
      canvas.height = Math.max(1, Math.round(bounds.height * scale));
    }
    camera = renderField(get('field'), state);
    update();
  };
  const schedule = () => {
    clearTimeout(idle);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(redraw);
  };
  const update = () => {
    const reading = measure(state.radius, state.opening);
    get('radius').value = Math.round(state.radius * 1000);
    get('opening').value = Math.abs(state.opening);
    get('zone').textContent = describe(state.radius);
    get('radial').textContent = state.radius.toFixed(3) + ' Rₚ';
    get('radius').setAttribute('aria-valuetext', describe(state.radius) + '，母星半径的 ' + state.radius.toFixed(3) + ' 倍');
    get('opening').setAttribute('aria-valuetext', Math.abs(state.opening) + ' 度');
    get('transmission').textContent = pct(reading.transmission);
    get('tau').textContent = reading.depth.toFixed(3);
    get('degrees').textContent = (state.opening > 0 ? '+' : '−') + Math.abs(state.opening) + '°';
    for (const btn of view.querySelectorAll('[data-lens]')) btn.setAttribute('aria-pressed', String(+btn.dataset.lens === state.lens));
    for (const btn of view.querySelectorAll('[data-side]')) btn.setAttribute('aria-pressed', String(+btn.dataset.side === Math.sign(state.opening)));
    for (const btn of view.querySelectorAll('[data-point]')) btn.setAttribute('aria-pressed', String(radii[+btn.dataset.point] === state.radius));
    get('pin').textContent = pinned ? '清除对照' : '记下读数';
    let hint = '拖动曲线上的金线，让背景星穿过不同环带。试着对比主环和环隙。';
    if (pinned) {
      const delta = (reading.transmission - pinned.transmission) * 100;
      hint = `对照：${describe(pinned.radius)} ${pinned.radius.toFixed(3)} Rₚ，${pinned.opening}°，透射率 ${pct(pinned.transmission)}。当前相差 ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} 个百分点。`;
    }
    get('hint').textContent = hint;
    plot(get('plot'), reading, pinned);
    if (camera) renderStar(get('star'), camera, reading);
  };
  const move = radius => {
    state.radius = radius;
    if (state.lens === 3 && Math.abs(state.anchor - radius) > 0.31) {
      state.anchor = radius;
      schedule();
    } else update();
  };
  const ro = new ResizeObserver(schedule);
  ro.observe(stage);
  listen(get('radius'), 'input', event => move(+event.target.value / 1000));
  // Keep the analytical profile live while the slider moves. Coalesce expensive
  // radiance renders during drag; always draw the final geometry on release.
  listen(get('opening'), 'input', event => {
    state.opening = Math.sign(state.opening) * +event.target.value;
    update();
    clearTimeout(idle);
    idle = setTimeout(schedule, 120);
  });
  listen(get('opening'), 'change', schedule);
  listen(get('pin'), 'click', () => { pinned = pinned ? null : measure(state.radius, state.opening); update(); });
  for (const btn of view.querySelectorAll('[data-lens]')) listen(btn, 'click', () => {
    state.lens = +btn.dataset.lens;
    state.anchor = state.lens === 3 ? state.radius : 1.78;
    schedule();
  });
  for (const btn of view.querySelectorAll('[data-side]')) listen(btn, 'click', () => {
    state.opening = +btn.dataset.side * Math.abs(state.opening); schedule();
  });
  for (const btn of view.querySelectorAll('[data-point]')) listen(btn, 'click', () => move(radii[+btn.dataset.point]));
  function dispose() {
    if (disposed) return;
    disposed = true;
    ro.disconnect(); abort.abort(); clearTimeout(idle); cancelAnimationFrame(frame); root.remove();
    if (restore instanceof HTMLElement && restore.isConnected) restore.focus({ preventScroll: true });
  }
  function exit() {
    if (disposed) return;
    const final = snapshot(); dispose(); onExit(final);
  }
  listen(view, 'keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); exit(); }
  });
  listen(view, 'keyup', event => event.stopPropagation());
  listen(get('exit'), 'click', exit);
  update(); schedule(); get('exit').focus({ preventScroll: true });
  return { snapshot, exit, dispose };
}
