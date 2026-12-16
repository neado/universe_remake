import { ID, ROUTE, ALIAS, SITES, probe, clamp } from './model.mjs';
import { render } from './render.mjs';

export { ID, ROUTE, ALIAS };
const channels = [
  ['visible', '可见光', '增强色 · 虚构光照'],
  ['heat', '热像', '相对热度 · 低 → 高'],
  ['rock', '地形', '示意高程 · 低 → 高'],
];
const style = `
  :host { display:block; width:100%; height:100%; isolation:isolate; overflow:auto; color:#f6f6f0;
    background:#07101b; font:14px/1.5 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;
    --warm:#ffd498; --aqua:#8fe8e8; --muted:#aec0cf; --edge:#ffffff2b; }
  *{box-sizing:border-box} svg{display:block} [hidden]{display:none!important}
  .view{display:flex; flex-direction:column; height:100%; min-height:505px; margin:0; container-type:inline-size}
  .stage{position:relative; flex:auto; min-height:0; overflow:hidden; background:#060c16}
  .field,.fade{position:absolute; inset:0; width:100%; height:100%}
  .field{touch-action:none;cursor:crosshair}
  .fade{pointer-events:none; background:linear-gradient(180deg,#020812c9,transparent 21%,transparent 63%,#060d17d9 95%,#060d17)}
  button{border:1px solid transparent;color:inherit;cursor:pointer;font:inherit;background:transparent;
    padding:8px 14px;min-height:40px;border-radius:8px;white-space:nowrap}
  button:hover{background:#ffffff15}
  :focus-visible{outline:2px solid var(--aqua);outline-offset:2px}
  .field:focus-visible{outline-offset:-4px}
  .working{position:absolute;inset:0;display:grid;place-items:center;background:#060d17aa;pointer-events:none;letter-spacing:.12em}
  .working span{background:#081421cf;border:1px solid var(--edge);color:var(--aqua);padding:12px 19px;border-radius:8px}
  .find:disabled{opacity:.54;cursor:wait}
  .ref{pointer-events:auto;position:relative;z-index:3}header{z-index:2}
  .ref summary{cursor:pointer;border:1px solid var(--edge);border-radius:7px;list-style:none;padding:9px 11px;background:#101c2bd9}
  .ref section{position:absolute;right:0;top:110%;width:min(340px,84vw);padding:14px 18px;border:1px solid var(--edge);background:#091321fb;border-radius:10px;box-shadow:0 8px 40px #04091288}
  .ref p{margin:8px 0;font-size:13px;line-height:1.72}.ref b{color:var(--warm)}
  header,.identity,.tabs,.frame-actions,.headline,.dock,.plot-label,.strap,.legend{display:flex;align-items:center}
  header{position:absolute;top:0;left:0;width:100%;padding:24px 3.2%;gap:16px;pointer-events:none}
  header button,.tabs{pointer-events:auto}
  .identity{gap:14px;margin-right:auto;white-space:nowrap}
  .identity svg{color:var(--warm);width:36px;height:36px}
  .identity b{font:600 25px/1.15 'Liberation Sans',sans-serif;letter-spacing:1px}
  .identity small,.strap,.label,.no,.legend{font:11px/1.5 'Liberation Mono',monospace;letter-spacing:1.5px}
  .identity small{display:block;color:var(--warm);font-size:10px;letter-spacing:2px;margin-bottom:4px}
  .identity i{font-size:12px;font-style:normal;color:#e1e5e4;margin-left:10px}
  .tabs{gap:4px;padding:4px;background:#07101cdb;border:1px solid var(--edge);border-radius:11px}
  .tabs button{font-size:13px;min-width:70px}
  .tabs button[aria-pressed=true]{color:#151823;background:var(--warm);font-weight:700}
  .close,.find{background:#101c2bd9;border-color:var(--edge);display:flex;gap:8px;align-items:center}
  .close{min-height:48px}
  .legend{position:absolute;right:3.2%;top:91px;gap:8px;color:#e5ebf1;letter-spacing:.5px;text-shadow:0 1px 4px #000}
  .legend i{width:79px;height:5px;border-radius:5px;border:1px solid #ffffff29}
  .legend[data-mode=heat] i{background:linear-gradient(90deg,#101724,#286493,#4bc2b5,#f3793d,#ffd350,#fff)}
  .legend[data-mode=rock] i{background:linear-gradient(90deg,#20404f,#d9dec5)}
  .legend[data-mode=visible] i{display:none}
  .story{pointer-events:none;position:absolute;bottom:25px;left:3.2%;max-width:75%;text-shadow:0 2px 8px #030508}
  .strap{color:var(--warm);font-weight:600;gap:10px;font-size:12px}
  .strap:before{content:"";width:28px;height:1px;background:var(--warm)}
  h2{margin:6px 0;font-size:clamp(24px,2.65cqw,42px);line-height:1.22;letter-spacing:.05em;font-weight:600}
  .story p{margin:7px 0 0;color:#e4ebf2;font-size:14px}
  .pin{position:absolute;pointer-events:none;width:32px;height:32px;border-radius:50%;border:1px solid white;
    transform:translate(-50%,-50%);box-shadow:0 0 0 1px #08212c5c,0 0 14px #09121d8c;display:grid;place-items:center}
  .pin:after{content:"";width:5px;height:5px;border:1px solid #092137;border-radius:50%;background:white}
  .pin span{position:absolute;left:39px;top:-1px;padding:5px 10px;font-size:13px;border-radius:6px;color:white;
    white-space:nowrap;background:#081320d9;border:1px solid #fff5}
  .pin.flip span{left:auto;right:39px}
  .dock{flex:none;padding:19px 3.2%;border-top:1px solid #c6d4e62b;gap:2.6%;background:#09111d}
  nav{display:flex;justify-content:space-between;gap:6px;flex:1}
  nav button{display:flex;align-items:center;gap:10px;padding:12px 14px;font-size:15px;border-radius:8px}
  .no{color:#8197b0;font-size:11px;letter-spacing:.5px}
  nav button[aria-pressed=true]{border-color:#ffd59869;color:var(--warm);background:#f9b95a12}
  nav button[aria-pressed=true] .no{color:var(--warm)}
  .scan{width:34%;border-left:1px solid var(--edge);padding-left:2.6%}
  .plot-label{gap:8px;justify-content:space-between;margin-bottom:6px;font-size:12px;color:var(--muted)}
  output{color:var(--aqua);font-weight:600}
  .plot{display:block;width:100%;height:34px}
  .find{color:var(--aqua);font-size:13px;min-height:44px}
  @container(max-width:1050px){nav button{padding:9px 10px;gap:6px;flex-direction:column;font-size:14px}
    .scan{width:36%}.identity i{display:none}}
  @container(max-width:750px){
    header{flex-wrap:wrap;gap:12px 6px;padding:17px 5%}.identity svg{width:28px}.identity{gap:9px}
    .identity b{font-size:21px}.identity small{font-size:9px}.identity i{display:inline;font-size:11px}
    .ref summary{font-size:12px;padding:8px}.ref section{right:-70px}.identity i{display:none}.tabs{order:3;flex-basis:100%;justify-content:space-between;padding:3px}
    .tabs button{flex:1;padding:5px;min-height:36px}
    .close{padding:6px 10px;min-height:40px;font-size:12px}
    .legend{top:126px;right:5%;font-size:10px}
    .dock{flex-wrap:wrap;gap:11px 3%;padding:12px 5% max(14px,env(safe-area-inset-bottom))}
    nav{flex-basis:100%;gap:4px}nav button{padding:4px;flex:1;gap:1px;font-size:13px}
    .scan{flex:1;padding:0;border:none}
    .plot-label{font-size:11px;gap:4px}
    .find{padding:7px;min-height:44px;font-size:12px}
    .find svg{display:none}
    .story{max-width:90%;bottom:17px;left:5%}
    .story p{font-size:12px;margin-top:3px}.strap{font-size:10px}
    .pin{width:24px;height:24px}.pin span{font-size:11px;top:-4px;left:29px}.pin.flip span{right:29px}
    .fade{background:linear-gradient(180deg,#020812d9,transparent 32%,transparent 60%,#060d17ec 99%)}
  }
  @container(max-width:390px){.identity i{display:none}.plot-label span{font-size:10px}}
`;

// Self-contained: never takes over a global key listener, navigation state, or animation loop.
export function mountLyraI(container, { onExit } = {}) {
  const doc = container.ownerDocument;
  const previous = doc.activeElement;
  const host = doc.createElement('div');
  host.dataset.observer = ID;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${style}</style>
    <section class="view" aria-label="Lyra I 轨道观测">
      <div class="stage">
        <canvas tabindex="0" class="field" aria-label="虚构天体热度探针，点按月面或使用方向键移动"></canvas>
        <div class="fade"></div><div role="status" class="working" hidden><span>正在重建月面…</span></div>
        <div class="pin" hidden><span></span></div>
        <header>
          <div class="identity">
            <svg viewBox="0 0 40 40" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width="1.35">
              <path d="m6 4 10 28 18-10L25 7 6 4 30 23M13 8l7 18m-1-17 5 14"/>
              <circle cx="6" cy="4" r="2.4" fill="currentColor"/><circle cx="16" cy="32" r="2.4"/><circle cx="34" cy="22" r="2.4"/>
            </g></svg>
            <div><small>VEGA B / 01</small><b>Lyra I</b><i>虚构卫星 · 模型推演</i></div>
          </div>
          <div class="tabs" role="group" aria-label="观测通道">
            ${channels.map(([id,name]) => `<button type="button" data-mode="${id}">${name}</button>`).join('')}
          </div>
          <details class="ref"><summary>依据</summary><section>
            <p><b>观测</b>　哈勃与韦布拍到了织女星的碎屑盘。朱诺号在木卫一的熔岩湖边缘探测到强红外信号。</p>
            <p><b>推演</b>　用破裂的冷壳和露出的熔融物解释亮边。热度 0–100 只表示模型内的相对强弱，不是温标。</p>
            <p><b>虚构</b>　这里的 Vega b、Lyra I、湖泊和观测站位都是游戏设定。画面不按实际比例绘制。</p>
          </section></details>
          <button type="button" class="close" aria-label="退出观测"><span aria-hidden="true">×</span> 退出</button>
        </header>
        <div class="legend"><i></i><span></span></div>
        <div class="story" aria-live="polite"><div class="strap"></div><h2></h2><p></p></div>
      </div>
      <div class="dock">
        <nav aria-label="观测站位">${SITES.map(({name},i) =>
          `<button type="button" data-site="${i}"><span class="no">0${i+1}</span>${name}</button>`).join('')}</nav>
        <div class="scan"><div class="plot-label"><span>横截线 · 相对热度</span><output aria-live="polite"></output></div>
          <canvas class="plot" width="630" height="70" aria-label="当前探针所在行的模型热度曲线"></canvas></div>
        <button type="button" class="find" title="找出当前横截线上最热的可见月面采样点">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="7.3"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>
          </svg>找热峰</button>
      </div>
    </section>`;
  const $ = sel => root.querySelector(sel);
  const stage = $('.stage'), field = $('.field'), pin = $('.pin'), graph = $('.plot');
  const events = new AbortController();
  const listen = (element, type, fn) => element.addEventListener(type, fn, { signal: events.signal });
  let site = 0, channel = 'visible', f, x = .45, y = .56, stopped = false, pointer = null;
  let peaks = [], lineY;
  function scan() {
    peaks = Array.from({ length: 315 }, (_, i) => {
      const u = (i + .5)/315;
      return { x: u, data: probe(f, u*f.w, y*f.h) };
    });
    lineY = y;
  }
  function drawProbe() {
    if (!f) return;
    const reading = probe(f, x*f.w, y*f.h);
    if (!reading) return;
    if (lineY !== y) scan();
    pin.hidden = false;
    pin.style.left = x*100 + '%'; pin.style.top = y*100 + '%';
    pin.classList.toggle('flip', x > .66);
    $('.pin span').textContent = reading.feature + '  /  ' + reading.value;
    $('output').textContent = reading.feature + ' · ' + reading.value + ' / 100';
    const c = graph.getContext('2d');
    c.clearRect(0,0,630,70);
    c.fillStyle = '#60799126'; c.fillRect(0,34,630,2); c.fillRect(0,68,630,2);
    c.strokeStyle = '#8fe8e8'; c.lineWidth = 2.8; c.beginPath();
    let pen = false;
    for (const p of peaks) {
      if (!p.data) { pen = false; continue; }
      c[pen ? 'lineTo' : 'moveTo'](p.x*630, 68-.64*p.data.value); pen = true;
    }
    c.stroke(); c.fillStyle = '#ffcf87'; c.fillRect(x*630-1,0,3,70);
  }
  function move(u, v) {
    const nx = clamp(u), ny = clamp(v);
    if (!probe(f, nx*f.w, ny*f.h)) return;
    x = nx; y = ny; drawProbe();
  }
  let generation = 0, layers;
  const buffer = doc.createElement('canvas');
  function showLayer() {
    if (layers) field.getContext('2d',{alpha:false}).putImageData(layers[channel],0,0);
    for (const b of root.querySelectorAll('button[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === channel));
    $('.legend').dataset.mode = channel;
    $('.legend span').textContent = channels.find(c => c[0] === channel)[2];
  }
  async function redraw(reset = false) {
    if (stopped || !stage.clientWidth || !stage.clientHeight) return;
    const ratio = Math.min(1.5, doc.defaultView.devicePixelRatio || 1, 1550/stage.clientWidth, 990/stage.clientHeight);
    const job = ++generation;
    f = layers = null;
    $('.working').hidden = false; $('.find').disabled = true; pin.hidden = true;
    $('output').textContent = '采样中';
    graph.getContext('2d').clearRect(0,0,graph.width,graph.height);
    buffer.width = Math.max(1,Math.round(stage.clientWidth*ratio));
    buffer.height = Math.max(1,Math.round(stage.clientHeight*ratio));
    const result = await render(buffer, site, () => stopped || job !== generation);
    if (stopped || job !== generation || !result) return;
    ({ f, layers } = result);
    field.width = f.w; field.height = f.h;
    $('.working').hidden = true; $('.find').disabled = false;
    if (reset || !probe(f, x*f.w, y*f.h)) {
      x = site === 0 ? .39 : f.ox/f.w;
      y = site === 0 ? .56 : f.oy/f.h;
    }
    lineY = null;
    drawProbe();
    for (const b of root.querySelectorAll('button[data-site]')) b.setAttribute('aria-pressed', String(+b.dataset.site === site));
    showLayer();
    $('.strap').textContent = 'LYRA I  /  虚构观测  ·  0' + (site+1);
    $('h2').textContent = SITES[site].title;
    $('.story p').textContent = SITES[site].hint;
  }
  function aim(event) {
    if (!f) return;
    const r = field.getBoundingClientRect();
    move((event.clientX - r.left)/r.width, (event.clientY - r.top)/r.height);
  }
  listen(field, 'pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId; field.setPointerCapture(pointer); aim(e);
  });
  listen(field, 'pointermove', e => { if (pointer === e.pointerId) aim(e); });
  for (const type of ['pointercancel','lostpointercapture','pointerup']) {
    listen(field, type, e => { if (e.pointerId === pointer) pointer = null; });
  }
  listen(root, 'click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    $('.ref').open = false;
    if (btn.dataset.site != null) { site = +btn.dataset.site; redraw(true); }
    if (btn.dataset.mode) { channel = btn.dataset.mode; showLayer(); }
    if (btn === $('.find') && peaks.length) {
      const best = peaks.reduce((a,b) => (b.data?.value ?? -1) > (a.data?.value ?? -1) ? b : a);
      move(best.x, y);
    }
    if (btn === $('.close')) exit();
  });
  listen(root, 'keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if ($('.ref').open) { $('.ref').open = false; $('.ref summary').focus(); }
      else exit();
      return;
    }
    const direction = { ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0] }[e.key];
    if (direction && f) {
      e.preventDefault(); move(x+.014*direction[0], y+.014*direction[1]);
    }
  });
  const resize = new ResizeObserver(() => {
    if (field.clientWidth !== lastWidth || field.clientHeight !== lastHeight) {
      lastWidth = field.clientWidth; lastHeight = field.clientHeight; redraw();
    }
  });
  container.append(host);
  let lastWidth = field.clientWidth, lastHeight = field.clientHeight;
  redraw(true); resize.observe(stage);
  $('.close').focus({ preventScroll:true });
  function destroy() {
    if (stopped) return;
    stopped = true; resize.disconnect(); events.abort();
    if (pointer != null && field.hasPointerCapture(pointer)) field.releasePointerCapture(pointer);
    field.width = field.height = graph.width = graph.height = buffer.width = buffer.height = 0;
    layers = f = null; peaks = [];
    host.remove();
    if (previous?.isConnected) previous.focus({ preventScroll:true });
  }
  function exit() {
    if (stopped) return;
    destroy(); onExit?.({ id:ID, route:ROUTE, site:SITES[site].name, channel });
  }
  return { destroy };
}
