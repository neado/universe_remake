import { createRenderer } from './renderer.mjs';
import { target, matches, stations, preset, measure } from './survey.mjs';

const sessions = new WeakMap();
const clip = (n, a, b) => Math.min(b, Math.max(a, n));
const markup = `
<style>
  *{box-sizing:border-box} [hidden]{display:none!important}
  :host{--edge:clamp(20px,3.45vw,68px);--ice:#99dcfa;color:#f0f7fc;
   font:15px/1.55 system-ui,"Noto Sans CJK SC",sans-serif;text-rendering:optimizeLegibility}
  main{position:absolute;inset:0;overflow:hidden;background:#04080e;user-select:none}
  canvas,svg,.veil{display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none}
  canvas{cursor:grab;outline:none} canvas:active{cursor:grabbing}svg,.veil{pointer-events:none}
  .veil{background:linear-gradient(#00070e8a,transparent 20%,transparent 69%,#00071176 82%,#000711ec)}
  header,footer,.caption,#guide,#notice,#tools,#readout{position:absolute;left:var(--edge);right:var(--edge)}
  header,footer,#actions,#stations,#flight,#tools{display:flex;align-items:center;gap:10px}
  header,footer{justify-content:space-between;pointer-events:none}
  header>*,footer>*{pointer-events:auto}
  header{top:max(4.3vh,env(safe-area-inset-top));align-items:flex-start}
  .kicker,#gauge,.n,.az{font:12px/1.38 ui-monospace,Consolas,monospace;letter-spacing:2.1px;color:var(--ice)}
  .kicker{display:flex;align-items:center;gap:13px}
  .kicker:before{content:"";width:29px;height:1px;background:currentColor;box-shadow:8px -4px 0 #698fa4}
  h1{font-size:clamp(19px,2vw,32px);font-weight:500;letter-spacing:.13em;margin:8px 0 0}
  .badge{color:#d5c3ad;letter-spacing:.1em;margin-left:13px;font-size:12px;vertical-align:middle}
  button{line-height:1;cursor:pointer;background:#06111e96;color:#d7e8f2;min-height:39px;
    padding:0 15px;font:inherit;font-size:13px;letter-spacing:.06em;border:1px solid #7fadc240;border-radius:3px}
  button:hover,button[aria-pressed="true"]{color:white;background:#0a3141b3;border-color:#8ecfe4}
  button:focus-visible,input:focus-visible{outline:2px solid var(--ice);outline-offset:3px}
  #exit{background:#07101baf;color:#fff}
  .caption{bottom:calc(9vh + 46px);pointer-events:none;text-shadow:0 2px 5px #000}
  .n{color:#80d6f9;margin-right:13px;letter-spacing:.11em;vertical-align:middle}
  #name{font-size:23px;font-weight:500;letter-spacing:.12em;vertical-align:middle}
  #detail{margin:9px 0 0;color:#d1dfe9;letter-spacing:.035em;font-size:14px}
  footer{bottom:max(4.5vh,env(safe-area-inset-bottom))}
  #stations{gap:4px}
  #stations button{min-width:49px;min-height:39px;letter-spacing:.13em;background:none;
     font:14px ui-monospace,monospace;border:0;border-bottom:1px solid #86b8d65c;border-radius:0;color:#95aebd}
  #stations button[aria-pressed="true"]{color:#beedff;background:linear-gradient(transparent,#39688254);
     box-shadow:0 1px 0 #abe6fb;border-color:#abe6fb}
  #flight{color:#c9dce8;font-size:13px;gap:13px}
  #flight button{padding:0 9px;min-width:39px}
  #flight label{color:#c1ccd9;display:flex;align-items:center;gap:8px}
  input{margin:0;width:112px;accent-color:#86c6d9;cursor:ew-resize}
  #gauge{width:62px;letter-spacing:.06em}
  .az{color:#a2b9ca;font-size:12px;letter-spacing:.08em}
  #tools{left:auto;bottom:calc(9vh + 42px)}
  #tools button{padding:0 13px}
  #readout{left:auto;top:18vh;max-width:290px;line-height:1.65;padding:15px 19px;
    border-left:1px solid #a7ddef;background:#071322cf;font-size:13px}
  #angle{color:#b2e5fb;font:26px/1.5 monospace;display:block}
  #readout label{display:flex;gap:12px;align-items:center;color:#bbcddc}
  #range{width:124px}
  #guide,#notice{left:auto;top:calc(5vh + 65px);background:#05101cef;
    max-width:min(390px,90vw);max-height:68%;overflow:auto;padding:20px 23px;border:1px solid #789eae4a;
    box-shadow:0 10px 36px #0005;color:#c5d4e0;font-size:14px}
  #guide p{margin:0 0 13px}#guide strong{color:var(--ice);font-weight:500;padding-right:8px}
  #guide p:last-child{margin:0}#guide:focus-visible{outline:1px solid var(--ice)}
  #notice{top:45%;left:50%;transform:translate(-50%,-50%);width:max-content}
  @media(max-width:1100px){
    .az{display:none}#stations button{min-width:38px;padding:0 8px}
    #flight{gap:7px}#tools{bottom:calc(9vh + 80px)}
  }
  @media(max-width:760px){
    :host{--edge:16px}header{top:max(18px,env(safe-area-inset-top))}
    .kicker{font-size:9px;letter-spacing:1.05px;gap:9px}.kicker:before{width:14px}
    .badge{display:block;font-size:11px;margin:3px 0}
    h1{font-size:17px;letter-spacing:.05em;margin-top:4px}
    button,#tools button{padding:0 9px;font-size:12px}
    #actions{gap:5px}footer{flex-direction:column;bottom:max(14px,env(safe-area-inset-bottom));gap:11px}
    #stations{justify-content:space-between;width:100%}#stations button{flex:1;min-width:27px;padding:0 5px}
    #flight{width:100%;justify-content:space-between}#flight input{width:clamp(48px,20vw,105px)}
    #flight button{min-width:32px;padding:0 6px}#flight label{gap:5px;font-size:12px}
    #tools{top:101px;bottom:auto;gap:4px}#tools button{font-size:11px;min-height:31px}
    #guide{top:92px;max-height:65%;padding:16px}
    .caption{bottom:124px}#detail{font-size:12px;min-height:38px;margin-top:5px}
    #name{font-size:18px}.n{font-size:11px}
    #readout{top:145px;padding:7px 11px;font-size:11px}
    #angle{font-size:17px;display:inline;padding-left:5px}#range{width:90px}
  }
  @media(max-height:520px){
    :host{--edge:12px}header{top:9px}h1{font-size:15px;letter-spacing:.06em;margin-top:2px}.kicker{font-size:9px}
    .caption{bottom:59px}#name{font-size:15px}#detail,.az,#flight label,#gauge{display:none}
    #tools{top:59px;bottom:auto}#tools button{padding:0 7px;min-height:30px}
    #readout{top:96px;font-size:11px;padding:5px 8px}#angle{font-size:16px;display:inline}
    #stations button{padding:0 4px;min-width:26px}footer{bottom:8px;flex-direction:row}
    #flight{width:auto}#stations{max-width:72%}#guide{top:53px}
  }
</style>
<main>
<canvas tabindex="0" aria-label="三维彗核。拖动或按方向键环绕，滚轮或加减号变焦。"></canvas>
<div class="veil"></div>
<svg aria-hidden="true"></svg>
<header>
  <div><div class="kicker">ATLAS DRIFT &nbsp; / &nbsp; VELA</div>
  <h1>残骸带掠空彗星<span class="badge">虚构天体</span></h1></div>
  <nav id="actions"><button id="info" aria-expanded="false">观测札记</button><button id="exit">退出 ↗</button></nav>
</header>
<div class="caption" aria-live="polite"><span class="n"></span><span id="name"></span><p id="detail"></p></div>
<div id="tools"><button id="flow" aria-pressed="false">增强气尘</button><button id="meter" aria-pressed="false">量双尾角</button></div>
<aside id="readout" hidden>投影夹角 · 推演 <output id="angle"></output>
 <label>下游距离 <input id="range" type="range" min="3" max="12" value="8"><output id="units"></output></label></aside>
<footer>
  <div id="stations" role="group" aria-label="视点"></div>
  <div id="flight">
    <span class="az">拖动环绕 · 滚轮变焦</span>
    <label>流动相位<input type="range" id="age" min="0" max="100" value="0"></label>
    <button id="out" aria-label="缩小">−</button><output id="gauge"></output>
    <button id="in" aria-label="放大">＋</button><button id="reset">复位</button>
  </div>
</footer>
<aside id="guide" tabindex="0" hidden>
<p><strong>观测</strong>船帆座脉冲星每秒自转约 11 圈。太阳系的 67P 有两个相连的瓣体，陡崖和坑缘附近可见喷发。NEOWISE 的离子尾较直，尘尾弯曲。</p>
<p><strong>推演</strong>用同一视角投影两股示意流，在相同下游距离测量两条视向线的夹角。U 是模型长度单位，不是千米。转动相机观察投影如何改变。</p>
<p><strong>虚构</strong>这不是已发现的船帆座彗星。冰体的存续、当地风场、喷口、双尾配色与亮度均为美术模型，不能从这里推断脉冲星的照度或风速。</p>
<p>数字键 1–8 切换视点，方向键环绕，＋ / − 变焦。流动相位只拨动示意流迹，不是实时时钟。Esc 收起札记或退出。</p>
</aside>
<div id="notice" role="status" hidden></div>
</main>`;
const label = (n) => ('0' + n).slice(-2);

function overlay(svg, projection, range, w, h) {
  const out = measure(projection, w, h, range),
    [x, y] = out.origin;
  const NS = 'http://www.w3.org/2000/svg';
  function mark(type, attrs, text) {
    const item = svg.ownerDocument.createElementNS(NS, type);
    for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
    if (text) item.textContent = text;
    svg.append(item);
  }
  out.marks.forEach(([a, b], i) => {
    const color = i ? '#ffcd95' : '#92ebff',
      d = Math.hypot(a - x, b - y) || 1;
    const space = Math.min(d * 0.27, 48);
    mark('line', {
      x1: x + ((a - x) * space) / d,
      y1: y + ((b - y) * space) / d,
      x2: a,
      y2: b,
      stroke: color,
      'stroke-opacity': 0.84,
      'stroke-dasharray': '5 6',
    });
    mark('circle', { cx: a, cy: b, r: 5, fill: '#08141e', stroke: color, 'stroke-width': 1.7 });
    mark(
      'text',
      {
        x: a + 10,
        y: b + (i ? 23 : -11),
        fill: color,
        'font-size': 13,
        stroke: '#010a11',
        'stroke-width': 3,
        'paint-order': 'stroke',
      },
      i ? '尘埃' : '离子',
    );
  });
  return out.angle == null ? '投影重合' : out.angle.toFixed(1) + '°';
}

// The approach controller owns route changes. Call close('route') before switching.
export function openVelaComet(scope) {
  if (!matches(scope)) return null;
  const doc = scope.doc ?? document,
    win = doc.defaultView;
  if (sessions.has(doc)) return scope.nativeStudy ? null : sessions.get(doc);
  const previous = doc.activeElement,
    d = doc.createElement('dialog'),
    host = doc.createElement('div');
  d.setAttribute('aria-label', scope.nativeStudy ? target.title + ' · 原生观测仪' : target.title);
  d.dataset.observer = target.targetId;
  if (scope.nativeStudy) d.dataset.nativeStudy = target.targetId;
  d.style.cssText =
    'position:fixed;inset:0;border:0;padding:0;margin:0;width:100%;height:100%;max-height:none;max-width:none;overflow:hidden;background:#04080e';
  d.append(host);
  const dom = host.attachShadow({ mode: 'open' });
  dom.innerHTML = markup;
  const el = (q) => dom.querySelector(q);
  if (scope.nativeStudy) el('.badge').textContent = '原生观测仪 · 虚构天体';
  const canvas = el('canvas'),
    guide = el('#guide'),
    svg = el('svg'),
    notice = el('#notice');
  let state,
    view = 0,
    drag = null,
    active = true,
    engine,
    raf,
    resize,
    showAngle = false,
    frames = 0;
  const portrait = () => canvas.clientWidth < canvas.clientHeight;
  const showNote = (on) => {
    guide.hidden = !on;
    el('#info').setAttribute('aria-expanded', String(on));
    (on ? guide : el('#info')).focus();
  };
  function close(reason = 'exit') {
    if (!active) return;
    active = false;
    win.cancelAnimationFrame(raf);
    resize?.disconnect();
    engine?.dispose();
    engine = null;
    if (d.open) d.close();
    d.remove();
    sessions.delete(doc);
    // Native hosts own focus across a flight-route transition. Standalone
    // callers retain their original return-to-opener behavior.
    if (!scope.nativeStudy && previous?.isConnected) previous.focus({ preventScroll: true });
    scope.onExit?.(reason);
  }
  function fail(message) {
    notice.hidden = false;
    notice.textContent = message;
  }
  function draw() {
    if (!active || !engine || !d.open) return;
    const out = engine.draw({
      ...state,
      ratio: drag?.id != null ? 0.5 : Math.min(1.5, win.devicePixelRatio),
    });
    if (!out) return;
    svg.replaceChildren();
    el('#readout').hidden = !showAngle;
    if (showAngle) {
      const n = Number(el('#range').value);
      el('#angle').textContent = overlay(svg, out.project, n, canvas.clientWidth, canvas.clientHeight);
      el('#units').textContent = n + ' U';
    }
    el('#gauge').textContent = (state.zoom / 0.176).toFixed(2) + '×';
    d.dataset.frame = String(++frames);
  }
  function request() {
    win.cancelAnimationFrame(raf);
    raf = win.requestAnimationFrame(draw);
  }
  function release(e) {
    if (drag && (!e || e.pointerId === drag.id)) {
      const id = drag.id;
      drag = null;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      request();
    }
  }
  function meter(value) {
    showAngle = value;
    el('#meter').setAttribute('aria-pressed', String(value));
    request();
  }
  function choose(index) {
    release();
    view = index;
    state = preset(view, portrait());
    const [id, name, detail] = stations[view];
    d.dataset.station = id;
    el('.n').textContent = label(view + 1) + ' / ' + label(stations.length);
    el('#name').textContent = name;
    el('#detail').textContent = detail;
    buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === view)));
    el('#flow').setAttribute('aria-pressed', 'false');
    el('#age').value = 0;
    el('#range').value = 8;
    meter(view === 1);
  }
  const buttons = stations.map(([id, name], i) => {
    const btn = doc.createElement('button');
    btn.textContent = label(i + 1);
    btn.title = name;
    btn.setAttribute('aria-label', label(i + 1) + ' ' + name);
    btn.dataset.view = id;
    btn.onclick = () => choose(i);
    el('#stations').append(btn);
    return btn;
  });
  const zoom = (f) => {
    state.zoom = clip(state.zoom * f, 0.028, 1.45);
    request();
  };
  const orbit = (yaw, pitch) => {
    state.yaw += yaw;
    state.pitch = clip(state.pitch + pitch, -1.52, 1.52);
    request();
  };
  el('#exit').onclick = () => close('exit');
  el('#info').onclick = () => showNote(guide.hidden);
  el('#in').onclick = () => zoom(1.25);
  el('#out').onclick = () => zoom(0.8);
  el('#reset').onclick = () => choose(view);
  el('#meter').onclick = () => meter(!showAngle);
  el('#range').oninput = request;
  el('#age').oninput = (e) => {
    state.age = Number(e.target.value) * 0.01;
    request();
  };
  el('#flow').onclick = (e) => {
    state.flow = state.flow === 1 ? 1.72 : 1;
    e.currentTarget.setAttribute('aria-pressed', String(state.flow !== 1));
    request();
  };
  canvas.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    orbit((drag.x - e.clientX) * 0.006, (e.clientY - drag.y) * 0.005);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = release;
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY > 0 ? 0.89 : 1 / 0.89);
  };
  d.onkeydown = (e) => {
    e.stopPropagation();
    const k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      if (!guide.hidden) showNote(false);
      else close('escape');
      return;
    }
    if (k === 'Tab' || e.altKey || e.ctrlKey || e.metaKey || !guide.hidden) return;
    if (dom.activeElement?.tagName === 'INPUT') return;
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      orbit(
        k === 'ArrowLeft' ? -0.13 : k === 'ArrowRight' ? 0.13 : 0,
        k === 'ArrowUp' ? 0.1 : k === 'ArrowDown' ? -0.1 : 0,
      );
    } else if (k === '+' || k === '=') zoom(1.25);
    else if (k === '-') zoom(0.8);
    else if (/^[1-8]$/.test(k)) choose(Number(k) - 1);
  };
  d.onkeyup = (e) => e.stopPropagation();
  d.oncancel = (e) => {
    e.preventDefault();
    if (!guide.hidden) showNote(false);
    else close('cancel');
  };
  d.onclose = () => close('native-close');
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    engine?.dispose();
    engine = null;
    fail('图形上下文中断。退出可返回航行。');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (active) start();
  });
  function start() {
    try {
      engine = createRenderer(canvas);
      notice.hidden = true;
      request();
    } catch (error) {
      fail('无法显示三维彗核，请启用 WebGL 2。');
      win.console.error(error);
    }
  }
  const api = {
    close,
    snapshot: () => ({
      active,
      frames,
      view,
      dragging: !!drag,
      showAngle,
      ...state,
      aim: [...state.aim],
    }),
  };
  doc.body.append(d);
  try {
    d.showModal();
    sessions.set(doc, api);
    canvas.focus();
    choose(0);
    start();
    let lastPortrait = portrait();
    resize = new win.ResizeObserver(() => {
      if (lastPortrait !== portrait()) {
        lastPortrait = portrait();
        choose(view);
      } else request();
    });
    resize.observe(canvas);
    return api;
  } catch (error) {
    close('launch-error');
    throw error;
  }
}
