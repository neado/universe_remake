import { ID, SYSTEM, NAME, ROUTE, STATIONS, clamp, phaseGain, sourceTrace } from './model.mjs';
import { renderer } from './render.mjs';
import { css } from './style.mjs';
export { ID, SYSTEM, ROUTE, matches } from './model.mjs';

const controls=[
  ['yaw','方位',-180,180,'°'],['elevation','仰角',-82,88,'°'],
  ['phase','相位角',10,175,'°'],['span','视野',.35,3.6,' R']
];
const pad=n=>String(n).padStart(2,'0');
const layout=`<style>${css}</style>
<canvas tabindex="0" aria-label="冰幕观测。拖动转向，滚轮变焦，数字键切换机位，H 隐藏界面，Esc 退出。"></canvas>
<div class="hud">
<header>
<div>
<small><svg viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1 23Q15 15 29 23M8 18Q7 12 2 9M13 17Q12 6 7 2M17 17Q19 8 26 4M21 18L28 12"/><circle cx="16" cy="3" r="1"/></svg>KEPLER–22　/　虚构卫星</small>
<h1>${NAME}</h1>
</div>
<div class="actions">
<button data-animate aria-pressed="false">播放</button>
<button data-adjust aria-expanded="false">观测仪</button>
<button data-science aria-expanded="false">依据</button>
<button data-exit>退出</button>
</div>
</header>
<footer>
<div class="copy" aria-live="polite">
<div class="code"></div>
<h2></h2>
<p></p>
</div>
<div>
<div class="viewread"><span class="hint">拖动转向　滚轮变焦　H 净景</span><b></b></div>
<nav aria-label="观测机位">${STATIONS.map(({name,i})=>`<button data-index="${i}" aria-label="${pad(i+1)} ${name}" title="${name}">${pad(i+1)}</button>`).join('')}</nav>
</div>
</footer>
<aside hidden data-meter>
<h3>冰幕投影</h3>
${controls.map(([k,n,min,max])=>`<label>${n}<input type="range" aria-label="${n}" data-field="${k}" min="${min}" max="${max}" step="${k==='span' ? .01 : 1}"><output></output></label>`).join('')}
<figure>
<div class="graph"><span>源线水平投影</span><b>相对密度</b></div>
<svg viewBox="0 0 238 68" preserveAspectRatio="none" role="img" aria-label="喷口源线沿画面横轴投影的相对密度曲线"><path fill="#67d7ee25" stroke="#8ce6fc" stroke-width="1.5"/></svg>
</figure>
<p>转动方位，看哪些褶皱叠成尖峰。曲线只投影源线，不计遮挡；横轴按当前源区宽度缩放。</p>
<p><b>散射因子　<span data-gain></span></b><br>以相位角 90° 为基准。亮度做过压缩，曲线不受光照影响。R 为模拟月半径。</p>
<div class="group">
<button data-light>改为侧光</button>
<button data-plume>关闭羽流</button>
<button data-reset>复位</button>
</div>
</aside>
<aside hidden data-about>
<h3>这不是 Kepler 的照片</h3>
<p><b>观测</b>　开普勒望远镜用凌星法发现了 Kepler-22 b。卡西尼在太阳系拍到了土卫二的冰粒羽流，逆光让细粒更显眼。</p>
<p><b>推演</b>　NASA/JPL 的冰幕研究提示，弯曲的喷发面从某些角度看会像一列独立喷柱。真实喷流也可能来自分散的喷口。</p>
<p><b>虚构</b>　赫利俄斯及这颗冰月都属于游戏设定。喷流、裂隙、环影和配色是程序生成；色差不表示成分，比例和时间不是实测值。</p>
<p>试一试：在 03 号机位打开观测仪，改变方位，再用侧光复看同一条冰幕。</p>
</aside>
</div>
<div class="loading" role="status">正在生成冰面和裂隙…</div>`;

// The host owns approach/flight state and any outer dialog. Do not install a
// document-level listener: another observer can be opened immediately on exit.
export function mountKepGasMoon(container,{onExit,workerFactory}={}) {
  const doc=container.ownerDocument, win=doc.defaultView;
  const host=doc.createElement('div');
  host.dataset.observer=ID;
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=layout;
  container.append(host);
  const $=sel=>root.querySelector(sel);
  const canvas=$('canvas'), hud=$('.hud'), message=$('.loading');
  const events=new win.AbortController();
  const listen=(el,event,fn,opts={})=>el.addEventListener(event,fn,{signal:events.signal,...opts});
  const fields=[...root.querySelectorAll('input')];
  const nav=[...root.querySelectorAll('nav button')];
  let view={...STATIONS[0]}, ready=false, closed=false, playing=false;
  let worker, engine, request=0, settle=0, drag, panel, last=0, tick=0;
  function draw(time) {
    request=0;
    if(!ready || closed)return;
    if(playing && last)tick+=Math.min(.2,(time-last)*.001);
    last=time;
    engine.draw(view,tick,playing || Boolean(settle));
    if(playing) schedule();
  }
  function schedule(low=false) {
    if(closed)return;
    if(low) {
      win.clearTimeout(settle);
      settle=win.setTimeout(()=>{settle=0;schedule();},170);
    }
    if(!request && ready)request=win.requestAnimationFrame(draw);
  }
  function meter(){
    for(const [i,[key,,,,units]] of controls.entries()){
      fields[i].value=String(view[key]);
      fields[i].nextElementSibling.textContent=view[key].toFixed(key==='span' ? 2 : 0)+units;
    }
    $('[data-gain]').textContent=phaseGain(view.phase).toFixed(2)+' 倍';
    $('[data-light]').textContent=view.phase>120?'改为侧光':'改为逆光';
    $('[data-plume]').textContent=view.plume?'关闭羽流':'开启羽流';
    const values=sourceTrace(view), peak=Math.max(...values);
    $('figure path').setAttribute('d','M0 68 '+values.map((v,i)=>'L'+i*2+' '+(67-v*63/peak).toFixed(2)).join(' ')+' L238 68 Z');
  }
  function update(low=false) {
    $('.code').textContent='机位 '+pad(view.i+1)+'  /  '+pad(nav.length);
    $('h2').textContent=view.name;
    $('.copy p').textContent=!view.plume?'羽流已关闭。观察源线与周围的冰脊，恢复羽流后再比对。':view.note;
    nav.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===view.i)));
    $('.viewread b').textContent='相位角 '+view.phase+'°　'+(view.plume?'模拟羽流':'仅地形');
    if(panel==='meter') meter();
    schedule(low);
  }
  function select(i) {
    if(!STATIONS[i])return;
    view={...STATIONS[i]};tick=0;
    update();
  }
  function show(which) {
    panel=panel===which?null:which;
    for(const [name,button] of [['meter','adjust'],['about','science']]){
      $('[data-'+name+']').hidden=panel!==name;
      $('[data-'+button+']').setAttribute('aria-expanded',String(panel===name));
    }
    if(panel==='meter')meter();
  }
  function animate() {
    playing=!playing;
    last=0;
    $('[data-animate]').textContent=playing?'暂停':'播放';
    $('[data-animate]').setAttribute('aria-pressed',String(playing));
    schedule();
  }
  function toggleHud() {
    hud.hidden=!hud.hidden;
    canvas.focus({preventScroll:true});
  }
  function releaseWorker() {
    const old=worker;
    worker=null;
    if(!old)return;
    old.onmessage=null;
    old.onerror=null;
    old.onmessageerror=null;
    old.terminate();
  }
  function destroy() {
    if(closed)return;
    closed=true;
    events.abort(); win.clearTimeout(settle);win.cancelAnimationFrame(request);
    observer.disconnect();
    try { releaseWorker(); } finally {
      try { engine?.dispose(); } finally { host.remove(); }
    }
  }
  function exit() {
    if(closed)return;
    try { destroy(); } finally { onExit?.({id:ID,system:SYSTEM,route:ROUTE,lastStation:view.i+1}); }
  }
  function failed(error){
    if(closed)return;
    ready=false;
    releaseWorker();
    message.hidden=false;
    message.textContent='无法显示冰幕。请检查 WebGL 2 和模块 Worker 支持，退出后重试。';
    host.dataset.state='failed';
    console.error(ID,error);
  }
  const observer=new win.ResizeObserver(()=>schedule());
  observer.observe(canvas);
  listen($('[data-exit]'),'click',exit);
  listen($('[data-animate]'),'click',animate);
  listen($('[data-adjust]'),'click',()=>show('meter'));
  listen($('[data-science]'),'click',()=>show('about'));
  listen($('[data-light]'),'click',()=>{view.phase=view.phase>120?90:159;update();});
  listen($('[data-plume]'),'click',()=>{view.plume=!view.plume;update();});
  listen($('[data-reset]'),'click',()=>select(view.i));
  nav.forEach((b,i)=>listen(b,'click',()=>select(i)));
  fields.forEach(f=>listen(f,'input',()=>{view[f.dataset.field]=Number(f.value);update(true);}));
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,elevation:view.elevation,moved:false};
  });
  listen(canvas,'pointermove',e=>{
    if(!drag || e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(dx,dy)<5)return;
    drag.moved=true;
    view.yaw=clamp(Math.round(drag.yaw+dx*.23),-180,180);
    view.elevation=clamp(Math.round(drag.elevation+dy*.19),-82,88);
    update(true);
  });
  listen(canvas,'pointerup',e=>{
    if(!drag || e.pointerId!==drag.id)return;
    if(!drag.moved)toggleHud();
    drag=null;
  });
  listen(canvas,'lostpointercapture',()=>{drag=null;});
  listen(canvas,'wheel',e=>{
    e.preventDefault();e.stopPropagation();
    view.span=clamp(view.span*Math.exp(Math.sign(e.deltaY)*.115),.35,3.6);update(true);
  },{passive:false});
  listen(root,'keydown',e=>{
    e.stopPropagation();
    if(e.metaKey || e.ctrlKey || e.altKey)return;
    if(e.key==='Escape'){e.preventDefault();exit();return;}
    if(e.key.toLowerCase()==='h'){toggleHud();return;}
    if(/^[1-8]$/.test(e.key))select(Number(e.key)-1);
  });
  listen(root,'keyup',e=>e.stopPropagation());
  listen(canvas,'webglcontextlost',()=>failed('context lost'));
  canvas.focus({preventScroll:true});
  update();
  try {
    engine=renderer(canvas);
    worker=workerFactory ? workerFactory() : new win.Worker(new URL('./ice.mjs',import.meta.url),{type:'module'});
    worker.onerror=failed;
    worker.onmessageerror=failed;
    worker.onmessage=({data})=>{
      releaseWorker();
      if(closed)return;
      try {
        engine.setMap(data);
        engine.draw(view,tick);
        message.hidden=true;
        host.dataset.state='ready';
        ready=true;
        if(playing)schedule();
      } catch(error){failed(error);}
    };
    worker.postMessage(null);
  }catch(error){failed(error);}
  return {destroy};
}
