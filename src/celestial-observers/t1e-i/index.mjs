import {makeRelief} from './relief.mjs';
import {model, paint} from './scene.mjs';

export const target = Object.freeze({
  id:'t1e-i', name:'Eos', route:'atlas-orbit:t1e-i', systemId:'trappist-1', bodyId:'trappist-1e',
  key:'moon:trappist-1:t1e-i', moonId:'t1e-i',
});
const views = {
  image:['目视','擦过晨昏线','调成斜射光，放大双坑。找一找坑缘之间的暗鞍。','岩面、母星云海与相对大小均为虚构示意。'],
  relief:['高程','双坑之间','低处偏蓝，隆起偏黄。转到东经 117°，比较背面更宽的孤坑。','以地形场着色，非测高数据。'],
  sun:['受光','追寻日照','改变光源方向，观察向光坡与背光坡的分界。色阶表示模型入射权重。','忽略互遮与热惯性，不是温度或红外实测。'],
  map:['全图','循迹南沟','拖动经线，让两道暗蓝沟槽穿过中央。切回目视，近看同一片地貌。','球面展开，两极拉伸；经度零点为设定。'],
  orbit:['轨道','能否长久相伴？','改变假想轨道半径，寻找顺行卫星的稳定外缘。','圆轨道试算。未模拟长期潮汐衰减。'],
};
const css=`
:host{display:block;width:100%;height:100%;color:#eef5f9;font:14px/1.5 "Noto Sans CJK SC","Microsoft YaHei",sans-serif;background:#050910;contain:layout style}
*{box-sizing:border-box}button,input{font:inherit;cursor:pointer}button{color:inherit;border:0;background:none;min-height:40px;padding:6px 13px;border-radius:4px;white-space:nowrap}button:hover{background:#80c8d91f}button:focus-visible,input:focus-visible,canvas:focus-visible{outline:2px solid #a7ffef;outline-offset:2px}button[aria-pressed=true]{background:#b7f0df;color:#09232a;font-weight:600}button:disabled{opacity:.5;cursor:default}
[hidden]{display:none!important}
main{position:relative;isolation:isolate;overflow:hidden;width:100%;height:100%;min-height:490px;container-type:size;--jade:#a3e8d9;--mist:#9ab1c5;--edge:#95b6c533;--inset:clamp(20px,4cqw,72px)}
canvas{z-index:-3;position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,footer,.readout{position:absolute;left:var(--inset);right:var(--inset);display:flex;align-items:center}
header{top:0;justify-content:space-between;height:9cqh;min-height:56px;border-bottom:1px solid var(--edge);font:12px monospace;letter-spacing:.14em}
.brand{display:flex;gap:12px;align-items:center;font-weight:bold}.brand svg{width:29px;height:29px}.id{color:var(--mist);letter-spacing:.08em}
.exit{display:flex;align-items:center;gap:8px;color:#d4e2ee;font:14px sans-serif;letter-spacing:0;padding-right:4px}.exit b{font-size:19px;font-weight:400}
aside{position:absolute;bottom:23cqh;left:var(--inset);width:min(31cqw,412px);pointer-events:none;text-shadow:0 1px 6px #030812,0 0 22px #030812}
aside:before{content:"";position:absolute;inset:-36px -20px -22px -45px;z-index:-1;background:radial-gradient(ellipse at 45% 50%,#050b15f0 5%,#050b1599 44%,transparent 80%)}
small,.mono,output{font:12px/1.55 ui-monospace,"SF Mono",monospace;letter-spacing:.055em;font-variant-numeric:tabular-nums}
small{color:var(--jade)}h1{font-size:clamp(29px,3.25cqw,60px);font-weight:400;line-height:1.2;letter-spacing:.025em;margin:.23em 0 .38em}
p{margin:5px 0;max-width:26em;color:#d7e3ed;line-height:1.78}.fine{font-size:12px;color:#aac1d4}

.scale{width:min(20cqw,223px);margin-top:18px}.bar{height:6px;border-radius:2px;background:linear-gradient(90deg,#0b193b,#144d80,#2a9fb2,#90dec4,#f6d585,#fc7951)}
.ends{display:flex;justify-content:space-between;font-size:11px;margin:5px 0;color:#bbccdc}
.stats{border-top:1px solid var(--edge);padding-top:7px;margin-top:10px;display:flex;justify-content:space-between;color:var(--jade);font:14px/1.75 monospace}
footer{bottom:0;height:18cqh;min-height:112px;display:grid;grid-template-columns:auto 1fr auto;gap:12px 4cqw;border-top:1px solid var(--edge);padding:12px 0 20px}
footer:before{content:"";position:absolute;z-index:-1;inset:-30px -8cqw 0;background:linear-gradient(transparent,#030911ef 24%,#050d18)}
nav,.controls,.actions{display:flex;align-items:center;gap:4px}
nav{background:#121f2d;border:1px solid #91ccdc33;padding:4px;border-radius:7px;flex-wrap:nowrap}
.controls{gap:2cqw}.controls label{flex:1;min-width:0;line-height:1.45;color:#93aabe;font-size:12px;display:block}.controls output{float:right;color:#dff6f2;white-space:nowrap}
input{width:100%;height:19px;display:block;accent-color:var(--jade);margin:5px 0;background:transparent}
.actions{gap:8px}.pin{border:1px solid #7ecfbd88;color:var(--jade)}
.reset{font-size:22px;line-height:22px;padding:5px 10px}
.tag{position:absolute;right:var(--inset);top:12cqh;letter-spacing:.1em;font-size:11px;color:#b6cfdb;text-shadow:0 1px 5px #000;pointer-events:none}
.notice{position:absolute;bottom:19cqh;right:var(--inset);font:12px monospace;color:var(--jade);text-shadow:0 1px 8px #000}
@container (max-width: 1030px){footer{gap:8px 2cqw}nav button{padding:5px 8px}aside{width:33cqw}h1{font-size:27px}.controls{gap:1.5cqw}.controls label{font-size:11px;white-space:nowrap}output{font-size:11px}.actions{gap:3px}.pin{padding:5px 8px}}
@container (max-width: 840px){footer{grid-template-columns:1fr auto;height:22cqh;min-height:124px;align-content:center;padding:10px 0}.controls{grid-row:2;grid-column:1/-1;gap:6cqw}nav{width:max-content}aside{bottom:25cqh}.notice{bottom:23cqh}}
@container (max-width: 699px){.brand{gap:7px}header{font-size:11px;letter-spacing:.03em;height:7cqh}.brand svg{width:24px}.id,.tag{display:none}aside{width:auto;right:var(--inset);bottom:23cqh}.notice{top:9cqh;bottom:auto;font-size:11px}h1{font-size:24px;margin:4px 0}p{font-size:13px;line-height:1.5;margin:4px 0;max-width:100%}.fine{font-size:11px}.scale{position:absolute;right:0;top:14px;width:27cqw;margin:0}.stats{margin-top:4px;font-size:12px}.controls{gap:5cqw}footer{grid-template-columns:auto 1fr;gap:11px 6px;padding:10px 0;height:21cqh}nav{gap:0;padding:2px}nav button{padding:5px 1.55cqw;min-height:37px;font-size:13px}.pin{font-size:12px;padding:5px;min-height:37px}.reset{padding:1px 5px}.actions{justify-content:flex-end}small{font-size:11px}}
@container (max-height: 660px){aside{bottom:147px}p{font-size:12px;line-height:1.45}.fine{font-size:11px}h1{font-size:22px}.tag{display:none}.notice{bottom:auto;top:64px}footer{height:124px}.scale{margin-top:5px}.stats{margin-top:4px;padding-top:4px}}
@container (max-width: 699px) and (max-height: 644px){aside{bottom:128px;background:#060c16ae;padding:5px;border-radius:6px}aside small{font-size:10px}.notice{font-size:10px}.fine{font-size:10px}.scale{display:none}}
@container (max-width: 359px){.reset{display:none}nav button{font-size:12px;padding:4px 5px}.pin{font-size:11px}.brand{letter-spacing:0}}
`;

const tag = (name, label, min, max, step) =>
  `<label>${label}<output id="${name}-out"></output><input aria-label="${label}" data-key="${name}" type="range" min="${min}" max="${max}" step="${step}"></label>`;

const markup = `<style>${css}</style><main lang="zh-CN">
<canvas tabindex="0" aria-label="Eos 虚构卫星。左右方向键或拖动改变朝向，上下方向键改变放大倍率。"></canvas>
<header><div class="brand"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="11" fill="none" stroke="#b4ecdd" stroke-width="1.6"/><ellipse cx="18" cy="18" rx="18" ry="5" fill="none" transform="rotate(-28 18 18)" stroke="#b4ecdd" stroke-width="1.2"/><circle cx="30" cy="7" r="2" fill="#f5bc8f"/></svg> ATLAS DRIFT <span class="id"> / T1E-I</span></div>
<button class="exit" type="button" aria-label="离开观测">离开观测 <b>×</b></button></header>
<div class="tag mono">TRAPPIST-1e · 设定卫星</div>
<aside><small>EOS &nbsp;/&nbsp; 虚构卫星 · 地貌模拟</small><h1></h1><p class="description"></p><p class="fine"></p>
<div class="scale"><div class="bar"></div><div class="ends"><span></span><span></span></div></div>
<div class="stats"></div></aside>
<div class="notice" role="status"></div>
<footer><nav aria-label="观测模式">${Object.entries(views).map(([k,v])=>`<button type="button" data-view="${k}">${v[0]}</button>`).join('')}</nav>
<div class="controls">${tag('longitude','经度',-180,180,1)}${tag('light','光向',-145,145,1)}${tag('zoom','倍率',.7,2.5,.05)}${tag('percent','试算轨道半径 · 占希尔半径',25,65,1)}</div>
<div class="actions"><button type="button" class="reset" title="重置视角" aria-label="重置视角">↺</button><button type="button" class="pin">记录</button></div>
</footer></main>`;

const surfaces = new WeakMap();
const defaults = () => ({view:'image', light:-47, longitude:-1, zoom:1, percent:34});
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const wrap=x=>((Math.round(x)+180)%360+360)%360-180;
const valid=s=>s&&Object.hasOwn(views,s.view)&&[['longitude',-180,180],['light',-145,145],['zoom',.7,2.5],['percent',25,65]].every(([k,a,b])=>Number.isFinite(s[k])&&s[k]>=a&&s[k]<=b);

export function mountEosObserver(host, {route, onExit, onRecord, record}={}) {
  if(route!==target.route)throw new RangeError('Expected '+target.route);
  if(!host || host.nodeType!==1 || host.querySelector('[data-observer="t1e-i"]'))throw new TypeError('Need an unoccupied host');
  const state=defaults();
  if(valid(record))for(const k of Object.keys(state))state[k]=record[k];
  const surface=surfaces.get(host) ?? makeRelief();
  surfaces.set(host,surface);
  const prev=host.ownerDocument.activeElement;
  const node=host.ownerDocument.createElement('div');
  node.dataset.observer=target.id;
  const root=node.attachShadow({mode:'open'});root.innerHTML=markup;host.append(node);
  const $=q=>root.querySelector(q), nav=[...root.querySelectorAll('[data-view]')];
  const controls=[...root.querySelectorAll('[data-key]')], canvas=$('canvas');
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
      input.value=state[key];$('#'+key+'-out').textContent=values[key];
    }
    nav.forEach(b=>b.setAttribute('aria-pressed',String(view===b.dataset.view)));
    $('h1').textContent=title;
    $('.description').textContent=orbit?'观测约束：母星质量约 0.692 个地球，公转约 6.1 天。拖动滑杆，试探卫星轨道的外缘。':body;
    $('.fine').textContent=orbit?'推演 · '+boundary:boundary;
    $('.stats').hidden=!orbit;
    $('.stats').textContent=orbit?`${Math.round(info.distance).toLocaleString('en-US')} km · ${info.hours.toFixed(1)} h · ${zone}`:'';
    $('.scale').hidden=orbit||view==='image';
    const labels=view==='sun'?['背光 · 0','直射 · 1']:['低洼','隆起'];
    [...root.querySelectorAll('.ends span')].forEach((el,i)=>el.textContent=labels[i]);
    $('.notice').textContent=saved?'已记录 · '+views[saved.view][0]+(saved.view==='orbit'?' '+saved.percent+'%':' '+saved.longitude+'°'):'';
    $('.pin').textContent=saved?'更新记录':'记录';
    canvas.style.cursor=orbit?'default':'grab';
    canvas.setAttribute('aria-label',orbit?'Eos 顺行轨道示意，使用半径滑杆试算。':'Eos 虚构卫星。拖动或方向键转动，滚轮调倍率。');
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint(canvas,surface,state);node.dataset.rendered=JSON.stringify(state);});
  }
  const resize=new ResizeObserver(refresh);
  function close(notify=true) {
    if(closed)return;
    closed=true;
    resize.disconnect();controller.abort();cancelAnimationFrame(frame);
    node.remove();prev?.focus?.({preventScroll:true});
    if(notify)onExit?.({route,record:saved?{...saved}:null});
  }
  bind($('.exit'),'click',()=>close());
  bind($('.pin'),'click',()=>{
    saved=snapshot();refresh();onRecord?.({route,record:{...saved}});
  });
  bind($('.reset'),'click',()=>{Object.assign(state,defaults());refresh();});
  for(const button of nav)bind(button,'click',()=>{state.view=button.dataset.view;refresh();});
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
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();return;}
    if(e.target!==canvas||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(state.view==='orbit')state.percent=clamp(state.percent+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1),25,65);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')state.longitude=wrap(state.longitude+(e.key==='ArrowLeft'?-6:6));
    else if(state.view!=='map')state.zoom=clamp(Math.round(state.zoom*20+(e.key==='ArrowUp'?2:-2))/20,.7,2.5);
    refresh();
  });
  resize.observe(node);refresh();canvas.focus({preventScroll:true});
  return Object.freeze({snapshot, exit:()=>close(), destroy:()=>close(false)});
}
