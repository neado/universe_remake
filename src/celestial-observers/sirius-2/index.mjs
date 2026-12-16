import { createPlanetRenderer } from './planet.mjs';
import { style } from './style.mjs';

export const id = 'sirius-2';
export const route = 'atlas-orbit:sirius-2';

const views = {
  disk:    { yaw: -.02, pitch: .10, zoom: 1,    phase: 1.24, band: 0 },
  rift:    { yaw: .19,  pitch: .09, zoom: 3.21, phase: 1.51, band: 0 },
  storm:   { yaw: -.41, pitch: -.11,zoom: 2.56, phase: 1.04, band: 0 },
  pole:    { yaw: -2.25,pitch: 1.06, zoom: 3.60, phase: 1.29, band: 0 },
  dawn:    { yaw: -.78, pitch: -.45,zoom: 3.32, phase: 2.48, band: 0, dx: .91, dy: -.77, anchor: 3.32 },
  night:   { yaw: .36,  pitch: .17, zoom: .84,  phase: 2.80, band: 0, dx: .05 },
  relief:  { yaw: -.02, pitch: .10, zoom: 1,    phase: 1.24, band: 1 },
  thermal: { yaw: .44,  pitch: .14, zoom: 1.24, phase: .97, band: 2 },
};
const label = {
  disk: ['近轨全貌', '炽漠岩星', '循着明暗交界，寻找尘暴后断续的赤色火口。'],
  rift: ['赤焰断层', '赤焰断层', '裂隙沿谷底延伸，落在阴影里的热源仍会发光。'],
  storm: ['硅尘涡', '硅尘涡', '尘层悬在地表之上。转动视角，比较羽流与阴影的位置。'],
  pole: ['北境环山', '北境环山', '斜照下的环形山壁把盆地分成亮面和暗面。'],
  dawn: ['晨光掠境', '晨光掠境', '从低角度观察山脊剪影与跃出地平的第一缕光。'],
  night: ['残月弧', '残月弧', '逆光下，稀薄尘缘在岩星的夜侧勾出一道弧线。'],
  relief: ['高程图', '高程图', '青色指向低地，赭红色指向高地。相对高程不含绝对尺度。'],
  thermal: ['入射图', '入射图', '峰顶与谷底接收的光不同。地形遮挡示意，并非温度。'],
};
const fixed = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const pad = n => String(n).padStart(2, '0');
const icon = (path, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const orbit = 'M20.7 11a9 9 0 1 1-9.2-8M13 9c.9-5.6 5-8.5 8.7-6.7C23 6 19 10 13 9m1.6-1.2L9 13.4';
const frame = 'M8 3H3v5M16 3h5v5M3 16v5h5m8 0h5v-5M7 12h10m-5-5v10';
const back = 'M20 12H4m6-6-6 6 6 6';

export function mountSiriusII(host, { onExit = () => {} } = {}) {
  if (!host?.ownerDocument) throw new TypeError('An observer host element is required');
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const previous = doc.activeElement;
  const container = doc.createElement('section');
  container.dataset.observer = id;
  const root = container.attachShadow({ mode: 'open' });
  // All markup is static module metadata, not user input.
  root.innerHTML = `<style>${style}</style><main role="region" aria-label="天狼星 II 近轨观测">
    <canvas tabindex="0" aria-label="虚构岩星：方向键旋转，加减键缩放，H 隐藏界面，Esc 退出"></canvas>
    <div class="shade"></div>
    <p class="error" hidden role="alert"></p>
    <header>
      <div class="brand">${icon('M2 18 12 2l10 16-10-6-10 6Zm1-5 9-5 10 5M9 16l-1 5 4-2 4 2-1-5',30)} ATLAS DRIFT <span>近轨观测</span></div>
      <div class="toolbar"><button class="clean" title="H · 隐藏界面" aria-label="隐藏界面">${icon(frame)}</button>
      <button class="exit">${icon(back)} 退出观测 <kbd>Esc</kbd></button></div>
    </header>
    <aside>
      <p class="slug">SIRIUS &nbsp; II <i></i> <span>天狼星 II</span></p>
      <h2 aria-live="polite"></h2>
      <p class="caption"></p>
      <div class="scale" hidden><i></i><div><span>低</span><span>高</span></div></div>
      <div class="actions">
        <button class="motion" aria-pressed="false">${icon(orbit)} <span>环绕飞行</span></button>
        <button class="reset">复位</button>
      </div>
      <div class="solar">
        <label for="azimuth">光向角</label>
        <input id="azimuth" aria-label="光向角" type="range" min="0" max="180" step="1" value="71">
        <output for="azimuth"></output>
      </div>
    </aside>
    <div class="telemetry"><span class="coords"></span><span class="zoom"></span></div>
    <footer>
      <nav aria-label="观测模式">${Object.entries(label).map(([k,[name]], i) =>
          `<button data-view="${k}" aria-pressed="false"><span>${pad(i+1)}</span>${name}</button>`).join('')}</nav>
      <div class="bottombar">
        <p class="fact">天狼星 A / B 为真实双星 &nbsp;·&nbsp; 天狼星 II 是虚构天体</p>
        <p class="band"></p>
        <p class="hint">拖动旋转 &nbsp;·&nbsp; 滚轮缩放 &nbsp;·&nbsp; H 隐藏界面</p>
      </div>
    </footer>
  </main>`;
  host.append(container);
  const $ = selector => root.querySelector(selector);
  const main = $('main');
  const canvas = $('canvas');
  const error = $('.error');
  let renderer;
  try { renderer = createPlanetRenderer(canvas); }
  catch { error.hidden = false; error.textContent = '此设备无法启动 WebGL，仍可安全退出。'; }
  let dead = false;
  let selected = 'disk';
  let state = { ...views.disk };
  let drawRequest = 0;
  let pointer = null;
  let flying = false;
  let last = 0;
  let quiet = false;
  const events = new AbortController();
  const listen = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: events.signal });
  const wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  function draw(now) {
    drawRequest = 0;
    if (dead) return;
    if (flying) {
      if (last) state.yaw = wrap(state.yaw + Math.min(160, now - last) * .00018);
      last = now;
      render();
    }
    if (renderer) renderer.draw(state, flying || !!pointer, quiet);
    $('.coords').textContent = `LON ${Math.round(state.yaw * 180 / Math.PI)}° · LAT ${Math.round(state.pitch * 180 / Math.PI)}°`;
    $('.zoom').textContent = `${state.zoom.toFixed(2)}×`;
    const angle = Math.round(state.phase*180/Math.PI);
    $('#azimuth').value = String(angle);
    $('output').textContent = angle + '°';
  }
  function render() {
    if (!dead && !drawRequest) drawRequest = win.requestAnimationFrame(draw);
  }
  function move(next) {
    flying = next && !!renderer && error.hidden;
    last = 0;
    $('.motion').setAttribute('aria-pressed',String(flying));
    $('.motion span').textContent = flying ? '暂停飞行' : '环绕飞行';
    render();
  }
  function select(key) {
    if (dead || !Object.hasOwn(views,key)) return false;
    move(false);
    selected = key;
    state = { ...views[key] };
    const [,name,caption] = label[key];
    $('h2').textContent = name;
    $('.caption').textContent = caption;
    $('.band').textContent = ['可见光艺术模拟','相对高程 · 假色','入射光代理 · 假色'][state.band];
    const scale = $('.scale');
    scale.hidden = !state.band;
    scale.dataset.band = String(state.band);
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === key));
    render();
    return true;
  }
  function clean(next) {
    quiet = next && error.hidden;
    main.classList.toggle('quiet',quiet);
    if (quiet) canvas.focus({preventScroll:true});
    render();
  }
  function rotate(x,y) {
    state.yaw = wrap(state.yaw + x);
    state.pitch = fixed(state.pitch + y,-1.51,1.51);
    render();
  }
  function zoom(factor) { state.zoom = fixed(state.zoom * factor, .58, 4.7); render(); }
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
  listen(root,'click',e=>{
    const b = e.target.closest('button');
    if (b?.classList.contains('exit')) exit();
    else if (b?.classList.contains('motion')) move(!flying);
    else if (b?.classList.contains('clean')) clean(true);
    else if (b?.classList.contains('reset')) select(selected);
    else if (b?.dataset.view) select(b.dataset.view);
  });
  listen($('#azimuth'),'input',e=>{ state.phase=e.target.valueAsNumber*Math.PI/180; render(); });
  listen(root, 'keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase() === 'h') { e.preventDefault(); e.stopPropagation(); clean(!quiet); return; }
    if (e.target !== canvas) return;
    const actions = {
      ArrowLeft: () => rotate(-.12,0), ArrowRight: () => rotate(.12,0),
      ArrowUp: () => rotate(0,.12), ArrowDown: () => rotate(0,-.12),
      '+': () => zoom(1.13), '=': () => zoom(1.13), '-': () => zoom(1 / 1.13),
      ' ': () => move(!flying),
    };
    if (Object.hasOwn(actions,e.key)) { e.preventDefault(); e.stopPropagation(); actions[e.key](); }
  });
  listen(canvas,'pointerdown',e=>{
    if (pointer || e.button !== 0) return;
    pointer = { id: e.pointerId, x:e.clientX, y:e.clientY, dragged:false };
    canvas.setPointerCapture(e.pointerId);
  });
  listen(canvas,'pointermove',e=>{
    if (e.pointerId !== pointer?.id) return;
    if (!pointer.dragged && Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)<3) return;
    pointer.dragged = true;
    const gain=.005/state.zoom;
    rotate((pointer.x-e.clientX)*gain,(e.clientY-pointer.y)*gain);
    pointer.x=e.clientX; pointer.y=e.clientY;
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    listen(canvas,event,e=>{
      if (e.pointerId !== pointer?.id) return;
      if (quiet && !pointer.dragged && event==='pointerup') clean(false);
      pointer=null; render();
    });
  }
  listen(canvas,'wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(-fixed(e.deltaY,-160,160)*.0025));
  },{passive:false});
  listen(canvas,'webglcontextlost',e=>{
    e.preventDefault();
    move(false); clean(false); error.hidden=false; error.textContent='图形上下文已中断；请退出后重新进入。';
  });
  select('disk');
  canvas.focus({preventScroll:true});
  return Object.freeze({ select,destroy,getView:()=>({ selected,...state,flying,quiet }) });
}
