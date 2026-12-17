import {makeRelief} from './relief.mjs';
import {model, paint, pixelSize} from './scene.mjs';

export const target = Object.freeze({
  id:'t1e-i', name:'Eos', route:'atlas-orbit:t1e-i', systemId:'trappist-1', bodyId:'trappist-1e',
  key:'moon:trappist-1:t1e-i', moonId:'t1e-i',
});
const views = {
  image:['目视','晨昏双环','明亮的新坑压在旧盆地边缘。沿着浅色喷射纹，找到两坑共用的鞍部。','岩面、母星云层与光照均为示意'],
  flyby:['掠地','越过鞍部','拖动岩面，沿着光照的坑缘飞过。改变光向，看阴影翻过中央隆起。','斜视投影 · 起伏夸张，不表示真实航高'],
  relief:['高程','盆地高程','东经 117° 有一座孤坑。转动岩面，比较它与双坑的深度。','相对高程 · 虚构地形的假色图'],
  sun:['受光','岩壁与背光坡','拖动光向，让坑底从阴影中显现。暖色代表更直接的照射。','模拟入射权重 · 不是热辐射实测'],
  map:['全图','南部双沟','追踪弯过南半球的两道沟槽。拖动地图，将想观察的地点移到中央再切回目视。','等距圆柱投影 · 两极拉伸，经度零点为设定'],
  orbit:['轨道','引力的边界','试探稳定外缘。','假想圆轨道 · 未模拟长期潮汐衰减'],
};
const css=`
:host{display:block;width:100%;height:100%;color:#f4f5f6;font:14px/1.5 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;background:#040810;contain:layout style}
*{box-sizing:border-box}[hidden]{display:none!important}
main{position:relative;isolation:isolate;overflow:hidden;width:100%;height:100%;min-height:480px;container-type:size;--gold:#ffda9f;--mist:#a9bcc7;--edge:#b5d3df42;--inset:clamp(20px,4.2cqw,72px)}
main:not(.clear):before{content:"";position:absolute;z-index:-1;inset:0;pointer-events:none;background:linear-gradient(#030912a6,transparent 16%),radial-gradient(ellipse 45% 42% at 1% 81%,#030811 8%,#030811a0 49%,transparent 95%),linear-gradient(transparent 74%,#030812de 95%)}
canvas{z-index:-3;position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}.orbit-viz{position:absolute;inset:0;width:100%;height:100%;z-index:-2;background:#060c17}.orbit-viz:focus-visible{outline:2px solid #a7ffef;outline-offset:-2px}
button,input{font:inherit;cursor:pointer;color:inherit}button{display:inline-flex;align-items:center;justify-content:center;gap:9px;border:1px solid transparent;background:none;min-height:39px;padding:6px 15px;border-radius:5px;white-space:nowrap;letter-spacing:.04em}
button:hover{background:#84aac42c}button:focus-visible,input:focus-visible,canvas:focus-visible{outline:2px solid #a7ffef;outline-offset:2px}
button[aria-pressed=true]{background:#30405290;color:var(--gold);font-weight:600}
button svg{height:17px;width:17px;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linejoin:round;stroke-linecap:round}
header,footer,.notice{position:absolute;left:var(--inset);right:var(--inset);display:flex;align-items:center}
header{top:0;justify-content:space-between;height:11cqh;min-height:64px;font:12px monospace;letter-spacing:.18em}
.brand{display:flex;gap:12px;align-items:center;font:600 14px/1.4 system-ui;letter-spacing:.24em}.brand svg{width:32px;height:32px}
.exit,.clean,.pin,.reset{font:14px "Noto Sans CJK SC",sans-serif;border-color:var(--edge);background:#07101cc7}
.clean{width:41px;padding:0}.clean svg{width:19px;height:19px}.tools{display:flex;gap:12px}
nav{display:flex;position:absolute;top:5.5cqh;left:50%;transform:translate(-50%,-50%);background:#050b16da;border:1px solid var(--edge);padding:4px;border-radius:7px;flex-wrap:nowrap}
nav button{min-height:31px;font-size:13px;gap:8px;padding:6px 14px}
nav i{height:6px;width:6px;border-radius:50%;background:var(--hue)}
aside{position:absolute;bottom:19cqh;left:var(--inset);width:min(30cqw,385px);pointer-events:none;text-shadow:0 2px 8px #01050c,0 0 22px #030812}
small,.mono,output{font:12px/1.55 ui-monospace,"SF Mono",monospace;letter-spacing:.055em;font-variant-numeric:tabular-nums}
small{display:flex;align-items:center;gap:13px;color:var(--gold);letter-spacing:.12em}
small:before{content:"";display:inline-block;width:30px;height:1px;background:var(--gold)}
h1{font-size:clamp(29px,3.42cqw,60px);font-weight:700;line-height:1.16;letter-spacing:.08em;margin:.25em 0 .35em}
p{margin:9px 0;color:#e1e7ee;font-size:16px;line-height:1.83;max-width:23em}.fine{font-size:13px;color:#adc3d3}
.scale{width:min(20cqw,222px);margin-top:19px}.bar{height:4px;border-radius:2px;background:linear-gradient(90deg,#06112d,#147396,#8ddbc0,#ffc15e,#fc5526)}
.ends{display:flex;justify-content:space-between;font-size:11px;margin:5px 0;color:#bbccdc}
.stats{border-top:1px solid var(--edge);padding-top:10px;margin-top:14px;color:var(--gold);font:14px/1.6 monospace}
footer{bottom:0;height:12.5cqh;min-height:86px;display:grid;grid-template-columns:1fr auto;gap:5cqw;border-top:1px solid var(--edge)}
.controls,.actions{display:flex;align-items:center;gap:4cqw}
.controls label{flex:1;min-width:0;line-height:1.4;color:#cfdae2;font-size:13px;display:block}
.controls output{float:right;color:var(--gold);white-space:nowrap}
input{appearance:none;width:100%;height:23px;display:block;margin:5px 0 0;background:transparent}
input::-webkit-slider-runnable-track{height:2px;background:linear-gradient(to right,var(--gold) var(--pct),#bed3e05e var(--pct))}
input::-webkit-slider-thumb{appearance:none;width:11px;height:11px;border-radius:50%;margin-top:-5px;background:var(--gold);box-shadow:0 0 12px #ffd3825c}
input::-moz-range-track{height:2px;background:#bed3e05e}input::-moz-range-progress{background:var(--gold)}
input::-moz-range-thumb{height:11px;width:11px;border:0;background:var(--gold)}
.actions{gap:12px}.pin{border-color:#ffd69378;color:var(--gold)}.reset{width:41px;padding:0}
.notice{bottom:14cqh;left:auto;width:auto;font:12px monospace;color:var(--gold);text-shadow:0 1px 8px #000}
.loading{position:absolute;inset:0;pointer-events:none;display:grid;place-content:center;color:var(--gold);font:14px monospace;letter-spacing:.13em}
.loading:before{content:"";margin:0 auto 15px;width:32px;height:32px;border-radius:50%;border:1px solid #caeafa4c;border-top-color:var(--gold);animation:spin 1.2s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.loading:before{animation:none}}
.clear header,.clear nav,.clear aside,.clear footer,.clear .notice{display:none}
@container (max-width: 1100px){nav button{padding:5px 9px}footer{gap:4cqw}aside{width:31cqw}p{font-size:14px;line-height:1.65}.controls{gap:3cqw}.fine{font-size:12px}.stats{font-size:12px}.brand{font-size:12px;letter-spacing:.16em;gap:7px}}
@container (max-width: 890px){nav{top:auto;bottom:13cqh;transform:translate(-50%,0)}.notice{bottom:21cqh}aside{bottom:22cqh;width:35cqw}.actions{gap:7px}.pin{padding:4px 9px}.controls{gap:2.5cqw}.controls label,output{font-size:11px}header{height:9cqh}.scale{margin-top:12px}}
@container (max-width: 699px){main:not(.clear):before{background:linear-gradient(#0309129a,transparent 16%,transparent 48%,#030812e3 66%,#030812 98%)}.brand{font-size:11px;letter-spacing:.12em}.brand svg{width:23px}
header{height:8cqh}.tools{gap:6px}.exit{font-size:12px;padding:4px 8px;gap:5px}.clean{width:38px}aside{width:auto;right:var(--inset);bottom:22cqh}.notice{top:9cqh;bottom:auto;font-size:11px}h1{font-size:26px;margin:5px 0}p{font-size:13px;line-height:1.54;margin:5px 0;max-width:100%}.fine{font-size:11px}.scale{position:absolute;right:0;top:18px;width:28cqw;margin:0}.stats{margin-top:4px;padding-top:4px;font-size:12px}.controls{gap:5cqw}.controls label{white-space:nowrap}footer{grid-template-columns:1fr;gap:0;padding:0;height:12cqh;min-height:77px}.actions{position:absolute;right:0;bottom:6.1cqh;transform:translateY(50%)}.controls{padding-right:108px;gap:3cqw}.controls label{display:flex;flex-direction:column;align-items:flex-start}.controls output{font-size:11px}.controls input{margin-top:1px}
nav{bottom:13.7cqh;padding:3px;justify-content:space-around;width:calc(100% - 2 * var(--inset))}nav button{padding:5px 2px;min-height:35px;font-size:13px;gap:5px;flex:1}nav i{width:4px;height:4px}.pin{font-size:12px;padding:4px;min-height:37px}.reset{width:34px;min-height:37px}.pin svg{display:none}small{font-size:11px}}
@container (max-height: 670px){aside{bottom:120px}p{font-size:12px;line-height:1.45}.fine{font-size:11px}h1{font-size:23px}.notice{bottom:auto;top:64px}footer{height:84px}.scale{margin-top:5px}.stats{margin-top:4px;padding-top:4px}}
@container (max-width:890px) and (max-height:670px){nav{bottom:88px}aside{bottom:143px}.actions{bottom:42px}}
@container (max-width: 490px) and (max-height: 650px){aside{background:#060c16ae;padding:5px;border-radius:6px}aside small{font-size:10px}.notice{font-size:10px}.fine{font-size:10px}.scale{display:none}}
@container (max-width: 359px){nav i,.brand svg{display:none}.controls{padding-right:90px;gap:7px}.pin{font-size:10px}.brand{letter-spacing:0}}
`;

const tag = (name, label, min, max, step) =>
  `<label>${label}<output id="${name}-out"></output><input aria-label="${label}" data-key="${name}" type="range" min="${min}" max="${max}" step="${step}"></label>`;

const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const hues=['#ffd693','#ff9467','#71e2d3','#b9c4ff','#a5d2fc','#ddd1bb'];
const markup = `<style>${css}</style><main lang="zh-CN">
<canvas tabindex="0" aria-label="Eos 虚构卫星。左右方向键或拖动改变朝向，上下方向键改变放大倍率。"></canvas>
<svg class="orbit-viz" hidden tabindex="0" viewBox="0 0 1000 620" role="img" aria-label="Eos 假想圆轨道；左右方向键调整半径">
  <defs><radialGradient id="orbit-planet"><stop stop-color="#659fbe"/><stop offset="1" stop-color="#152a44"/></radialGradient></defs>
  <g transform="translate(660 285)" fill="none" stroke="#6792ae" stroke-dasharray="2 6">
    <circle r="220"/><circle r="143"/><circle r="88" stroke="#e7ae6b"/><circle r="99" stroke="#e7ae6b"/>
    <circle r="26" stroke="#8ab2ce" stroke-dasharray="none" fill="url(#orbit-planet)"/>
    <line x2="0" y2="-220" opacity=".4"/>
    <circle data-trial-ring stroke="#9cf4df" stroke-width="1.8" stroke-dasharray="none"/>
    <line data-trial-lead stroke="#9cf4df" stroke-width="1"/>
    <circle data-trial-marker r="5" stroke="none" fill="#b3fff0"/>
    <g fill="#bed2e2" stroke="none" font-family="monospace" font-size="13" text-anchor="middle">
      <text y="-237">Rₕ · 参考希尔半径</text>
      <text y="45">TRAPPIST-1e</text>
      <text y="117" fill="#e7ae6b">0.40–0.45 Rₕ · 参考外缘</text>
      <text data-trial-label fill="#b3fff0" text-anchor="start"></text>
    </g>
  </g>
</svg>
<header><div class="brand"><svg viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="#ffda9f" stroke-width="1.6"><path d="M3 32 17 3l14 29-14-9Z M11 21l6-12 8 15"/><path d="m1 25 33-14"/></svg>ATLAS DRIFT</div>
<div class="tools">
<button type="button" class="clean" title="净景 · 轻点画面恢复（H）" aria-label="净景 · 轻点画面恢复">${icon("M3 9V4h5M16 4h5v5M3 15v5h5M16 20h5v-5M9 9h6v6H9Z")}</button>
<button class="exit" type="button" aria-label="离开观测">${icon("M9 5l-7 7 7 7M2 12h15M14 3h7v18h-7")}离开观测</button></div></header>
<nav aria-label="观测模式">${Object.entries(views).map(([k,v],i)=>`<button type="button" data-view="${k}"><i style="--hue:${hues[i]}"></i>${v[0]}</button>`).join('')}</nav>
<aside><small>EOS　/　TRAPPIST-1e · 虚构卫星</small><h1></h1><p class="description"></p><p class="fine"></p>
<div class="scale"><div class="bar"></div><div class="ends"><span></span><span></span></div></div>
<div class="stats"></div></aside>
<div class="notice" role="status"></div>
<footer><div class="controls">${tag('longitude','经度',-180,180,1)}${tag('light','光向',-145,145,1)}${tag('zoom','倍率',.7,2.5,.05)}${tag('percent','试算轨道半径 · 占希尔半径',25,65,1)}</div>
<div class="actions"><button type="button" class="reset" title="重置视角" aria-label="重置视角">${icon("M4 4v6h6M4 10a8.25 8.25 0 1 1 .8 6")}</button><button type="button" class="pin">${icon("M6 3h12v18l-6-4-6 4Z")}<span>记录</span></button></div>
</footer><div class="loading" role="status">正在重建岩面</div></main>`;

const surfaces = new WeakMap();
const defaults = () => ({view:'image', light:-73, longitude:13, zoom:1.3, percent:34});
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const wrap=x=>((Math.round(x)+180)%360+360)%360-180;
const valid=s=>s&&Object.hasOwn(views,s.view)&&[['longitude',-180,180],['light',-145,145],['zoom',.7,2.5],['percent',25,65]].every(([k,a,b])=>Number.isFinite(s[k])&&s[k]>=a&&s[k]<=b);

export function mountEosObserver(host, {route, onExit, onRecord, record, workerFactory}={}) {
  if(route!==target.route)throw new RangeError('Expected '+target.route);
  if(!host || host.nodeType!==1 || host.querySelector('[data-observer="t1e-i"]'))throw new TypeError('Need an unoccupied host');
  const state=defaults();
  if(valid(record))for(const k of Object.keys(state))state[k]=record[k];
  let surface=surfaces.get(host), worker, previousFrame;
  const prev=host.ownerDocument.activeElement;
  const node=host.ownerDocument.createElement('div');
  node.dataset.observer=target.id;
  const root=node.attachShadow({mode:'open'});root.innerHTML=markup;host.append(node);
  const $=q=>root.querySelector(q), nav=[...root.querySelectorAll('[data-view]')];
  const controls=[...root.querySelectorAll('[data-key]')], canvas=$('canvas'), orbitViz=$('.orbit-viz');
  let closed=false, frame=0, drag=null, saved=valid(record)?{...state}:null;
  const controller=new AbortController();
  const bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:controller.signal});
  const snapshot=()=>({...state});
  function refresh() {
    if(closed)return;
    const view=state.view, orbit=view==='orbit', map=view==='map';
    const [,title,body,boundary]=views[view];
    const values={longitude:state.longitude+'°',light:state.light+'°',zoom:state.zoom.toFixed(2)+'×',percent:state.percent+'%'};
    const info=model(state.percent);
    const zone={inner:'参考外缘以内',edge:'近参考外缘',outer:'超出参考外缘'}[info.zone];
    for(const input of controls) {
      const key=input.dataset.key;
      input.parentElement.hidden=orbit?key!=='percent':key==='percent'||(key==='light'&&(map||view==='relief'))||(key==='zoom'&&map);
      input.value=state[key];
      input.style.setProperty('--pct',100*(state[key]-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
      $('#'+key+'-out').textContent=values[key];
    }
    nav.forEach(b=>b.setAttribute('aria-pressed',String(view===b.dataset.view)));
    $('h1').textContent=title;
    $('.description').textContent=orbit?'观测约束：母星质量约 0.692 个地球，公转约 6.1 天。拖动滑杆，试探卫星轨道的外缘。':body;
    $('.fine').textContent=orbit?'推演 · '+boundary:boundary;
    $('.stats').hidden=!orbit;
    $('.stats').textContent=orbit?`${Math.round(info.distance).toLocaleString('en-US')} km · ${info.hours.toFixed(1)} h · ${zone}`:'';
    $('.scale').hidden=orbit||view==='image'||view==='flyby';
    const labels=view==='sun'?['背光 · 0','直射 · 1']:['低洼','隆起'];
    [...root.querySelectorAll('.ends span')].forEach((el,i)=>el.textContent=labels[i]);
    $('.notice').textContent=saved?'已记录 · '+views[saved.view][0]+(saved.view==='orbit'?' '+saved.percent+'%':' '+saved.longitude+'°'):'';
    $('.pin span').textContent=saved?'更新记录':'记录';
    canvas.style.cursor=orbit?'default':'grab';
    canvas.setAttribute('aria-label',orbit?'Eos 顺行轨道示意，使用半径滑杆试算。':'Eos 虚构卫星。拖动或方向键转动，滚轮调倍率。');
    canvas.hidden=orbit;
    orbitViz.toggleAttribute('hidden',!orbit);
    if(orbit){
      const radius=220*state.percent/100, x=radius*.8021,y=-radius*.5972;
      $('[data-trial-ring]').setAttribute('r',radius);
      const lead=$('[data-trial-lead]'),marker=$('[data-trial-marker]'),label=$('[data-trial-label]');
      lead.setAttribute('x2',x);lead.setAttribute('y2',y);
      marker.setAttribute('cx',x);marker.setAttribute('cy',y);
      label.setAttribute('x',x+12);label.setAttribute('y',y-10);
      label.textContent='Eos · '+state.percent+'% Rₕ';
      cancelAnimationFrame(frame);frame=0;previousFrame=null;
      node.dataset.rendered=JSON.stringify(state);
      $('.loading').hidden=true;
      return;
    }
    if(surface&&!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const snapshot=JSON.stringify(state), frameKey=snapshot+':'+rect.width+':'+rect.height;
      if(previousFrame===frameKey)return;
      paint(canvas,surface,state);
      if(canvas.dataset.engine==='fallback')$('.fine').textContent='简化目视 · 无 WebGL 2，不含斜俯视角与投影';
      previousFrame=frameKey;
      node.dataset.rendered=snapshot;
      $('.loading').hidden=true;
    });
  }
  const resize=new ResizeObserver(refresh);
  function close(notify=true) {
    if(closed)return;
    closed=true;
    resize.disconnect();controller.abort();cancelAnimationFrame(frame);
    worker?.terminate();
    surface?.renderer?.dispose();
    if(surface)delete surface.renderer;
    node.remove();prev?.focus?.({preventScroll:true});
    if(notify)onExit?.({route,record:saved?{...saved}:null});
  }
  function toggleHud(){
    $('main').classList.toggle('clear');
    (state.view==='orbit'?orbitViz:canvas).focus({preventScroll:true});
  }
  bind($('.clean'),'click',toggleHud);
  bind(canvas,'click',()=>{if($('main').classList.contains('clear'))toggleHud();});
  bind($('.exit'),'click',()=>close());
  bind($('.pin'),'click',()=>{
    saved=snapshot();refresh();onRecord?.({route,record:{...saved}});
  });
  bind($('.reset'),'click',()=>{Object.assign(state,defaults());refresh();});
  for(const button of nav)bind(button,'click',()=>{state.view=button.dataset.view;
    if(state.view==='flyby')Object.assign(state,{zoom:2.05,light:-78,longitude:1});
    if(state.view==='image')state.zoom=1.3;
    refresh();});
  for(const control of controls)bind(control,'input',()=>{state[control.dataset.key]=Number(control.value);refresh();});
  bind(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||state.view==='orbit')return;
    drag={x:e.clientX,lon:state.longitude,id:e.pointerId};
    canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  });
  bind(canvas,'pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    state.longitude=wrap(drag.lon-(e.clientX-drag.x)*.45);refresh();
  });
  bind(canvas,'lostpointercapture',()=>{drag=null;});
  bind(canvas,'wheel',e=>{
    if(state.view==='orbit'||state.view==='map'||e.ctrlKey)return;
    e.preventDefault();state.zoom=clamp(Math.round(state.zoom*20-2*Math.sign(e.deltaY))/20,.7,2.5);refresh();
  });
  bind(root,'keydown',e=>{
    if(e.key.toLowerCase()==='h'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopPropagation();toggleHud();return;}
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();return;}
    if((e.target!==canvas&&e.target!==orbitViz)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(state.view==='orbit')state.percent=clamp(state.percent+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1),25,65);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')state.longitude=wrap(state.longitude+(e.key==='ArrowLeft'?-6:6));
    else if(state.view!=='map')state.zoom=clamp(Math.round(state.zoom*20+(e.key==='ArrowUp'?2:-2))/20,.7,2.5);
    refresh();
  });
  const prepared=(terrain,sky)=>{
    if(closed)return;
    worker?.terminate();
    surface=terrain;
    if(sky)surface.sky=sky;
    surfaces.set(host,surface);
    refresh();
  };
  if(!surface){
    // Worker keeps controls and Exit usable even on cold software devices.
    // Embedders may restrict worker-src, so retain a local CPU fallback.
    const synchronous=()=>{if(!closed)prepared(makeRelief());};
    try{
      worker=workerFactory?workerFactory():new Worker(new URL('./prepare.mjs',import.meta.url),{type:'module'});
      worker.onmessage=e=>prepared(e.data.terrain,e.data.sky);
      worker.onerror=e=>{e.preventDefault();worker.terminate();synchronous();};
      const {width,height}=pixelSize(canvas.getBoundingClientRect());
      worker.postMessage({width:Math.max(1,width),height:Math.max(1,height)});
    } catch {synchronous();}
  }
  resize.observe(node);refresh();canvas.focus({preventScroll:true});
  return Object.freeze({snapshot, exit:()=>close(), destroy:()=>close(false)});
}
