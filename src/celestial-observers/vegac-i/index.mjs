import { ID, ROUTE, DESTINATION, clamp, compareAtSameLight, prepareField, read, views } from './field.mjs';
import { sky, host, surface, trace, projection } from './optics.mjs';
import { styles } from './style.mjs';
export { ID, ROUTE, DESTINATION };

const channels = {
  visual: ['可见光', '模拟色 · 地形明暗增强'],
  albedo: ['反照率', '模型伪色 · 0.12 至 0.90'],
  heat: ['热平衡', '伪色 100–310 K · 暗面无值'],
};

const template = `
  <style>${styles}</style>
  <main tabindex="-1" aria-label="织女星 Vega-M1 观测">
    <div class="frame">
      <canvas class="scene" tabindex="0" aria-label="点取月面采样，或用方向键移动测点"></canvas>
      <div class="veil"></div>
      <header>
        <div class="kicker">
          <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">
            <circle cx="16" cy="16" r="10"/>
            <path d="M5 17C-4 27 10 26 20 20S37 5 24 10M14 2v6m-3-3h6"/>
            <circle cx="23" cy="27" r="1" fill="currentColor"/>
          </svg> ATLAS DRIFT &nbsp; / &nbsp; VEGA C
        </div>
        <h1>Vega-M1</h1>
        <p>冰月测温 &nbsp; / &nbsp; 虚构卫星</p>
      </header>
      <nav class="stations" aria-label="观测机位">
        ${views.map((v, i) => `<button type="button" data-view="${i}"><span>0${i + 1}</span>${v.name}</button>`).join('')}
      </nav>
      <section class="readout" aria-label="月面数据">
        <div class="small">TRANSECT <span class="coords"></span></div>
        <h2></h2>
        <p class="tip"></p>
        <div class="chart">
          <label>反照率剖面 <output id="albedo"></output></label>
          <canvas class="graph" width="468" height="110" aria-label="沿测点所在纬线的反照率，金线为测点"></canvas>
        </div>
        <div class="pair">入射余弦 <output id="mu"></output></div>
        <div class="pair">温度推演 <output class="heat" id="temp"></output></div>
        <div class="compare">
          <button type="button" class="pin">钉住样本</button>
          <span aria-live="polite" class="delta">比较相同光照下的温差</span>
        </div>
      </section>
      <footer class="controls">
        <div class="filters" role="group" aria-label="显示模式">
          ${Object.entries(channels).map(([key, [label]]) => `<button type="button" data-channel="${key}">${label}</button>`).join('')}
        </div>
        <div class="light">
          <label for="angle">模拟光向 <output id="value"></output></label>
          <input type="range" min="-130" max="130" step="1" id="angle">
        </div>
        <div class="legend"><i></i><span></span><br>织女星碎屑盘有观测依据</div>
      </footer>
      <div class="loading" role="status">正在建立月面剖面…</div>
      <button type="button" class="exit">退出观测<b>ESC</b></button>
    </div>
  </main>`;

export function mountVegaM1(container, { onExit } = {}) {
  const owner = container.ownerDocument, prev = owner.activeElement;
  const node = owner.createElement('div');
  const root = node.attachShadow({ mode: 'open' });
  root.innerHTML = template;
  container.append(node);
  const $ = sel => root.querySelector(sel);
  const scene = $('.scene'), frame = $('.frame'), ctx = scene.getContext('2d');
  const graph = $('.graph');
  const surfaceMap = owner.createElement('canvas');
  const background = owner.createElement('canvas');
  const input = $('#angle');
  const events = new AbortController();
  const listen = (elem, key, handler) => elem.addEventListener(key, handler, { signal: events.signal });
  let viewId = 0, channel = 'visual', angle = views[0].light;
  let [x, y] = views[0].mark;
  let field, pinned, geometry, raf, timer, renderedKey, generator = prepareField();
  let disposed = false;

  function marker(px, py, reference) {
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = reference ? '#abffec' : '#ffd080';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#03101d'; ctx.shadowBlur = 3;
    ctx.beginPath(); ctx.arc(0, 0, reference ? 6 : 11, 0, Math.PI * 2); ctx.stroke();
    if (!reference) for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(0, 17); ctx.stroke();
      ctx.rotate(Math.PI * 0.5);
    }
    ctx.restore();
  }

  function draw() {
    raf = 0;
    if (disposed || !field) return;
    const view = views[viewId];
    const w = frame.clientWidth, h = frame.clientHeight;
    if (!w || !h) return;
    if (scene.width !== w || scene.height !== h || !geometry) {
      scene.width = background.width = w;
      scene.height = background.height = h;
      sky(background.getContext('2d'), w, h);
    }
    const key = channel + ':' + (channel === 'albedo' ? '' : angle);
    if (renderedKey !== key) {
      surface(field, channel, angle, surfaceMap);
      renderedKey = key;
    }
    geometry = projection(w, h, view);
    const { cx, cy, r } = geometry;
    ctx.drawImage(background, 0, 0);
    if (!viewId) host(ctx, w * (w < 720 ? 0.8 : 0.67), h * (w < 720 ? 0.17 : 0.195), r * 0.29);
    ctx.drawImage(surfaceMap, cx - r, cy - r, r * 2, r * 2);
    const half = Math.sqrt(1 - y * y);
    ctx.beginPath(); ctx.setLineDash([2, 6]); ctx.strokeStyle = '#fae1b17a';
    ctx.moveTo(cx - half * r, cy + y * r); ctx.lineTo(cx + half * r, cy + y * r); ctx.stroke();
    ctx.setLineDash([]);
    if (pinned) marker(cx + r * pinned.x, cy + r * pinned.y, true);
    marker(cx + r * x, cy + r * y, false);
    const point = read(field, x, y, angle);
    trace(graph.getContext('2d'), field, { x, y, angle }, graph.width, graph.height);
    $('.coords').textContent = [x, -y].map(n => ((n >= 0 ? '+' : '') + n.toFixed(2))).join('  /  ');
    $('h2').textContent = view.name;
    $('.tip').textContent = view.note;
    $('#albedo').textContent = point.a.toFixed(3);
    $('#mu').textContent = point.mu.toFixed(3);
    $('#temp').textContent = point.kelvin == null ? '无直射' : point.kelvin.toFixed(1) + ' K';
    $('.pin').textContent = pinned ? '清除样本' : '钉住样本';
    const delta = pinned ? compareAtSameLight(pinned.a, point.a) : 0;
    $('.delta').textContent = pinned ? '同为直射：' + (delta > 0 ? '+' : '') + delta.toFixed(1) + ' K' : '比较相同光照下的温差';
    input.value = String(angle);
    $('#value').textContent = (angle > 0 ? '+' : '') + angle + '°';
    $('.legend i').className = channel;
    $('.legend span').textContent = channels[channel][1];
    root.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.view === viewId)));
    root.querySelectorAll('[data-channel]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.channel === channel)));
    $('.loading').hidden = true;
    node.dataset.rendered = [viewId, channel, angle, x, y].join(':');
  }
  function queue() {
    if (!raf && !disposed) raf = requestAnimationFrame(draw);
  }
  function select(nx, ny) {
    if (nx * nx + ny * ny > 1) return;
    x = nx; y = ny; queue();
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    generator?.return();
    field = generator = undefined;
    scene.width = surfaceMap.width = background.width = 0;
    const restore = owner.activeElement === node;
    node.remove();
    if (restore && prev?.isConnected) prev.focus({ preventScroll: true });
  }
  function exit() {
    if (disposed) return;
    destroy();
    onExit?.({ id: ID, route: ROUTE });
  }
  const observer = new ResizeObserver(queue);
  observer.observe(frame);
  listen($('.exit'), 'click', exit);
  listen(input, 'input', () => { angle = Number(input.value); queue(); });
  listen($('.pin'), 'click', () => {
    if (!field) return;
    pinned = pinned ? null : read(field, x, y, angle);
    queue();
  });
  listen(scene, 'click', e => {
    if (!geometry) return;
    const b = scene.getBoundingClientRect();
    select(((e.clientX - b.left) * scene.width / b.width - geometry.cx) / geometry.r,
      ((e.clientY - b.top) * scene.height / b.height - geometry.cy) / geometry.r);
  });
  listen(root, 'keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); exit(); return; }
    if (e.target !== scene || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.06 : 0.01;
    select(x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
      y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0));
  });
  for (const b of root.querySelectorAll('[data-view]')) listen(b, 'click', () => {
    viewId = +b.dataset.view;
    angle = views[viewId].light;
    [x, y] = views[viewId].mark;
    queue();
  });
  for (const b of root.querySelectorAll('[data-channel]')) listen(b, 'click', () => {
    channel = b.dataset.channel;
    queue();
  });
  function prepare() {
    const result = generator.next();
    if (!result.done) { timer = setTimeout(prepare, 0); return; }
    field = result.value;
    generator = undefined;
    surfaceMap.width = surfaceMap.height = field.size;
    queue();
  }
  $('main').focus({ preventScroll: true });
  timer = setTimeout(prepare, 0);
  return { destroy, exit };
}
