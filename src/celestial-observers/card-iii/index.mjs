import { terrain } from './terrain.mjs';
import { createRenderer } from './renderer.mjs';
import { modes, scenes, observerId, clamp } from './model.mjs';
export { observerId, alias, routes } from './model.mjs';

const styles = `
:host {display:block; width:100%; height:100%; color-scheme:dark}
* {box-sizing:border-box}
main {position:relative; isolation:isolate; height:100%; width:100%; min-height:310px;
 overflow:hidden; background:#040813; color:#f3f6ff; font:14px/1.6 "Noto Sans CJK SC",sans-serif;
 --ink:#fdcf80; --soft:#bbc5d9; --line:#ffffff38; --edge:clamp(16px,3.3vw,56px); outline:none}
canvas {position:absolute; inset:0; width:100%;height:100%;cursor:grab;touch-action:none}
canvas:active {cursor:grabbing}
header,footer {position:absolute;left:0;right:0;display:flex;align-items:center;
 justify-content:space-between;gap:12px;padding:clamp(14px,3.5vh,32px) var(--edge)}
header {top:0;background:linear-gradient(#020712c9,transparent);padding-bottom:7vh;pointer-events:none}
header button, header aside {pointer-events:auto}
small,output,em, .number {font:12px/1.45 "DejaVu Sans Mono",monospace;letter-spacing:1.3px}
small,em,output {color:var(--ink)}
h1,h2,p {margin:0}
h1 {font:500 clamp(19px,2.1vw,30px) "DejaVu Sans",sans-serif;letter-spacing:1.7px;margin:5px 0 0}
h1 b {font:400 13px "Noto Sans CJK SC",sans-serif;letter-spacing:.9px;color:var(--soft);margin-left:12px}
aside,nav,.tools,.experiment,.channel {display:flex;align-items:center;gap:10px}
button {appearance:none;display:inline-flex; align-items:center;justify-content:center;
 gap:6px;cursor:pointer;background:#08101cb3;color:#e1e8f3;min-height:40px;
 padding:0 16px;border:1px solid var(--line);border-radius:6px;white-space:nowrap;font:inherit}
button[aria-pressed=true] {border-color:#ecbd75; color:var(--ink); background:#392b1fd6}
button:hover {background:#29324b}
button:focus-visible,input:focus-visible {outline:2px solid #93d3ff;outline-offset:3px}
.exit {color:var(--ink)}
.channel {position:absolute;top:clamp(28px,5vh,48px);left:50%;transform:translateX(-50%);
 border-radius:7px;gap:0;overflow:hidden;background:#0a111dc7;outline:1px solid var(--line)}
.channel button {border:0;border-radius:0;background:transparent}
.channel button[aria-pressed=true] {background:#e3ebf9;color:#071127}
.channel button:focus-visible {outline-offset:-3px;outline-color:#4c97f2}
.cross {position:absolute;left:50%;transform:translate(-50%,-50%);pointer-events:none;
 width:26px;height:26px;border:1px solid #ffe6aeaa;border-radius:50%;box-shadow:0 0 1px #151003}
.cross::before,.cross::after {content:"";position:absolute;left:50%;top:50%;
 transform:translate(-50%,-50%);background:#ffe4a7;box-shadow:0 0 3px #131516;width:1px;height:9px}
.cross::after {width:9px;height:1px}
footer {bottom:0;flex-wrap:wrap;align-items:flex-end;padding-top:10vh;gap:22px;
 background:linear-gradient(transparent,#020612cc 38%,#040915f7);pointer-events:none}
footer > * {pointer-events:auto}
h2 {font-weight:500;font-size:clamp(20px,2.3vw,34px);line-height:1.35;letter-spacing:2px;margin:4px 0}
p {color:#c4cce0;font-size:14px}
.caption {pointer-events:none}
.caption,.experiment,header>div {text-shadow:0px 1px 4px #01030a}
.experiment {display:grid;grid-template-columns:1fr auto;gap:2px 20px;
 width:min(35vw,370px);font-size:13px;color:#dce3f2}
.experiment output {font-size:16px;text-align:right}
.experiment input {grid-column:span 2;width:100%;height:24px;margin:0;cursor:ew-resize;accent-color:var(--ink)}
.experiment .shadow {font-size:12px;color:#c5d2ea;letter-spacing:.5px}
.experiment .value {text-align:right;color:#c1f3ff;font:13px "DejaVu Sans Mono",monospace}
nav {width:100%;display:grid;grid-template-columns:repeat(8,1fr);gap:7px;align-items:stretch}
nav button {justify-content:flex-start;padding:11px 13px;line-height:1.2;min-width:0}
.number {color:#9eafc5;letter-spacing:0}
[aria-pressed=true] .number {color:inherit}
.info {position:absolute;right:var(--edge);top:100px;max-height:calc(100% - 118px);overflow:auto;
 border:1px solid var(--line);background:#0b1424f7;border-radius:12px;padding:22px;
 width:min(430px,100% - var(--edge)*2);box-shadow:0 15px 45px #020710b0}
.info p {margin-top:14px}
.info strong {color:#ffdb9e}
.info button {margin-top:16px}
[hidden]{display:none!important}
.alert {position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);text-align:center;
 color:#ffcd75;font-size:16px;background:#0a1124;padding:20px}
@media(max-width:1080px) {
  nav button {font-size:13px;justify-content:center;padding:10px 4px}
  nav .number,h1 b {display:none}
  .channel button,aside button {padding:0 11px}
  .caption p {font-size:13px}
}
@media(max-width:790px) {
  header {align-items:flex-start}
  small,em {font-size:10px}
  aside {gap:6px}
  aside button {font-size:12px;min-height:36px;padding:0 10px}
  .channel {top:82px}
  .channel button {min-height:34px;font-size:12px}
  nav {grid-template-columns:repeat(4,1fr);gap:5px}
  nav button {min-height:34px;padding:7px 2px;font-size:12px}
  footer {gap:13px;padding-bottom:max(14px,env(safe-area-inset-bottom));padding-top:6vh}
  .caption p {font-size:12px}
  .experiment {width:100%;gap:1px 12px}
  .experiment input {height:26px}
  .experiment .shadow {font-size:11px}
  h2 {font-size:20px}
}
@media(max-height:650px) {
  header {padding-top:10px;padding-bottom:26px}
  .channel {top:14px} h1 {font-size:17px}
  .caption p,.number,h1 b {display:none}
  .experiment {width:50%;gap:0}
  .experiment input {height:18px}
  footer {padding-bottom:10px;gap:6px}
  nav {grid-template-columns:repeat(8,1fr)}
  nav button {font-size:11px;min-height:32px}
  .info {top:65px;max-height:calc(100% - 80px)}
}
@media(max-width:620px) and (max-height:650px) {
  .channel {top:62px}
  nav {grid-template-columns:repeat(4,1fr)}
  footer {padding-top:22px}
  .experiment {width:57%;font-size:11px}
  .experiment .shadow {font-size:10px}
  .experiment output,.experiment .value {font-size:12px}
  h2 {font-size:16px}
}
`;

const two = number => String(number).padStart(2,'0');
export function mountObserver(host,{onExit}={}) {
  if(!host?.appendChild) throw new TypeError('Provide the observer host element.');
  const before=host.ownerDocument.activeElement;
  const shell=document.createElement('div');
  shell.dataset.observer=observerId;
  const shadow=shell.attachShadow({mode:'open'});
  shadow.innerHTML=`<style>${styles}</style>
    <main tabindex="-1" aria-label="Argos III 虚构卫星观测台">
      <canvas aria-label="拖动旋转卫星，键盘方向键调整视角"></canvas>
      <span class="cross" aria-hidden=true></span>
      <header>
        <div><small>CARINA D &nbsp; / &nbsp; 03</small><h1>Argos III <b>虚构卫星 · 模型推演</b></h1></div>
        <aside><button type="button" id="notes" aria-expanded="false" aria-controls="info">科学说明</button>
        <button type="button" class="exit">退出观测</button></aside>
      </header>
      <div class="channel" role="group" aria-label="显示通道">${modes.map((label,i)=>
        `<button type="button" data-mode="${i}">${label}</button>`).join('')}</div>
      <footer>
        <div class="caption" aria-live="polite"><em></em><h2></h2><p></p></div>
        <div class="experiment">
          <label for="angle">准星处光源高度角</label><output for="angle"></output>
          <input id="angle" type="range" min="-55" max="88" step="1">
          <div class="shadow">平地推演 · 影长 / 杆高</div><span class="value"></span>
        </div>
        <nav aria-label="观察场景">${scenes.map((s,i)=>
          `<button type="button" data-scene="${i}"><span class="number">${two(i+1)}</span>${s.title}</button>`).join('')}</nav>
      </footer>
      <section id="info" class="info" hidden>
        <small>FIELD NOTES / 03</small>
        <p><strong>观测依据 · 月球</strong><br>NASA 的月球观测显示，掠射光让坑壁阴影更长；撞击抛射物落回地面，可形成明亮的辐射纹。</p>
        <p><strong>推演 · 平地上的直杆</strong><br>准星处以光滑球面的切平面为基准。光源高度角为 α 时，影长与杆高之比为 1 / tan α；光源降至地平线或更低时不计算。不是从画面反测的坑深。</p>
        <p><strong>虚构 · Argos III</strong><br>船底座星域、环巨星与卫星均为游戏设定。坑形、云带、相对高度和光照为程序模型，构图不按实际比例。反照率通道为相对示意，等高线没有米制刻度。</p>
        <button type="button" id="resume">继续观测</button>
      </section>
      <div class="alert" role="status">正在生成地形…</div>
    </main>`;
  host.appendChild(shell);
  const $=s=>shadow.querySelector(s), all=s=>[...shadow.querySelectorAll(s)];
  const main=$('main'), canvas=$('canvas'), note=$('#info'), slider=$('#angle'), error=$('.alert');
  const events=new AbortController();
  const on=(node,name,handler)=>node.addEventListener(name,handler,{signal:events.signal});
  let state={...scenes[0]}, sceneIndex=0, renderer, frameID, drag, stopped=false;
  const paint=()=>{
    frameID=0;
    if(!renderer || stopped) return;
    const projection=renderer.draw(state);
    if(!projection) return;
    $('.cross').style.top=(.5-projection.y)*100+'%';
    $('.value').textContent=projection.shadow===null?'夜侧':projection.shadow.toFixed(2)+' ×';
    $('output').textContent=state.alpha+'°';
    slider.value=state.alpha;
    if(state.mode===1 && shadow.activeElement===slider)main.focus({preventScroll:true});
    slider.disabled=state.mode===1;
    $('.experiment').style.visibility=state.mode===1?'hidden':'visible';
    all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.mode===state.mode)));
    all('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.scene===sceneIndex)));
    $('em').textContent=two(sceneIndex+1)+' / 08   ·   '+state.name+'   ·   虚构推演';
    $('h2').textContent=state.title;
    $('.caption p').textContent=state.mode===1?scenes[5].hint:state.mode===2?scenes[6].hint:
      [5,6].includes(sceneIndex)||state.alpha!==scenes[sceneIndex].alpha?'拖动地表或调整光角，对照阴影变化。':state.hint;
    error.hidden=true;
    main.dataset.frame=String((+main.dataset.frame || 0)+1);
  };
  const refresh=()=>{ if(!stopped && !frameID)frameID=requestAnimationFrame(paint); };
  function view(i) {
    sceneIndex=(i+scenes.length)%scenes.length; state={...scenes[sceneIndex]}; refresh();
  }
  const ro=new ResizeObserver(refresh);
  function destroy(){
    if(stopped)return;
    stopped=true;
    ro.disconnect();
    cancelAnimationFrame(frameID);
    events.abort();
    renderer?.destroy();
    shell.remove();
    if(before?.isConnected)before.focus({preventScroll:true});
  }
  function exit() { if(!stopped){destroy();onExit?.();} }
  const notes=open=>{
    note.hidden=!open;
    $('#notes').setAttribute('aria-expanded',String(open));
    $(open?'#resume':'#notes').focus({preventScroll:true});
  };
  on($('.exit'),'click',exit);
  on($('#notes'),'click',()=>notes(note.hidden));
  on($('#resume'),'click',()=>notes(false));
  for(const b of all('[data-scene]'))on(b,'click',()=>view(+b.dataset.scene));
  for(const b of all('[data-mode]'))on(b,'click',()=>{state.mode=+b.dataset.mode;refresh();});
  on(slider,'input',()=>{state.alpha=+slider.value;refresh();});
  on(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    main.focus({preventScroll:true});
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:state.yaw,lat:state.lat};
  });
  on(canvas,'pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    const factor=3/canvas.clientHeight;
    state.yaw=drag.yaw-(e.clientX-drag.x)*factor;
    state.lat=clamp(drag.lat+(e.clientY-drag.y)*factor,-1.53,1.53);
    refresh();
  });
  for(const event of ['pointercancel','pointerup','lostpointercapture'])
    on(canvas,event,e=>{if(e.pointerId===drag?.id)drag=null;});
  on(main,'keydown',e=>{
    e.stopPropagation();
    if (e.key==='Escape') {
      // The native <dialog> would otherwise dismiss the entire instrument.
      e.preventDefault();
      return note.hidden?exit():notes(false);
    }
    if(e.key.toLowerCase()==='x')return exit();
    if(!note.hidden)return;
    // Preserve native range keys while keeping the observation shortcuts live.
    if(/^[1-8]$/.test(e.key))view(+e.key-1);
    else if(e.target===slider)return;
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')state.yaw+=e.key==='ArrowLeft'?-.12:.12;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')state.lat=clamp(state.lat+(e.key==='ArrowUp' ? .08 : -.08),-1.53,1.53);
    else return;
    e.preventDefault();refresh();
  });
  on(main,'keyup',e=>e.stopPropagation());
  on(canvas,'webglcontextlost',event=>{
    event.preventDefault();renderer=null;error.hidden=false;error.textContent='图形上下文中断，正在等待恢复。';
  });
  let generation=0;
  async function start(){
    if(stopped)return;
    const request=++generation;
    try {
      const atlas=await terrain(2048,events.signal);
      if(stopped || request!==generation)return;
      renderer=createRenderer(canvas,atlas);
      paint();
    }
    catch(e){if(stopped)return; error.textContent='地形显示失败：'+e.message;error.hidden=false;}
  }
  on(canvas,'webglcontextrestored',start);
  main.focus({preventScroll:true});ro.observe(main);
  frameID=requestAnimationFrame(start);
  return Object.freeze({destroy});
}
