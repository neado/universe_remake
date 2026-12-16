import { ID, ROUTE, VIEWS, SCIENCE, projectView } from './model.mjs';
import { vertex, fragment } from './shader.mjs';
export { ID, ROUTE };

const css = `
:host{display:block;color:#dce9f8;background:#080d17;font:14px/1.55 system-ui,sans-serif;border:1px solid #24394f;border-radius:10px;overflow:hidden;color-scheme:dark;box-sizing:border-box}
*{box-sizing:border-box}
.bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 19px;background:#0d1727;border-bottom:1px solid #283e57}
.bar small, .label{color:#8dc0d7;letter-spacing:.12em;font-size:10px;font-weight:750;text-transform:uppercase}
h1,h2,p{margin:0} h1{font-size:24px;font-weight:640;letter-spacing:-.025em}h2{font-size:15px;font-weight:650;line-height:1.45}
.grid{display:grid;grid-template-columns:minmax(0,1fr) 252px;min-height:450px}
.stage{position:relative;min-width:0;padding:0;background:#080d17}
canvas{display:block;width:100%;height:100%;min-height:420px;position:absolute;inset:0}
.overlay{position:absolute;pointer-events:none;left:16px;bottom:15px;max-width:calc(100% - 32px);background:#080f1bdf;border:1px solid #446079;color:#dce9f8;border-radius:5px;padding:6px 11px;font-size:12px;font-weight:600}
aside{padding:14px;background:#0d1727;display:flex;flex-direction:column;gap:10px;border-left:1px solid #283e57}
nav{display:grid;grid-template-columns:1fr 1fr;gap:5px}
button{font:inherit;color:#dbeaf8;background:#152337;border:1px solid #38516b;border-radius:5px;padding:6px 8px;cursor:pointer;min-height:32px;text-align:left;font-size:11px}
button[aria-pressed="true"]{color:#e2f6ff;background:#214456;border-color:#8cd0e2}
button:hover{background:#28445c} button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #c7effd;outline-offset:2px}
.exit{min-height:36px;font-size:12px}
.note{color:#aec5d8;font-size:12px;min-height:40px}
label{display:grid;grid-template-columns:1fr auto;gap:0px 6px;color:#b7d0de;font-size:12px}
input{grid-column:1/-1;width:100%;margin:2px 0 0;accent-color:#84c8da;min-height:14px}
.legend{display:flex;justify-content:space-between;font-size:10px;color:#caddf0;gap:10px;margin:2px 0 0}
details{font-size:11px;color:#b3c9df}details p{margin-top:6px}summary{cursor:pointer;color:#c9e5f2}
.alert{position:absolute;left:16px;top:18px;max-width:90%;padding:10px;background:#18273d;color:#fff;border:1px solid #7396b2}
[hidden]{display:none!important}
@media(max-width:650px){.grid{display:block}.stage{min-height:320px}canvas{min-height:320px}aside{border-left:none;border-top:1px solid #283e57}.bar{padding:11px 12px}h1{font-size:19px}.overlay{left:10px;bottom:10px}.note{min-height:0}}
`;

function calibrate(gl) {
  const shaders = [];
  const program = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex],[gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader) || '无法编译观测呈现');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) || '观测着色器连接失败');
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}

/**
 * Mount into a game-owned container. Does not change game state or obtain global input.
 * The caller owns navigation/focus restoration after onExit and calls destroy on unmount.
 */
export function mountCanisII(container, { onExit = () => {} } = {}) {
  if (!container?.append || typeof onExit !== 'function') throw new TypeError('Observer requires a DOM container and onExit callback');
  const root = container.ownerDocument.createElement('section');
  root.setAttribute('aria-label', 'Canis II 虚构轨道观测');
  root.tabIndex = -1;
  const shadow = root.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${css}</style>
    <header class="bar"><div><small>ATLAS DRIFT / 观测组件</small><h1>Canis II <span class="label">• 天狼星 III 的虚构卫星</span></h1></div><button class="exit" type="button" data-exit>返回星图 · Esc</button></header>
    <div class="grid">
      <div class="stage"><canvas aria-label="程序示意：Canis II 月面与母星星环"></canvas><p class="overlay"></p><p class="alert" role="alert" hidden></p></div>
      <aside aria-label="观测台">
        <p class="label">航段选择 · SIR3-II</p>
        <nav aria-label="观测视角">${Object.entries(VIEWS).map(([key, p]) => `<button type="button" data-view="${key}" aria-pressed="false">${p.title}</button>`).join('')}</nav>
        <h2 id="view-heading"></h2><p class="note"></p>
        <label>经度 <output id="lon-out"></output><input data-field="lon" type="range" min="-180" max="180" step="1"></label>
        <label>纬度 <output id="lat-out"></output><input data-field="lat" type="range" min="-78" max="78" step="1"></label>
        <label>光向 <output id="sun-out"></output><input data-field="sun" type="range" min="-84" max="84" step="1"></label>
        <label>放大 <output id="range-out"></output><input data-field="range" type="range" min=".8" max="2.05" step=".01"></label>
        <button type="button" data-mode aria-pressed="false">高程示意（伪色）</button>
        <div class="legend" hidden><span>蓝 · 低</span><span>黄 · 高</span><span>无量纲</span></div>
        <details><summary>科学边界与数据来源</summary><p><b>观测：</b>${SCIENCE.observed}</p><p><b>推演：</b>${SCIENCE.inference}</p><p><b>虚构：</b>${SCIENCE.fiction}</p></details>
      </aside>
    </div>`;
  const canvas = shadow.querySelector('canvas');
  const mode = shadow.querySelector('[data-mode]');
  const exit = shadow.querySelector('[data-exit]');
  const alert = shadow.querySelector('.alert');
  const controls = [...shadow.querySelectorAll('input[data-field]')];
  const presets = [...shadow.querySelectorAll('[data-view]')];
  const signals = new AbortController();
  const listener = { signal: signals.signal };
  let preset = 'arrival', state = projectView(preset), gl, program, uv, us, um, frame = 0, destroyed = false;
  const win = container.ownerDocument.defaultView;
  container.append(root);

  function fail(error) {
    root.dataset.render = 'failed';
    alert.hidden = false;
    alert.textContent = '观测信号不可用：' + error.message;
  }

  function requestDraw() {
    if (destroyed || !gl || !program || frame) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      if (destroyed || gl.isContextLost()) return;
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width < 1 || bounds.height < 1) return;
      const dpr = Math.min(1.35, win.devicePixelRatio || 1);
      const width = Math.min(1480, Math.round(bounds.width * dpr));
      const height = Math.min(1180, Math.round(bounds.height * dpr));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.uniform2f(us, width, height);
      const rad = Math.PI / 180;
      gl.uniform4f(uv, state.lon * rad, state.lat * rad, state.sun * rad, state.range);
      gl.uniform1i(um, state.mode);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.getError() !== gl.NO_ERROR) return fail(Error('WebGL 绘制错误'));
      root.dataset.render = 'ready';
      root.dataset.draws = String((Number(root.dataset.draws) || 0) + 1);
    });
  }

  function update() {
    root.dataset.preset = preset;
    root.dataset.mode = String(state.mode);
    for (const button of presets) button.setAttribute('aria-pressed', String(button.dataset.view === preset));
    for (const field of controls) {
      const key = field.dataset.field;
      field.value = state[key];
      shadow.getElementById(key + '-out').textContent = state[key] + (key === 'range' ? '×' : '°');
    }
    mode.setAttribute('aria-pressed', String(state.mode === 1));
    shadow.querySelector('.legend').hidden = state.mode !== 1;
    shadow.querySelector('h2').textContent = state.title;
    shadow.querySelector('.note').textContent = state.note;
    shadow.querySelector('.overlay').textContent = state.mode ? '程序高程 · 伪色 · 无量纲' : '模拟反射光 · 虚构月面 · 非观测影像';
    requestDraw();
  }

  function initGl() {
    alert.hidden = true;
    try {
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
      if (!gl) throw Error('需要 WebGL 2');
      program = calibrate(gl);
      us = gl.getUniformLocation(program, 'size');
      uv = gl.getUniformLocation(program, 'view');
      um = gl.getUniformLocation(program, 'mode');
      requestDraw();
    } catch (error) { fail(error); }
  }

  const observer = new win.ResizeObserver(requestDraw);
  observer.observe(canvas);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    program = null;
    fail(Error('WebGL 上下文已丢失，等待恢复'));
  }, listener);
  canvas.addEventListener('webglcontextrestored', initGl, listener);
  for (const button of presets) button.addEventListener('click', () => {
    preset = button.dataset.view;
    state = projectView(preset);
    update();
  }, listener);
  for (const field of controls) field.addEventListener('input', () => {
    state = projectView(preset, { ...state, [field.dataset.field]: field.valueAsNumber });
    update();
  }, listener);
  mode.addEventListener('click', () => {
    state = projectView(preset, { ...state, mode: 1 - state.mode });
    update();
  }, listener);
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    signals.abort();
    if (frame) win.cancelAnimationFrame(frame);
    observer.disconnect();
    if (program && !gl.isContextLost()) gl.deleteProgram(program);
    root.remove();
  };
  const leave = () => { destroy(); onExit({ id: ID, route: ROUTE, lastPreset: preset }); };
  exit.addEventListener('click', leave, listener);
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    leave();
  }, listener);
  initGl();
  update();
  exit.focus({ preventScroll: true });
  return { destroy };
}
