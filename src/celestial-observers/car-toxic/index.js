import { tracers, measure, LIMIT_HOURS, advect } from './model.js';
import { bakeRows } from './clouds.js';
import { instrument } from './render.js';
import { views } from './projection.js';
import { style } from './style.js';

const cameras = {disk:'全景', eye:'近看', pole:'北极', south:'南极', night:'暮弧', chart:'展开', pair:'双时相'};
const bands = {amber:'琥珀光', uv:'模拟紫外', diff:'时差图'};
const explanation = {
  amber:'金黄云层是游戏设定。点选云纹，再拖动时间，追踪它向东移动的距离。',
  uv:'用紫蓝假色拉开云纹反差，借鉴金星紫外观测。并非实测光谱。',
  diff:'同一经纬与起点相减：橙色变亮，青色变暗。零时刻没有差值。',
};
const group = (key, items) => Object.entries(items).map(([id, label]) =>
  `<button type="button" data-${key}="${id}">${label}</button>`).join('');
const coordinate = (n, a, b) => Math.abs(n).toFixed(1) + '°' + (n < 0 ? a : b);
const east = n => coordinate(n,'W','E');
const velocity = lat => measure({lat, lon:0}, 1).speed;
const line = Array.from({length:181}, (_,i) => (i ? 'L' : 'M') + (i*1.6).toFixed(1) + ' ' +
  (44 - velocity(i-90)*.45).toFixed(2)).join(' ');

function template() {
  return `<style>${style}</style>
  <main aria-label="琥珀毒雾外行星云层观测"><div class="layout">
   <header>
    <div class="brand"><svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.25">
     <circle cx="20" cy="20" r="13"/><ellipse cx="20" cy="20" rx="20" ry="5" transform="rotate(-30 20 20)"/>
     <circle fill="currentColor" cx="12" cy="14" r="1.4"/></svg>云迹测风 <small>DRIFT LAB</small></div>
    <nav aria-label="观测视角">${group('view',cameras)}</nav>
    <button id="exit">退出观测 <small>Esc</small></button>
   </header>
   <aside>
    <div><small>CARINA　/　CAR-TOXIC</small><h1>琥珀毒雾外行星</h1><p>船底座星域　·　虚构行星，模拟云顶风场</p></div>
    <div><h2>显像方式 <small>CHANNEL</small></h2><div class="group">${group('band',bands)}</div><p id="hint"></p></div>
    <div><h2>跟踪点 <small>TRACER</small></h2><div class="group">${group('mark',tracers.map(t=>t.name))}</div></div>
    <div class="metrics">
     <div class="row"><span>东向风速 · 推演值</span><b id="lat"></b></div>
     <div aria-live="polite"><b id="value"></b><b class="unit">m/s</b></div>
     <svg id="chart" viewBox="0 0 288 48" role="img" aria-label="模拟东向风速剖面，左为南极，右为北极">
      <path d="M0 44H288 M144 0V44" stroke="#f0fbff39" stroke-dasharray="3,4"/>
      <path d="${line}" stroke="#84eee5" stroke-width="1.5" fill="none"/>
      <circle id="dot" r="4" fill="#ffcf87"/>
     </svg>
     <div class="row"><span>经度变化</span><b id="lon"></b></div>
     <div class="row"><span>沿纬圈东移</span><b id="arc"></b></div>
    </div>
   </aside>
   <div class="stage"><canvas aria-label="模拟云层。点选可见云纹或使用跟踪点按钮。"></canvas>
     <div id="load">建立云图…</div><button id="marks">轨迹标记</button><small id="legend"></small>
   </div>
   <footer>
    <label for="elapsed">两次观测的间隔<output class="number" id="time"></output></label>
    <button id="start">起点</button>
    <div class="slide"><input type="range" min="0" max="${LIMIT_HOURS}" step=".5" id="elapsed" aria-label="观测间隔（小时）"/>
    <div class="row number"><span>00 h</span><span>03</span><span>06</span><span>09</span><span>12 h</span></div></div>
    <button id="end">12 小时后</button><button id="reset">重置</button>
   </footer>
  </div></main>`;
}

const initial = () => ({ view:'disk', band:'amber', mark:0, tracer:tracers[0], hours:6, marks:true });
export function mountCarToxic(host, {onExit} = {}) {
  const previous = document.activeElement;
  const shell = document.createElement('div');
  const root = shell.attachShadow({mode:'open'});
  root.innerHTML = template();
  host.append(shell);
  const find = selector => root.querySelector(selector);
  const canvas = find('canvas'), slider = find('#elapsed');
  let state = initial(), disposed = false, render, frame, timer;
  let source = bakeRows();
  const snapshot = () => ({
    id:'car-toxic', view:state.view, band:state.band, marks:state.marks,
    tracer:state.tracer.name ?? '自由取点', ready:!!render, ...measure(state.tracer,state.hours),
  });
  function refresh() {
    const m = snapshot();
    for (const key of ['view','band','mark']) {
      for (const button of root.querySelectorAll('[data-' + key + ']')) {
        button.setAttribute('aria-pressed', String(button.dataset[key] === String(state[key])));
      }
    }
    slider.value = String(m.hours);
    find('#marks').setAttribute('aria-pressed', String(m.marks));
    find('#hint').textContent = explanation[m.band];
    find('#time').textContent = '+ ' + m.hours.toFixed(1) + ' h';
    find('#lat').textContent = m.tracer + ' · ' + coordinate(m.lat,'S','N');
    find('#lon').textContent = east(m.start) + ' → ' + east(m.end);
    find('#arc').textContent = Math.round(m.km) + ' km';
    find('#value').textContent = m.speed == null ? '待比较' : m.speed.toFixed(1);
    find('#dot').setAttribute('cx', (m.lat + 90)*1.6);
    find('#dot').setAttribute('cy', 44 - velocity(m.lat)*.45);
    frame ??= requestAnimationFrame(draw);
  }
  function draw() {
    frame = undefined;
    if (!render || disposed) return;
    render.draw(state);
    const v = views(canvas.width,canvas.height,state).at(-1);
    const end = v.point(advect(state.tracer.lon,state.tracer.lat,v.hours),state.tracer.lat);
    const visible = end.visible && end.x>=0 && end.y>=0 && end.x<=canvas.width && end.y<=canvas.height;
    find('#legend').textContent = !state.marks ? '标记已隐藏' :
      visible ? (state.hours ? '□ 起点　◎ 当前点' : '◎ 起点 · 等待第二时刻') : '当前点在视野外 · 切换到展开';
    canvas.dataset.frame = [state.view, state.band, state.hours, state.mark, state.marks].join('/');
  }
  function click(event) {
    const el = event.target.closest('button,canvas');
    if (!el || disposed) return;
    const {view,band,mark} = el.dataset;
    if (el.id === 'exit') return exit();
    if (view) state.view = view;
    if (band) state.band = band;
    if (mark != null) {
      state.mark = Number(mark);
      state.tracer = tracers[state.mark];
      state.marks = true;
    }
    if (el.id === 'start') state.hours = 0;
    if (el.id === 'end') state.hours = LIMIT_HOURS;
    if (el.id === 'marks') state.marks = !state.marks;
    if (el.id === 'reset') state = initial();
    if (el === canvas) {
      const point = render?.pick(event.offsetX,event.offsetY);
      if (!point) return;
      state.tracer = point;
      state.mark = -1;
      state.marks = true;
    }
    refresh();
  }
  const controller = new AbortController();
  const options = {signal:controller.signal};
  const resize = new ResizeObserver(refresh);
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    controller.abort();
    resize.disconnect();
    source = render = null;
    shell.remove();
    previous?.focus?.({preventScroll:true});
  }
  function exit() {
    if (disposed) return;
    const last = snapshot();
    dispose();
    onExit?.(last);
  }
  root.addEventListener('click', click, options);
  root.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); exit(); }
  }, options);
  root.addEventListener('keyup', e => e.stopPropagation(), options);
  slider.addEventListener('input', () => { state.hours = slider.valueAsNumber; refresh(); }, options);
  resize.observe(canvas);
  find('#exit').focus({preventScroll:true});
  refresh();

  // Yield during the one-time texture bake so closing or changing the view still works.
  function prepare() {
    if (disposed) return;
    const until = performance.now() + 15;
    let step;
    do {
      step = source.next();
      if (step.done) {
        render = instrument(canvas, step.value);
        source = null;
        find('#load').hidden = true;
        refresh();
        return;
      }
    } while (performance.now() < until);
    find('#load').textContent = '建立云图　' + Math.round(step.value*100) + '%';
    timer = setTimeout(prepare,0);
  }
  prepare();
  return {dispose, exit, snapshot};
}
