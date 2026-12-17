import { renderer } from './render.js';
import { css } from './ui.js';
import { clamp, identity, pose, views, wrap } from './views.js';

export { identity };
const pad = n => String(n).padStart(2,'0');
const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;

export function mountArgosI(host, {onExit = ()=>{}, initialView = 0} = {}) {
  let view = pose(initialView);
  const previousFocus = host.ownerDocument.activeElement;
  const frame = host.ownerDocument.createElement('div');
  const root = frame.attachShadow({mode:'open'});
  root.innerHTML = `<style>${css}</style>
  <main lang="zh-CN" aria-label="Argos I 观测器">
    <canvas tabindex="0" aria-label="拖动旋转 Argos I，滚轮缩放，方向键切换机位"></canvas>
    <header>
      <div class="brand">
        <svg aria-hidden="true" viewBox="0 0 44 38">
          <circle cx="22" cy="19" r="13.5"/><ellipse cx="22" cy="19" rx="23" ry="5" transform="rotate(-31 22 19)"/>
          <circle cx="38" cy="6" r="2" fill="currentColor"/>
        </svg>ATLAS DRIFT<span>深空观测</span>
      </div>
      <button class="close" aria-label="退出观测">退出观测${icon("M5 5l14 14M19 5L5 19")}</button>
    </header>
    <article>
      <div class="heading">
        <div class="loc">CARINA d &nbsp; / &nbsp; MOON 01</div>
        <h1>Argos I</h1>
        <div class="meta">船底座 · 第一卫星　 /　虚构模型</div>
      </div>
      <div class="note" aria-live="polite" aria-atomic="true">
        <div class="trace"><span></span><i></i><span></span></div>
        <h2></h2><p></p>
        <div class="key">低<b></b>高</div>
      </div>
    </article>
    <footer>
      <div class="row">
        <div class="tools">
          <button class="relief">${icon("M3 12l9-7 9 7-9 7zM3 16l9 7 9-7")}高程</button>
          <button class="reset">${icon("M4 10a8 8 0 1 1 2 8M4 4v6h6")}复位</button>
        </div>
        <div class="level">
          <label for="light">相位角</label>
          <input id="light" type="range" min="0" max="165" step="1">
          <output class="measure" for="light"></output>
        </div>
      </div>
      <div class="controls">
        <nav aria-label="机位">
          <button class="round prev" aria-label="上一景">${icon("M14 5l-7 7 7 7")}</button>
          <div class="numbers">${views.map((v,i)=>`<button data-i="${i}" aria-label="${v.title}">${pad(i+1)}</button>`).join('')}</div>
          <button class="round next" aria-label="下一景">${icon("M10 5l7 7-7 7")}</button>
        </nav>
        <span class="hint">拖动旋转　·　滚轮缩放　·　← → 切换</span>
        <span class="extent"></span>
      </div>
    </footer>
  </main>`;
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas');
  const scene=renderer(canvas);
  host.append(frame);
  const listeners = new AbortController();
  const on = (target,event,handler,extra={}) => target.addEventListener(event,handler,{signal:listeners.signal,...extra});
  let closed = false, pending = 0;
  function refresh() {
    if (closed) return;
    frame.dataset.ready = 'false';
    if (pending) return;
    pending = requestAnimationFrame(()=>{
      pending=0;
      const ratio = Math.min(devicePixelRatio||1,2,1800/Math.max(1,frame.clientWidth));
      const width=Math.max(1,Math.round(frame.clientWidth*ratio)),height=Math.max(1,Math.round(frame.clientHeight*ratio));
      if (width!==canvas.width || height!==canvas.height) { canvas.width=width;canvas.height=height; }
      scene.draw(view);
      $('.extent').textContent = 'λ '+String(Math.round(view.lon)%360).padStart(3,'0')+'°  /  '+view.zoom.toFixed(2)+'×';
      $('.trace span:first-child').textContent = pad(view.index+1)+' / '+pad(views.length);
      $('.trace span:last-child').textContent=view.tag;
      $('h2').textContent=view.title;
      $('p').textContent=view.caption;
      $('.key').classList.toggle('visible',view.relief);
      $('.relief').setAttribute('aria-pressed',String(view.relief));
      $('#light').value = String(view.phase);
      $('.measure').value = view.phase+'°';
      root.querySelectorAll('[data-i]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.i===view.index)));
      frame.dataset.view=String(view.index);
      frame.dataset.ready='true';
    });
  }
  function select(i) {
    if (closed) return;
    view=pose(i);
    refresh();
  }
  const step=delta=>select((view.index+delta+views.length)%views.length);
  const resize=new ResizeObserver(refresh);
  resize.observe(frame);
  function dispose() {
    if (closed) return;
    closed=true;
    listeners.abort();
    resize.disconnect();
    cancelAnimationFrame(pending);
    scene.dispose();
    frame.remove();
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  }
  function exit() { if (!closed) { dispose(); onExit(identity.id); } }
  on($('.close'),'click',exit);
  on($('.prev'),'click',()=>step(-1));
  on($('.next'),'click',()=>step(1));
  on($('.numbers'),'click',e=>{
    const button=e.target.closest('[data-i]');
    if (button) select(+button.dataset.i);
  });
  on($('.relief'),'click',()=>{ view.relief=!view.relief; refresh(); });
  on($('.reset'),'click',()=>select(view.index));
  on($('#light'),'input',e=>{view.phase=e.target.valueAsNumber;refresh();});
  on(root,'keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey) return;
    if (e.key==='Escape') exit();
    else if (e.target.matches('input')) { e.stopPropagation();return; }
    else if (e.key==='ArrowRight') step(1);
    else if (e.key==='ArrowLeft') step(-1);
    else if (e.key==='Home') select(view.index);
    else if (e.key==='+'||e.key==='-') {view.zoom=clamp(view.zoom*(e.key==='+'?1.1:1/1.1),.65,2.5);refresh();}
    else return;
    e.stopPropagation();e.preventDefault();
  });
  let drag=null;
  on(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,lon:view.lon,lat:view.lat,pointer:e.pointerId};
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas,'pointermove',e=>{
    if(drag?.pointer!==e.pointerId)return;
    const k=150/Math.min(canvas.clientWidth,canvas.clientHeight);
    view.lon=wrap(drag.lon-k*(e.clientX-drag.x));
    view.lat=clamp(drag.lat+k*(e.clientY-drag.y),-89,89);
    refresh();
  });
  on(canvas,'lostpointercapture',()=>{drag=null;});
  on(canvas,'wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    view.zoom=clamp(view.zoom*Math.exp(-.0013*e.deltaY),.65,2.5);
    refresh();
  },{passive:false});
  refresh();
  canvas.focus({preventScroll:true});
  return {dispose,select,state:()=>({...view})};
}
