import { ID, ROUTE, VIEWS, SCIENCE, projectView, framing, profile } from './model.mjs';
import { vertex, fragment } from './shader.mjs';
export { ID, ROUTE };

const css = `
:host{--p:clamp(16px,3.3vw,64px);display:block;position:relative;overflow:hidden;isolation:isolate;width:100%;height:var(--canis-height,100dvh);min-height:360px;background:#02050b;color:#f6fbff;font:14px/1.5 "Noto Sans CJK SC",system-ui,sans-serif;color-scheme:dark;container:canis / inline-size}
*{box-sizing:border-box}h1,h2,p{margin:0}button,input{font:inherit}button{cursor:pointer;color:inherit;background:none;border:none;padding:0}button,input{accent-color:#9eeaff}button:focus-visible,input:focus-visible{outline:2px solid #9ceaff;outline-offset:3px}button:hover{color:#fff;border-color:#a5e6ff}
[hidden]{display:none!important}
canvas,.hud{position:absolute;inset:0;display:block;width:100%;height:100%}
canvas{touch-action:none;cursor:grab;outline:none}canvas:active{cursor:grabbing}
.hud{pointer-events:none;background:linear-gradient(#030710bd,transparent 19%,transparent 63%,#030914eb 99%);text-shadow:0 1px 6px #040d18}
header,footer{position:absolute;left:var(--p);right:var(--p)}
header{top:clamp(13px,3.4vh,44px);display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.eyebrow,button b,.counter,.readout{font:400 11px/1.5 "DejaVu Sans Mono","Noto Sans CJK SC",monospace;font-variant-numeric:tabular-nums;letter-spacing:.12em;color:#b2dbea}
.eyebrow{display:flex;align-items:center;gap:9px}
.eyebrow:before{content:"";display:inline-block;transform:rotate(45deg);width:7px;height:7px;border:1px solid #ffcc8a}
h1{font:600 clamp(24px,2.5vw,42px)/1.3 "DejaVu Sans","Noto Sans CJK SC",system-ui,sans-serif;letter-spacing:-.035em}
.top,.tools{display:flex;gap:8px}.top,.tools,nav,aside,.scan,.alert{pointer-events:auto}
.top button,.tools button,aside button{border:1px solid #c3e4ff36;border-radius:6px;background:#091323bf;padding:9px 14px;font-size:13px;white-space:nowrap;min-height:40px}
button[aria-pressed=true],button[aria-expanded=true]{background:#a3e6f726;color:#b5f2ff;border-color:#8edbe6}
.top button[data-exit]{background:#ebcc9e;color:#171a20}
footer{bottom:clamp(12px,2.1vh,30px)}
.readout{display:block;font-size:11px;letter-spacing:.09em}
.summary{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:21px}
.summary h2{font-size:clamp(22px,2.2vw,36px);letter-spacing:.02em;font-weight:580}
.summary p{font-size:14px;color:#d0e6ef;margin-top:6px}
.legend{font-size:11px;display:inline-flex;align-items:center;gap:8px;color:#fff}
.legend i{width:110px;height:4px;display:inline-block;background:linear-gradient(90deg,#13215f,#07789a,#55b4aa,#f9b04a)}
nav{display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
nav button{border-top:1px solid #bddbf54d;display:flex;align-items:center;justify-content:center;gap:10px;padding:14px 0;color:#c8d6e3;white-space:nowrap}
nav button[aria-pressed=true]{color:#ffe6ba;border-top:2px solid #fbc57d;background:linear-gradient(#e6b15b14,transparent)}
nav button[aria-pressed=true] b{color:#f4ce96}
aside,.scan{position:absolute;z-index:2;border:1px solid #c8deff36;border-radius:9px;background:#040d1bf2;box-shadow:0 10px 42px #03101e52}
aside{top:85px;right:var(--p);width:min(344px,90%);max-height:calc(100% - 100px);overflow:auto;padding:16px 18px}
aside h2{font-size:16px;margin-bottom:6px}
aside p{font-size:13px;color:#bcd2e0;margin:10px 0;line-height:1.75}
aside b{color:#ffe2b5}
label{display:grid;grid-template-columns:1fr auto;gap:3px 8px;font-size:13px}
input{grid-column:1/-1;display:block;width:100%;margin:0 0 7px}
.scan{top:20%;left:var(--p);width:clamp(205px,26vw,340px);padding:12px 16px}
.scan svg{display:block;width:100%;height:55px;margin:6px 0 0;background:linear-gradient(transparent 49%,#a2eaff4a 50%,transparent 51%)}
.scan .readout{font-size:11px;letter-spacing:.04em;color:#fff}
.transect{position:absolute;left:0;right:0;border-top:1px dashed #ffe6aa;filter:drop-shadow(0 1px 1px #021025);pointer-events:none}
.alert,.loading{position:absolute;top:43%;left:10%;right:10%;background:#061427d9;text-align:center;padding:15px;font-size:15px;color:#e4f8ff}
@container canis (max-width:825px){
  header{top:14px;gap:5px}nav{grid-template-columns:repeat(4,1fr)}
  nav button{padding:9px 0;gap:6px;font-size:12px}
  .top,.tools{gap:5px}
  .top button,.tools button{padding:7px 10px;font-size:12px;min-height:36px}
  .summary{gap:9px;margin-bottom:11px}.summary p{font-size:12px}
  .top .hint{display:none}
}
@container canis (max-width:530px){
  .eyebrow,.counter{font-size:10px;letter-spacing:.05em}
  .eyebrow{gap:5px}
  .top button,.tools button{padding:7px 8px}
  .readout{font-size:10px}
  .summary p{max-width:33ch}
  .scan{top:13%;padding:8px 11px;width:200px}
  .scan svg{height:37px}
  .scan label{font-size:11px}
}
@media(max-height:570px) {
  header{top:10px}.summary{margin-bottom:7px}.summary p,.counter,.eyebrow,.readout{display:none}
  h1,.summary h2{font-size:19px}footer{bottom:6px}nav button{padding:6px 0;font-size:12px}
  .scan{top:17%;padding:8px 14px}.scan svg{height:35px}
}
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
    <canvas tabindex="0" aria-label="Canis II 虚构冰崖。拖动转向，滚轮缩放。点击或 H 键显隐界面，Esc 退出。"></canvas>
    <div class="hud">
      <header>
        <div><p class="eyebrow">SIRIUS III &nbsp; / &nbsp; 虚构卫星</p><h1>Canis II</h1></div>
        <div class="top">
          <button data-clean title="H 隐藏；点击画面恢复">净景<span class="hint"> · H</span></button>
          <button data-info aria-expanded="false">资料</button>
          <button data-exit>返回<span class="hint"> · Esc</span></button>
        </div>
      </header>
      <div class="transect" hidden></div>
      <div class="scan" hidden>
        <label>横切位置<output id="line-out">50%</output><input type="range" data-scan-y min="15" max="85" step="1" value="50"></label>
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" role="img" aria-label="沿虚线由左至右的相对高程，以模拟半径为单位"><path stroke="#ffe0a0" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"/></svg>
        <span class="readout" id="stats"></span>
      </div>
      <footer>
        <div class="summary">
          <div>
            <span class="readout" id="position"></span>
            <h2 aria-live="polite"></h2><p class="note"></p>
            <div class="legend" hidden>低<i></i>高 · 相对高程伪色</div>
          </div>
          <div class="tools">
            <button data-mode aria-pressed="false">高程</button>
            <button data-scan aria-pressed="false">剖面</button>
            <button data-tune aria-expanded="false">调节</button>
            <button data-reset>复位</button>
          </div>
        </div>
        <nav aria-label="观测视角">${Object.entries(VIEWS).map(([key,p],i)=>`<button data-view="${key}" aria-pressed="false"><b>0${i+1}</b>${p.name}</button>`).join('')}</nav>
      </footer>
      <aside id="tune" hidden>
        <h2>手动取景</h2>
        <p>拖动转向，滚轮缩放。地形固定，改变光向看阴影换边。点击画面进入或退出净景。</p>
        <label>镜头经度<output id="lon-out"></output><input data-field="lon" type="range" min="-180" max="180"></label>
        <label>镜头纬度<output id="lat-out"></output><input data-field="lat" type="range" min="-86" max="86"></label>
        <label>光向偏角<output id="sun-out"></output><input data-field="sun" type="range" min="-136" max="136"></label>
        <label>视半径 / 短边<output id="range-out"></output><input data-field="range" type="range" min=".28" max="3.8" step=".001"></label>
        <button data-close>完成</button>
      </aside>
      <aside id="info" hidden>
        <h2>天狼星 III · 第二颗虚构卫星</h2>
        <p><b>观测　</b>${SCIENCE.observed}</p>
        <p><b>推演　</b>${SCIENCE.inference}</p>
        <p><b>虚构　</b>${SCIENCE.fiction}</p>
        <p>比较 03、04 的光照；开启「剖面」读取虚线沿途的相对高度。R 为虚构参考半径，非实测数值。可用数字键 1–8 切换机位。</p>
        <button data-close>继续观测</button>
      </aside>
    </div>
    <p class="loading" role="status">正在生成断阶地形…</p>
    <p class="alert" role="alert" hidden></p>`;
  const canvas = shadow.querySelector('canvas');
  const mode = shadow.querySelector('[data-mode]');
  const exit = shadow.querySelector('[data-exit]');
  const alert = shadow.querySelector('.alert');
  const controls = [...shadow.querySelectorAll('input[data-field]')];
  const presets = [...shadow.querySelectorAll('[data-view]')];
  const hud = shadow.querySelector('.hud');
  const scan = shadow.querySelector('.scan');
  const transect = shadow.querySelector('.transect');
  const line = shadow.querySelector('[data-scan-y]');
  const get = key => shadow.getElementById(key);
  const loading = shadow.querySelector('.loading');
  const signals = new AbortController();
  const listener = { signal: signals.signal };
  let tex, data, worker, workerUrl;
  let preset = 'arrival', state = projectView(preset), gl, program, uv, us, um, frame = 0, destroyed = false;
  const win = container.ownerDocument.defaultView;
  container.append(root);

  function fail(error) {
    loading.hidden = true;
    hud.hidden = false;
    root.dataset.render = 'failed';
    alert.hidden = false;
    alert.textContent = '观测信号不可用：' + error.message;
  }

  function updateScan() {
    if (!data || scan.hidden || !canvas.width) return;
    const row = line.valueAsNumber / 100;
    const aspect = canvas.width / canvas.height;
    const {frame: camera} = framing(preset, state, aspect);
    const values = profile(data,state,camera,aspect,row);
    const surface = values.filter(v=>v!==null);
    let d='', breakLine=true;
    values.forEach((v,i)=>{
      if (v===null) breakLine=true;
      else {
        d+=(breakLine?'M':'L')+i+' '+(30-v*470).toFixed(2);
        breakLine=false;
      }
    });
    transect.style.top = line.value+'%';
    get('line-out').textContent = line.value+'%';
    scan.querySelector('path').setAttribute('d',d);
    get('stats').textContent = surface.length
      ? '相对起伏  '+ ((Math.max(...surface)-Math.min(...surface))*100).toFixed(2)+'% R'
      : '未切过月面';
  }

  function requestDraw() {
    if (destroyed || !gl || !program || !tex || frame) return;
    frame = win.requestAnimationFrame(() => {
      frame = 0;
      if (destroyed || gl.isContextLost()) return;
      const bounds = canvas.getBoundingClientRect();
      if (bounds.width < 1 || bounds.height < 1) return;
      const dpr = Math.min(1.35, win.devicePixelRatio || 1, 2304/bounds.width, 1536/bounds.height);
      const width = Math.max(1, Math.round(bounds.width * dpr));
      const height = Math.max(1, Math.round(bounds.height * dpr));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.uniform2f(us, width, height);
      const rad = Math.PI / 180;
      gl.uniform4f(uv, state.lon * rad, state.lat * rad, state.sun * rad, state.range);
      gl.uniform1i(um, state.mode);
      const layout = framing(preset,state,width/height);
      gl.uniform4fv(gl.getUniformLocation(program,'framing'),layout.frame);
      gl.uniform4fv(gl.getUniformLocation(program,'giant'),layout.giant);
      gl.uniform1i(gl.getUniformLocation(program,'plate'),0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.getError() !== gl.NO_ERROR) return fail(Error('WebGL 绘制错误'));
      loading.hidden = true;
      updateScan();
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
    const modified = Object.keys(state).some(k=>state[k]!==VIEWS[preset][k]);
    shadow.querySelector('.note').textContent = modified
      ? '手动取景 · 点击复位可回到选定机位。' : state.note;
    get('position').textContent = 'SIR3-II   /   ' + (state.mode ? '高程伪色' : '模拟反射光') +
      '   ·   ' + state.lon + '°  ' + state.lat + '°';
    requestDraw();
  }

  function upload() {
    if (!data || destroyed || !gl || gl.isContextLost()) return;
    const { width, bytes } = data;
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < width) return fail(Error('设备可用纹理宽度不足 '+width));
    tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,width/2,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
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
      upload();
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
    tex = null;
    fail(Error('WebGL 上下文已丢失，等待恢复'));
  }, listener);
  canvas.addEventListener('webglcontextrestored', initGl, listener);
  for (const button of presets) button.addEventListener('click', () => {
    closePanels();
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
  function closePanels(){
    for(const k of ['tune','info']){
      get(k).hidden=true;
      shadow.querySelector('[data-'+k+']').setAttribute('aria-expanded','false');
    }
  }
  for(const k of ['tune','info']){
    const button=shadow.querySelector('[data-'+k+']');
    button.addEventListener('click',()=>{
      const closed=get(k).hidden;
      closePanels();
      button.setAttribute('aria-expanded',String(closed));
      get(k).hidden=!closed;
    },listener);
    get(k).querySelector('[data-close]').addEventListener('click',()=>{
      closePanels();
      button.focus();
    },listener);
  }
  shadow.querySelector('[data-reset]').addEventListener('click',()=>{
    state=projectView(preset);
    line.value='50';
    update();
  },listener);
  shadow.querySelector('[data-scan]').addEventListener('click',event=>{
    closePanels();
    scan.hidden=!scan.hidden;
    transect.hidden=scan.hidden;
    event.currentTarget.setAttribute('aria-pressed',String(!scan.hidden));
    updateScan();
  },listener);
  line.addEventListener('input',updateScan,listener);
  const clean=()=>{
    closePanels();
    hud.hidden=!hud.hidden;
    canvas.focus({preventScroll:true});
  };
  shadow.querySelector('[data-clean]').addEventListener('click',clean,listener);
  let drag=null;
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return;
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,initial:state,moved:false};
  },listener);
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<4) return;
    drag.moved=true;
    const scale=60/(Math.min(canvas.clientWidth,canvas.clientHeight)*drag.initial.range);
    const roll=state.frame[2], c=Math.cos(roll),s=Math.sin(roll);
    const lon=Math.round(drag.initial.lon-(dx*c-dy*s)*scale);
    const lat=Math.round(drag.initial.lat+(dy*c+dx*s)*scale);
    state=projectView(preset,{...state,lon:((lon+540)%360)-180,lat});
    update();
  },listener);
  canvas.addEventListener('pointerup',event=>{
    if(drag?.id!==event.pointerId) return;
    if(!drag.moved) clean();
    drag=null;
  },listener);
  canvas.addEventListener('lostpointercapture',()=>{drag=null;},listener);
  canvas.addEventListener('wheel',event=>{
    if(event.ctrlKey||event.metaKey)return;
    event.preventDefault();
    const delta=Math.sign(event.deltaY);
    const range=Math.round(state.range*Math.pow(1.12,-delta)*1000)/1000;
    state=projectView(preset,{...state,range});
    update();
  },{...listener,passive:false});
  function releaseTerrainWorker() {
    worker?.terminate();
    worker = null;
    if (workerUrl) win.URL.revokeObjectURL(workerUrl);
    workerUrl = null;
  }
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    signals.abort();
    if (frame) win.cancelAnimationFrame(frame);
    observer.disconnect();
    releaseTerrainWorker();
    data=null;
    if (gl && !gl.isContextLost()) {
      gl.useProgram(null);
      if (tex) gl.deleteTexture(tex);
      if (program) gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    tex = program = gl = null;
    root.remove();
  };
  const leave = () => { destroy(); onExit({ id: ID, route: ROUTE, lastPreset: preset }); };
  exit.addEventListener('click', leave, listener);
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key==='Escape') leave();
    else if (event.key.toLowerCase()==='h') clean();
    else if (/^[1-8]$/.test(event.key)) presets[Number(event.key)-1].click();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }, listener);
  initGl();
  if (program) try {
    // Build-injected source keeps the module worker available in the offline HTML.
    // Source previews (no build define) keep using the sibling terrain module.
    if (typeof __CANIS2_WORKER__ === 'string') {
      workerUrl = win.URL.createObjectURL(new win.Blob([__CANIS2_WORKER__], { type: 'text/javascript' }));
    }
    // Chromium allows a classic Blob worker in file:// Atlas. Module workers
    // on that opaque origin fail to load; the build define contains an IIFE.
    worker = workerUrl
      ? new win.Worker(workerUrl)
      : new win.Worker(new win.URL('./terrain.mjs', import.meta.url), { type: 'module' });
    worker.addEventListener('message', event => {
      releaseTerrainWorker();
      data = event.data;
      upload();
    }, { ...listener, once: true });
    worker.addEventListener('error', event => {
      event.preventDefault();
      releaseTerrainWorker();
      fail(event.error ?? new Error(event.message || '地形工作线程无法启动'));
    }, { ...listener, once: true });
    worker.addEventListener('messageerror', () => {
      releaseTerrainWorker();
      fail(new Error('地形工作线程返回无效数据'));
    }, { ...listener, once: true });
  } catch (error) {
    releaseTerrainWorker();
    fail(error);
  }
  update();
  exit.focus({ preventScroll: true });
  return { destroy };
}
