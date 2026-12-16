import { observerId, clamp, views, depth, transmission, ringMin, ringMax, depthLimit } from './model.mjs';
import { createOptics } from './optics.mjs';
import { styles } from './styles.mjs';
export { observerId, routes } from './model.mjs';

const pad = n => String(n).padStart(2, '0');
const signed = n => (n > 0 ? '+' : '') + n + '°';
const profile = Array.from({ length: 601 }, (_, i) => {
  const r = ringMin + i * (ringMax - ringMin) / 600;
  return i + ' ' + (34 - 34 * depth(r) / depthLimit).toFixed(2);
}).join(' L');

export function mountObserver(host, { onExit } = {}) {
  if (!host?.isConnected) throw new TypeError('A connected observer host is required.');
  const doc = host.ownerDocument;
  const previous = doc.activeElement;
  const frame = doc.createElement('div');
  frame.dataset.observer = observerId;
  const root = frame.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>${styles}</style>
    <section aria-label="Vega d 环影观测" lang="zh-CN">
      <div class="shell">
        <main>
          <canvas tabindex="0" aria-label="行星与星环，拖动改变视点；方向键调节，数字 1 到 8 选景"></canvas>
          <header>
            <div>
              <svg class="logo" viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true">
                <circle cx="20" cy="20" r="12"/><ellipse cx="20" cy="20" rx="21" ry="5" transform="rotate(-28 20 20)"/>
                <path d="M31 2v8M27 6h8"/><circle cx="9" cy="26" r="2" fill="currentColor"/>
              </svg>
              <div><p class="brand mono">ATLAS / LYRA</p><h1>Vega d<small>外环气态巨星</small></h1></div>
              <span class="tag">虚构天体</span>
            </div>
            <div>
              <button type="button" class="info" aria-expanded="false" aria-controls="facts">科学边界</button>
              <button type="button" class="exit" aria-label="退出观测">退出 ↗</button>
            </div>
          </header>
          <div class="summary">
            <div>
              <div class="idx"></div>
              <h2 aria-live="polite"></h2>
              <p class="desc"></p>
            </div>
            <div class="stats">
              <div class="mono"><span class="angle"></span> <span class="gain"></span></div>
              <p>拖动改变视点 · 点选环谱定位 · Esc 退出</p>
            </div>
          </div>
          <aside id="facts" hidden>
            <p><b>观测</b>　哈勃和韦布拍到了织女星周围的碎屑盘。那是环绕恒星的尘埃，不是画面里的行星环。</p>
            <p><b>推演</b>　参考卡西尼号拍下的土星环影。环谱高度表示模型光学厚度，读数是该处环层让多少恒星直射光穿过，不计行星挡光。环面越贴近入射方向，光在环内走得越远。</p>
            <p><b>虚构</b>　这颗半径 56,000 km 的气态巨星、环隙与涡流都属于游戏设定，不可着陆。Rₚ 表示行星赤道半径。八幅是独立机位，不是沿轨道拍摄的连续时刻。</p>
            <button type="button" class="back">继续观测</button>
          </aside>
          <p class="error" role="alert" hidden></p>
        </main>
        <div class="dock">
          <div>
            <div class="title"><span>观测机位</span><button class="reset" type="button">复位 ↺</button></div>
            <div class="nav">
              <button type="button" class="prev" aria-label="上一机位">‹</button>
              ${views.map((v,i) => '<button type="button" class="mark" data-view="'+i+'" title="'+v.title+'" aria-label="'+v.title+'"></button>').join('')}
              <button type="button" class="next" aria-label="下一机位">›</button>
            </div>
          </div>
          <div>
            <label class="title" for="light">恒星仰角 <output id="source"></output></label>
            <div class="ruler"><div class="rail"></div><input type="range" id="light" min="-42" max="42" step="1" aria-label="恒星仰角"></div>
          </div>
          <div class="probe">
            <div class="title"><button type="button" aria-pressed="false" title="显示或隐藏环带定位线">环谱定位</button><output id="reading" for="radius"></output></div>
            <div class="ruler">
              <svg viewBox="0 0 600 34" class="profile" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34 L${profile} L600 34 Z"/></svg>
              <input type="range" id="radius" min="${ringMin}" max="${ringMax}" step="0.001" aria-label="采样环半径，单位为行星赤道半径">
            </div>
          </div>
        </div>
      </div>
    </section>`;
  host.append(frame);
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas'), light = $('#light'), radius = $('#radius');
  const section = $('section'), info = $('.info'), facts = $('#facts');
  const markers = [...root.querySelectorAll('.mark')];
  let state, current = 0, optics = null, closed = false, drag = null, raf = 0;
  let revision = 0;
  const abort = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: abort.signal });

  function queueDraw() {
    if (closed || !optics || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const scale = Math.min(devicePixelRatio || 1, 2, 2200 / Math.max(canvas.clientWidth, canvas.clientHeight, 1));
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      optics.draw(state);
      canvas.dataset.revision = String(++revision);
    });
  }
  function update() {
    const { latitude, light: elevation, radius: r, roll, zoom, probe } = state;
    const custom = elevation !== views[current].light || roll !== views[current].roll || latitude !== views[current].latitude;
    const percent = (transmission(r, elevation) * 100).toFixed(1);
    $('.idx').textContent = 'RING SURVEY   /   ' + pad(current + 1) + ' : 08' + (custom ? '   /   自由视点' : '');
    $('h2').textContent = state.title;
    $('.desc').textContent = custom ? '调节恒星仰角，比较云顶环影的宽度与位置。' : state.caption;
    $('.angle').textContent = '视点纬度 ' + signed(latitude);
    $('.gain').textContent = '  /  ' + zoom.toFixed(2) + '×';
    light.value = String(elevation);
    radius.value = String(r);
    $('#source').textContent = signed(elevation);
    $('#reading').textContent = r.toFixed(3) + ' Rₚ · 透光 ' + percent + '%';
    radius.setAttribute('aria-valuetext', r.toFixed(3) + ' 倍行星半径，直射透光率 ' + percent + '%');
    $('.probe button').setAttribute('aria-pressed', String(probe));
    markers.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
    queueDraw();
  }
  function setView(i) {
    current = (i + views.length) % views.length;
    state = { ...views[current], probe: current === 4 };
    drag = null;
    update();
  }
  function setFacts(open) {
    facts.hidden = !open;
    info.setAttribute('aria-expanded', String(open));
    (open ? $('.back') : info).focus({ preventScroll: true });
  }
  function start() {
    try {
      optics = createOptics(canvas);
      $('.error').hidden = true;
      $('.dock').hidden = false;
      queueDraw();
    } catch (error) {
      $('.error').hidden = false;
      $('.error').textContent = '无法启动 WebGL 2 观测。请检查图形支持或退出。';
      $('.dock').hidden = true;
      console.error('Vega d:', error.message);
    }
  }
  const resize = new ResizeObserver(queueDraw);
  function destroy() {
    if (closed) return;
    closed = true;
    abort.abort();
    resize.disconnect();
    cancelAnimationFrame(raf);
    optics?.dispose();
    optics = null;
    const hadFocus = doc.activeElement === frame;
    frame.remove();
    if (hadFocus && previous?.isConnected) previous.focus({ preventScroll: true });
  }
  function exit() {
    if (closed) return;
    destroy();
    onExit?.(observerId);
  }
  function adjust(latitude, roll) {
    state.latitude = clamp(Math.round(latitude), -88, 88);
    if (state.latitude === 0) state.latitude = latitude < 0 ? -1 : 1;
    state.roll = Math.round(roll) % 360;
    update();
  }
  listen(info, 'click', () => setFacts(facts.hidden));
  listen($('.back'), 'click', () => setFacts(false));
  listen($('.exit'), 'click', exit);
  listen($('.reset'), 'click', () => setView(current));
  listen($('.prev'), 'click', () => setView(current - 1));
  listen($('.next'), 'click', () => setView(current + 1));
  markers.forEach((button, i) => listen(button, 'click', () => setView(i)));
  listen(light, 'input', () => { state.light = light.valueAsNumber; update(); });
  listen(radius, 'input', () => { state.radius = radius.valueAsNumber; state.probe = true; update(); });
  listen($('.probe button'), 'click', () => { state.probe = !state.probe; update(); });
  listen(section, 'keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (facts.hidden) exit(); else setFacts(false);
    } else if (event.target === canvas) {
      if (/^[1-8]$/.test(event.key)) setView(Number(event.key) - 1);
      else if (event.key === 'ArrowLeft') adjust(state.latitude, state.roll - 4);
      else if (event.key === 'ArrowRight') adjust(state.latitude, state.roll + 4);
      else if (event.key === 'ArrowDown') adjust(state.latitude - 3, state.roll);
      else if (event.key === 'ArrowUp') adjust(state.latitude + 3, state.roll);
      else return;
      event.preventDefault();
    }
  });
  listen(section, 'keyup', event => event.stopPropagation());
  listen(canvas, 'pointerdown', e => {
    if (e.button || drag) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, latitude: state.latitude, roll: state.roll };
  });
  listen(canvas, 'pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    adjust(drag.latitude - (e.clientY - drag.y) * .24, drag.roll + (e.clientX - drag.x) * .18);
  });
  for (const event of ['lostpointercapture','pointerup','pointercancel']) listen(canvas, event, e => {
    if (e.pointerId === drag?.id) drag = null;
  });
  listen(canvas, 'webglcontextlost', e => {
    e.preventDefault();
    cancelAnimationFrame(raf); raf = 0;
    optics = null;
    $('.error').hidden = false;
    $('.error').textContent = '图形上下文中断，等待恢复。';
  });
  listen(canvas, 'webglcontextrestored', start);
  setView(0);
  start();
  resize.observe(canvas);
  canvas.focus({ preventScroll: true });
  return Object.freeze({ destroy });
}
