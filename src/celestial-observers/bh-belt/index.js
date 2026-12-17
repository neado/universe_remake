import {createField} from './field.js';
import {belt, gradient, views} from './model.js';

const style=`
:host { position:absolute; inset:0; display:block; color-scheme:dark; }
* { box-sizing:border-box; }
main {
  --ink:#f5f2eb; --gold:#fed39c; --cool:#bce8f3;
  --gutter:clamp(18px,3.2vw,68px);
  position:absolute; inset:0; isolation:isolate; overflow:hidden;
  font:14px/1.48 "Noto Sans CJK SC","Microsoft YaHei",sans-serif; color:var(--ink);
  background:#03050a; font-variant-numeric:tabular-nums; container-type:size;
}
canvas { cursor:ew-resize; touch-action:none; }
canvas,.scrim { position:absolute; inset:0; width:100%; height:100%; z-index:-1; }
.scrim { pointer-events:none; background:linear-gradient(#030610b0, transparent 22%, transparent 63%, #030714ce 87%, #030714fc),radial-gradient(ellipse at center,transparent 50%,#03071444); }
header,footer,.row,nav,.sampling { display:flex; align-items:center; gap:14px; }
header,footer { position:absolute; left:var(--gutter); right:var(--gutter); justify-content:space-between; }
header { top:clamp(14px,4cqh,56px); align-items:flex-start; }
footer { bottom:clamp(14px,4cqh,56px); align-items:end; }
h1,h2,p { margin:0; font-weight:400; text-shadow:0 2px 6px #000; }
h1 { font-size:clamp(18px,2.15cqw,34px); letter-spacing:.095em; margin-top:3px; }
h2 { font-size:clamp(22px,2.6cqw,44px); letter-spacing:.075em; margin:5px 0; }
p { color:#e3e7f0; font-size:14px; }
small,.tag { color:var(--gold); letter-spacing:.17em; font:12px/1.4 "DejaVu Sans Mono",monospace; }
small { letter-spacing:.13em; }
.tag { display:flex; gap:10px; align-items:center; }
.tag:before { content:''; width:25px; border-top:1px solid; }
button,input { cursor:pointer; font:inherit; }
button { color:var(--ink); background:#08101d92; border:1px solid #b3cbe04d; border-radius:4px; min-height:42px; padding:8px 15px; }
button:focus-visible,input:focus-visible,main:focus-visible { outline:2px solid var(--cool); outline-offset:2px; }
button[aria-pressed=true],button[aria-expanded=true],button:hover { background:#302a24; color:var(--gold); border-color:var(--gold); }
button:active { transform:translateY(1px); }
nav { margin-top:20px; gap:10px; }
nav button { font:22px/1.2 "DejaVu Sans",sans-serif; min-width:48px; }
nav small { min-width:72px; text-align:center; color:var(--ink); }
.meta { width:49%; }
#fly { border-color:#9db5c6aa; min-height:38px; padding:6px 13px; margin-left:6px; font:13px/1.4 "Noto Sans CJK SC",sans-serif; }
#fly[aria-pressed=true] { border-color:var(--cool); color:var(--cool); }
.panel { width:min(399px,45%); text-shadow:0 1px 5px #000; }
.panel p { margin:7px 0 0; font-size:12px; color:#cbd4e4; }
.sampling { justify-content:space-between; border-bottom:1px solid #e6cb9966; padding:0 0 10px; }
output { font:23px "DejaVu Sans Mono", monospace; color:var(--gold); }
label { display:flex; align-items:center; gap:13px; margin-top:12px; }
input { accent-color:var(--gold); width:0; min-width:54px; flex:1; margin:0; height:30px; }
.secondary { color:var(--cool); }
aside { position:absolute; right:var(--gutter); top:clamp(74px,14cqh,138px); width:min(387px,100% - 2*var(--gutter)); max-height:68%; overflow:auto; background:#070f1df7; border:1px solid #d9ba866b; border-radius:6px; padding:22px; box-shadow:0 15px 50px #0008; }
aside p+p { margin-top:14px; }
aside b { color:var(--gold); font-weight:500; }
@container (max-width:740px) {
 .row { gap:7px; } button { padding:8px 10px; min-height:40px; }
 header .tag { font-size:10px; letter-spacing:0; } .tag:before { display:none; }
 footer { display:block; } .meta,.panel { width:100%; }
 #fly { margin-left:0; min-height:38px; padding:6px 8px; }
 nav { position:absolute; top:3px; right:0; margin:0; gap:5px; }
 nav button { min-width:37px; padding:5px; } nav small { min-width:48px; letter-spacing:0; }
 .meta small { font-size:10px; } .meta p { min-height:39px; font-size:13px; }
 .panel p { font-size:11px; } .panel { margin-top:5px; }
 .sampling { padding-bottom:6px; } output { font-size:20px; } label { margin-top:5px; }
}
@container (max-width:430px) {
 nav { position:static; justify-content:flex-start; margin:4px 0 0; }
 .meta p { min-height:0; } .panel { margin-top:8px; }
}
@container (max-height:520px) {
 .scrim { background:linear-gradient(#03071489,transparent 30%,transparent 50%, #030714df); }
 header { top:10px; } footer { display:flex; bottom:10px; }
 .meta,.panel { width:49%; } .meta p,.panel p,.tag:before { display:none; }
 .sampling { padding:0; border:none; } h1,h2 { font-size:17px; } nav { position:static; margin:5px 0 0; }
 button,nav button,#fly { min-height:34px; padding:4px 9px; }
 .sampling,.row,label { gap:5px; font-size:12px; } output { font-size:15px; }
}
`;

/** The coordinator owns host layout, input gating and pause/resume. No body,
 * window, or storage changes. Explicit disposal never calls onExit. */
export function mountBhBelt(host,{onExit=()=>{},native=false}={}) {
  const previous=host.ownerDocument.activeElement;
  const shell=host.ownerDocument.createElement('div');
  const root=shell.attachShadow({mode:'open'});
  root.innerHTML=`<style>${style}</style>
  <main tabindex="-1" aria-label="${belt.name}潮差观测">
    <canvas role="img"></canvas><div class="scrim"></div>
    <header>
      <div><small class="tag">BH–BELT &nbsp; / &nbsp; TIDAL SURVEY${native?' · 深空观测仪':''}</small><h1>${belt.name}</h1></div>
      <div class="row">
        <button type="button" id="info" aria-expanded="false" aria-controls="source">依据</button>
        <button type="button" id="exit">${native?'返回巡礼':'退出'}</button>
      </div>
    </header>
    <footer>
      <div class="meta">
        <div aria-live="polite"><small id="code"></small><h2></h2><p id="note"></p></div>
        <nav aria-label="切换观测机位">
          <button type="button" aria-label="上一机位" id="prev">←</button><small id="index"></small>
          <button type="button" aria-label="下一机位" id="next">→</button>
          <button type="button" id="fly" aria-pressed="false">掠飞</button>
        </nav>
      </div>
      <div class="panel">
        <div class="sampling"><span>径向潮差 <span class="secondary">/ 外缘</span></span><output for="r"></output>
          <button type="button" id="vector" aria-pressed="false">潮差箭头</button>
        </div>
        <label>内缘 <input aria-label="取样半径" id="r" type="range" min="${belt.inner}" max="${belt.outer}" step="1"> 外缘 <span id="value"></span></label>
        <p>虚构场景 · 牛顿潮差推演 · u 为游戏单位</p>
      </div>
    </footer>
    <aside id="source" hidden>
      <p><b>观测参照</b>　哈勃在紫外波段观测了恒星被撕裂的事件 AT2022dsb，不是这里的碎岩带。</p>
      <p><b>模型</b>　同一质量、相同小间距，径向潮差比为 (920 / r)³。金箭头表示拉伸，青箭头表示横向压缩，大小为径向的一半。</p>
      <p><b>虚构</b>　盘光、暗影、岩屑与机位均为光学插画。不解算克尔光线，也不由此判定洛希极限或岩石破裂。</p>
    </aside>
  </main>`;
  host.appendChild(shell);
  const $=selector=>root.querySelector(selector);
  const area=$('main'), canvas=$('canvas'), slider=$('#r');
  const render=createField(canvas);
  let current=0, vectors=false, disposed=false, flight=0, frame=0;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const stopFlight=()=>{cancelAnimationFrame(frame);frame=0;};
  const getState=()=>({id:belt.id,view:current,radius:Number(slider.value),vectors,flightProgress:flight,...gradient(Number(slider.value))});
  const paint=()=>{
    if(disposed)return;
    const {radius,radial}=getState();
    const dpr=Math.min(2,window.devicePixelRatio||1,1800/Math.max(1,area.clientWidth),1200/Math.max(1,area.clientHeight));
    const w=Math.round(area.clientWidth*dpr), h=Math.round(area.clientHeight*dpr);
    if(w>0 && h>0){
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      render(views[current],radius,vectors,flight);
    }
    $('#value').textContent=radius+' u';
    $('output').textContent=radial.toFixed(2)+'×';
    $('#vector').setAttribute('aria-pressed',String(vectors));
    $('#fly').setAttribute('aria-pressed',String(flight!==0 || frame!==0));
    $('#fly').textContent=frame?'定格':flight?'回位':'掠飞';
    canvas.dataset.flight=flight.toFixed(3);
    slider.setAttribute('aria-valuetext',radius+' 游戏单位，径向潮差为外缘的 '+radial.toFixed(2)+' 倍');
    canvas.setAttribute('aria-label',views[current].title+(flight?'，掠飞机位':'')+'，逆光碎岩与弯曲盘光'+(vectors?'，金色拉伸和青色压缩箭头':''));
  };
  const plate=n=>{
    stopFlight(); flight=0;
    current=(n+views.length)%views.length;
    const view=views[current];
    $('#code').textContent=view.code;
    $('h2').textContent=view.title;
    $('#note').textContent=view.note;
    $('#index').textContent=String(current+1).padStart(2,'0')+' / '+String(views.length).padStart(2,'0');
    slider.value=String(view.r);
    vectors=Boolean(view.vectors);
    paint();
  };
  const observer=new ResizeObserver(paint);
  const dispose=()=>{
    if(disposed)return;
    disposed=true; stopFlight(); observer.disconnect(); render(null); canvas.width=canvas.height=0;
    shell.remove();
    if(previous?.isConnected)previous.focus?.({preventScroll:true});
  };
  const leave=()=>{if(!disposed){const snapshot=getState();dispose();onExit(snapshot);}};
  const info=()=>{
    const card=$('#source');
    card.hidden=!card.hidden;
    $('#info').setAttribute('aria-expanded',String(!card.hidden));
  };
  $('#info').onclick=info;
  $('#exit').onclick=leave;
  $('#prev').onclick=()=>plate(current-1);
  $('#next').onclick=()=>plate(current+1);
  $('#vector').onclick=()=>{vectors=!vectors;paint();};
  $('#fly').onclick=()=>{
    if(frame){ stopFlight(); paint(); return; }
    if(flight){ flight=0; paint(); return; }
    // Compare a decorrelated close-pass image without moving the physical
    // radius. Reduced-motion users get the same live geometry as a still.
    if(motion.matches){ flight=.82; paint(); return; }
    let start;
    const fly=now=>{
      start??=now;
      const t=Math.min(1,(now-start)/2200);
      flight=t*t*(3-2*t);
      frame=t<1?requestAnimationFrame(fly):0;
      paint();
    };
    frame=requestAnimationFrame(fly);
    paint();
  };
  slider.oninput=()=>{stopFlight();flight=0;paint();};
  // Drag across the field to compare radii without covering the horizon.
  let drag=null;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    stopFlight(); flight=0; paint();
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,r:Number(slider.value),id:e.pointerId};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const fraction=(e.clientX-drag.x)/Math.max(1,canvas.clientWidth*.6);
    slider.value=String(Math.round(drag.r+fraction*(belt.outer-belt.inner)));
    paint();
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  area.onkeydown=e=>{
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation();
      if(!$('#source').hidden)info();else leave();
    } else if((e.key==='ArrowLeft'||e.key==='ArrowRight') && e.target!==slider){
      e.preventDefault();e.stopPropagation();
      plate(current+(e.key==='ArrowRight'?1:-1));
    }
  };
  plate(0);
  observer.observe(area); area.focus({preventScroll:true});
  return {getState,dispose};
}
