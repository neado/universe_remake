import { PROFILE, VIEWS, createObserverState, isNotusRoute, stepState, viewById } from './model.mjs';
import fragment from './shader.mjs';

const sheet = new URL('./observer.css', import.meta.url).href;
const vertex = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('shader allocation failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const reason = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(reason || 'shader compilation failed');
  }
  return shader;
}

function initCanvas(canvas) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL unavailable');
  const vert = compile(gl, gl.VERTEX_SHADER, vertex);
  let frag;
  let program;
  let buffer;
  try {
    frag = compile(gl, gl.FRAGMENT_SHADER, fragment);
    program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const u = Object.fromEntries(['uSize', 'uMoon', 'uView', 'uLight', 'uGain', 'uMode', 'uGuide']
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    const attribute = gl.getAttribLocation(program, 'a');
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    return {
      draw(state) {
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return false;
        const scale = Math.min(1.55, window.devicePixelRatio || 1, 1300 / bounds.width, 850 / bounds.height);
        const w = Math.floor(bounds.width * scale), h = Math.floor(bounds.height * scale);
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        gl.viewport(0, 0, w, h);
        const mode = VIEWS.indexOf(viewById(state.id));
        const [x, y, r, yaw, tilt, lx, ly, lz] = VIEWS[mode].parameters;
        const aspect = w / h;
        const narrow = aspect < 0.84;
        gl.uniform2f(u.uSize, w, h);
        gl.uniform3f(u.uMoon, narrow ? x * .45 : x, narrow ? y * .7 : y, narrow ? Math.min(r, aspect * .80) : r);
        gl.uniform3f(u.uView, yaw + state.longitude, tilt + state.latitude, 1);
        gl.uniform3f(u.uLight, lx, ly, lz);
        gl.uniform1f(u.uGain, state.exposure);
        gl.uniform1f(u.uMode, mode);
        gl.uniform1f(u.uGuide, Number(state.guides));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return !gl.isContextLost();
      },
      dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); },
    };
  } catch (error) {
    if (buffer) gl.deleteBuffer(buffer);
    if (program) gl.deleteProgram(program);
    throw error;
  } finally {
    gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
  }
}

function button(label, name) {
  const item = document.createElement('button');
  item.type = 'button';
  item.textContent = label;
  item.dataset.action = name;
  return item;
}

export function mountProximaCiiObserver(host, { route = PROFILE.route, onExit = () => {}, initialView = 'approach' } = {}) {
  if (!isNotusRoute(route)) throw new RangeError('wrong Atlas object route');
  if (!host || typeof host.append !== 'function') throw new TypeError('observer host is required');
  const returnFocus = host.ownerDocument.activeElement;
  const initialState = createObserverState(initialView);
  let state;
  let closed = false, frame = 0, frameError = null, renderer = null, drag = null;
  const listeners = new AbortController();
  const owner = document.createElement('div');
  owner.className = 'atlas-notus-observer';
  const root = owner.attachShadow({ mode: 'open' });
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = sheet;
  const overlay = document.createElement('section');
  overlay.className = 'station';
  overlay.setAttribute('aria-label', '诺托斯轨道观测仪');
  overlay.innerHTML =
    '<header><div class="mark" aria-hidden="true">◈</div><div><div class="eyebrow">ATLAS DRIFT / OUTER SURVEY</div><p class="mast">比邻星系 · 外轨勘测</p></div><span class="tag">游戏虚构 / FICTION</span><div class="exit"></div></header>' +
    '<div class="stage" data-render="pending"><canvas aria-label="可通过方向键旋转的虚构卫星彩色轨道模型" tabindex="0"></canvas><div class="topline" aria-hidden="true"><span>OPTICAL ARRAY / 03</span><span class="dot">●</span><span class="signal">PASSIVE SCAN</span></div><div class="mode-label" aria-hidden="true"></div><div class="alert" role="status" hidden></div><div class="measure" aria-hidden="true">└────────┘<br>RELATIVE SCALE</div><div class="gesture">拖动 / 方向键旋转</div></div>' +
    '<aside class="data"><div class="eyebrow ref">ATLAS / PX–C–02</div><div class="name"><h1>Notus</h1><span>诺托斯</span></div><div class="identity">PROXIMA C–II <span>·</span> 外侧卫星（游戏设定）</div><div class="readout" aria-live="polite"><div class="eyebrow mode-index"></div><h2></h2><p class="description"></p></div><div class="gain"><label for="notus-gain">显示增益</label><output for="notus-gain"></output><input type="range" step=".1" min=".6" max="2.4" id="notus-gain" name="gain"></div><div class="aux"></div><footer><p class="truth"></p><p class="scope"></p></footer></aside>' +
    '<nav aria-label="观测分段"></nav>';
  root.append(css, overlay);
  host.append(owner);

  const get = (selector) => overlay.querySelector(selector);
  const canvas = get('canvas'), stage = get('.stage'), alert = get('.alert'), nav = get('nav');
  const closeButton = button('返回星图 ↗', 'exit'), reset = button('重置视角', 'reset'), guides = button('轨道标线', 'guides');
  get('.exit').append(closeButton);
  get('.aux').append(guides, reset);
  get('.truth').textContent = PROFILE.truth;
  get('.scope').textContent = PROFILE.approach;
  const viewButtons = VIEWS.map((view) => button(view.label, view.id));
  nav.append(...viewButtons);
  const gain = get('input'), output = get('output');
  function unavailable(reason) {
    frameError = reason;
    stage.dataset.render = 'unavailable';
    alert.textContent = '三维视图不可用。观测分段及虚构说明仍可阅读。';
    alert.hidden = false;
  }
  function ensureFrame() {
    if (frame || closed || frameError || !renderer) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      try { if (renderer.draw(state)) stage.dataset.render = 'ready'; }
      catch (error) { unavailable(error); }
    });
  }
  function update(next) {
    if (closed || next === state) return;
    state = next;
    const view = viewById(state.id);
    overlay.dataset.view = state.id;
    get('.mode-index').textContent = view.marker;
    get('.mode-label').textContent = 'FRAME / ' + view.id.toUpperCase();
    get('h2').textContent = view.heading;
    get('.description').textContent = view.description;
    output.value = state.exposure.toFixed(1) + '×';
    gain.value = String(state.exposure);
    guides.setAttribute('aria-pressed', String(state.guides));
    viewButtons.forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.action === state.id)));
    ensureFrame();
  }
  const listen = (item, type, handle) => item.addEventListener(type, handle, { signal: listeners.signal });
  const resize = new ResizeObserver(ensureFrame);
  resize.observe(canvas);
  function dispose() {
    if (closed) return;
    closed = true;
    if (frame) cancelAnimationFrame(frame);
    listeners.abort();
    resize.disconnect();
    renderer?.dispose();
    owner.remove();
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  }
  function exit() {
    if (closed) return;
    dispose();
    onExit({ id: PROFILE.id, route });
  }
  listen(closeButton, 'click', exit);
  listen(reset, 'click', () => update(stepState(state, { type: 'reset' })));
  listen(guides, 'click', () => update(stepState(state, { type: 'guides' })));
  listen(gain, 'input', () => update(stepState(state, { type: 'gain', value: gain.valueAsNumber })));
  viewButtons.forEach((item) => listen(item, 'click', () => update(stepState(state, { type: 'view', id: item.dataset.action }))));
  listen(canvas, 'webglcontextlost', (event) => { event.preventDefault(); unavailable(new Error('context lost')); });
  listen(canvas, 'webglcontextrestored', () => {
    try {
      renderer?.dispose();
      renderer = initCanvas(canvas);
      frameError = null;
      alert.hidden = true;
      ensureFrame();
    } catch (error) { unavailable(error); }
  });
  listen(canvas, 'pointerdown', (event) => {
    if (drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  listen(canvas, 'pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    update(stepState(state, { type: 'pan', x: (event.clientX - drag.x) * .008, y: (event.clientY - drag.y) * .008 }));
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  const endDrag = (event) => { if (drag?.id === event.pointerId) drag = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => listen(canvas, name, endDrag));
  listen(overlay, 'keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); exit(); return; }
    if (event.target !== canvas) return;
    const directions = { ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, -.09], ArrowDown: [0, .09] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    update(stepState(state, { type: 'pan', x: delta[0], y: delta[1] }));
  });
  try { renderer = initCanvas(canvas); }
  catch (error) { unavailable(error); }
  update(initialState);
  closeButton.focus({ preventScroll: true });
  return Object.freeze({ dispose, exit, getState: () => state, getRenderError: () => frameError });
}
