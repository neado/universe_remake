import { createPlanetRenderer } from './planet.mjs';
import { style } from './style.mjs';

export const id = 'sirius-2';
export const route = 'atlas-orbit:sirius-2';

const optical = Object.freeze({ yaw: -.35, pitch: .15, zoom: 1, phase: 0, band: 0 });
const views = Object.freeze({
  disk: optical,
  rift: { yaw: .69, pitch: -.12, zoom: 2.35, phase: -.19, band: 0 },
  pole: { yaw: -.95, pitch: .95, zoom: 1.20, phase: .26, band: 0 },
  dawn: { yaw: .25, pitch: -.15, zoom: 1.12, phase: 1.43, band: 0 },
  night: { yaw: 1.82, pitch: .27, zoom: 1.02, phase: 2.45, band: 0 },
  relief: { yaw: .42, pitch: -.14, zoom: 1.65, phase: -.36, band: 1 },
  thermal: { yaw: -.71, pitch: .22, zoom: 1.04, phase: .94, band: 2 },
});
const label = {
  disk: ['白光全貌', '风蚀台地与干燥尘雾', '可见光 / 01'],
  rift: ['裂谷近景', '放大天然沟谷与横向沙纹', '可见光 / 02'],
  pole: ['北部台地', '高纬地表与撞击盆地', '可见光 / 03'],
  dawn: ['晨昏线', '低角度光照突出地貌阴影', '可见光 / 04'],
  night: ['夜侧薄弧', '对照近暗面与受照尘缘', '可见光 / 05'],
  relief: ['相对高程', '红褐为高，青蓝为低；无绝对高程标定。', '假色 / 06'],
  thermal: ['辐照代理', '以入射角为输入，无热惯量或大气输运。', '假色 / 07'],
};
const fixed = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function mountSiriusII(host, { onExit = () => {} } = {}) {
  if (!host?.ownerDocument) throw new TypeError('An observer host element is required');
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const previous = doc.activeElement;
  const container = doc.createElement('section');
  container.dataset.observer = id;
  const root = container.attachShadow({ mode: 'open' });
  // All interpolated markup is static metadata from this module.
  root.innerHTML = `<style>${style}</style><main role="region" aria-label="天狼星 II 近轨观测">
    <header><div><p class="brand"><b></b> ATLAS DRIFT <span> / 近轨观测</span></p>
    <h1>天狼星 II<span>炽漠岩星</span></h1></div><div class="right"><small>ATLAS-ORBIT · SIR/02</small><button class="exit">退出观测 <kbd>Esc</kbd></button></div></header>
    <div class="body"><div class="screen">
      <canvas tabindex="0" aria-label="虚构行星的可交互轨道视图；方向键旋转，加减键缩放"></canvas>
      <p class="error" hidden role="alert"></p>
      <i class="bracket tl"></i><i class="bracket tr"></i><i class="bracket bl"></i><i class="bracket br"></i>
      <div class="stamp"><span>○</span> <strong class="band"></strong><small>程序地貌 · 科学示意</small></div>
      <div class="telemetry"><span class="coords"></span><span class="zoom"></span></div>
      <p class="hint">拖拽旋转 / 滚轮缩放</p>
    </div><aside>
      <div class="current"><p class="tag">当前观测</p><h2 aria-live="polite"></h2><p class="caption"></p><div class="scale" hidden><i></i><div><span>低</span><span>高</span></div></div></div>
      <nav aria-label="观测模式">${Object.entries(label).map(([k, [name]], i) =>
        `<button data-view="${k}" aria-pressed="false"><span>0${i + 1}</span>${name}</button>`).join('')}</nav>
      <p class="note">真实系统：天狼星 A / B。<br>天狼星 II 是虚构天体，不是系外行星观测。<br>光照、尘缘和地形均为示意。</p>
    </aside></div></main>`;
  host.append(container);
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas');
  const error = $('.error');
  let renderer;
  try { renderer = createPlanetRenderer(canvas); }
  catch { error.hidden = false; error.textContent = '此设备无法启动 WebGL，仍可安全退出。'; }
  let dead = false;
  let selected = 'disk';
  let state = { ...optical };
  let drawRequest = 0;
  let pointer = null;
  const events = new AbortController();
  const listen = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: events.signal });
  function draw() {
    drawRequest = 0;
    if (dead) return;
    if (renderer) renderer.draw(state);
    $('.coords').textContent = `LON ${Math.round(state.yaw * 180 / Math.PI)}° · LAT ${Math.round(state.pitch * 180 / Math.PI)}°`;
    $('.zoom').textContent = `${state.zoom.toFixed(2)}×`;
  }
  function render() {
    if (!dead && !drawRequest) drawRequest = win.requestAnimationFrame(draw);
  }
  function select(key) {
    if (dead || !Object.hasOwn(views, key)) return false;
    selected = key;
    state = { ...views[key] };
    const [name, caption, band] = label[key];
    $('h2').textContent = name;
    $('.caption').textContent = caption;
    $('.band').textContent = band;
    const scale = $('.scale');
    scale.hidden = !state.band;
    scale.dataset.band = String(state.band);
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === key ? 'true' : 'false');
    render();
    return true;
  }
  function rotate(x, y) {
    const turn = 2 * Math.PI;
    state.yaw = ((state.yaw + x + Math.PI) % turn + turn) % turn - Math.PI;
    state.pitch = fixed(state.pitch + y, -1.35, 1.35);
    render();
  }
  function zoom(factor) { state.zoom = fixed(state.zoom * factor, .68, 3.1); render(); }
  function destroy() {
    if (dead) return;
    dead = true;
    if (drawRequest) win.cancelAnimationFrame(drawRequest);
    events.abort();
    resize.disconnect();
    renderer?.dispose();
    const returnFocus = root.activeElement !== null || doc.activeElement === container;
    container.remove();
    if (returnFocus && previous?.isConnected && typeof previous.focus === 'function') previous.focus();
  }
  function exit() { if (!dead) { destroy(); onExit(); } }
  const resize = new win.ResizeObserver(render);
  resize.observe(canvas);
  listen(root, 'click', e => {
    const button = e.target.closest('button');
    if (button?.classList.contains('exit')) exit();
    else if (button?.dataset.view) select(button.dataset.view);
  });
  listen(root, 'keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); return; }
    if (e.target !== canvas) return;
    const action = {
      ArrowLeft: () => rotate(-.12, 0), ArrowRight: () => rotate(.12, 0),
      ArrowUp: () => rotate(0, .12), ArrowDown: () => rotate(0, -.12),
      '+': () => zoom(1.13), '=': () => zoom(1.13), '-': () => zoom(1 / 1.13),
    }[e.key];
    if (action) { e.preventDefault(); e.stopPropagation(); action(); }
  });
  listen(canvas, 'pointerdown', e => {
    if (pointer || e.button !== 0) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  listen(canvas, 'pointermove', e => {
    if (e.pointerId !== pointer?.id) return;
    rotate((pointer.x - e.clientX) * .006, (e.clientY - pointer.y) * .006);
    pointer.x = e.clientX; pointer.y = e.clientY;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(canvas, event, e => { if (e.pointerId === pointer?.id) pointer = null; });
  }
  listen(canvas, 'wheel', e => {
    e.preventDefault();
    zoom(Math.exp(-fixed(e.deltaY, -160, 160) * .0025));
  }, { passive: false });
  listen(canvas, 'webglcontextlost', e => {
    e.preventDefault(); error.hidden = false; error.textContent = '图形上下文已中断；请退出后重新进入。';
  });
  select('disk');
  canvas.focus();
  return Object.freeze({ select, destroy, getView: () => ({ selected, ...state }) });
}
