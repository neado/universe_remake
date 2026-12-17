import { views, observerId, shadowRatio, clamp, wrap, radians } from './model.mjs';
import { camera } from './optics.mjs';
import { styles } from './style.mjs';
export { observerId, routes, identity } from './model.mjs';

const twin=['可见光','高程','直射'];
const modes=['可见光 · 模拟','低 ← 相对高程 → 高','橙色 · 可见恒星'];
const markup=`
<style>${styles}</style>
<section aria-label="Keel I 近轨观测">
<header>
  <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6">
    <circle cx="24" cy="24" r="15"/><path d="M26 9a16 16 0 0 0 0 30A22 22 0 0 1 26 9" fill="currentColor"/>
    <ellipse cx="24" cy="24" rx="23" ry="6.7" transform="rotate(-33 24 24)"/><circle cx="42" cy="10" r="2.5" fill="currentColor"/>
  </svg>
  <div><h1>Keel I</h1><small>Carina c · 虚构卫星</small></div>
  <div class="category">船底座　/　近轨光学站<small class="tag">ORBITAL OPTICS</small></div>
  <button type="button" class="end" data-command="help">科学说明</button>
  <button type="button" data-command="exit">退出观测</button>
</header>
<main>
  <canvas tabindex="0" aria-label="Keel I 模拟观测。拖动或用方向键旋转，滚轮或加减键缩放，数字键一到八选择机位。"></canvas>
  <div class="sight">
    <div><div class="axis"><div class="tag" id="tag"></div><div class="mono" id="coords"></div></div>
      <div class="legend" id="legend"></div></div>
    <div><div class="caption" aria-live="polite"><b id="title"></b><span id="note"></span></div>
      <div class="mono short">拖动旋转　/　滚轮缩放</div></div>
  </div>
</main>
<div class="controls">
  <div class="short"><div class="tag">LIGHT LAB</div><h2>地形与投影</h2></div>
  <div class="modes" role="group" aria-label="观测模式">${twin.map((name,i)=>'<button type="button" data-mode="'+i+'">'+name+'</button>').join('')}</div>
  <div class="graph">
    <svg viewBox="0 0 216 98" aria-hidden="true" stroke="currentColor" fill="none">
      <path d="M0 83H216M60 83V12" stroke="#455b6a" stroke-dasharray="3,4"/>
      <path id="ray" d="M0 20L200 83" stroke-width="1.35"/>
      <circle id="sun" cx="20" cy="31" r="4" fill="currentColor"/>
      <path id="rod" d="M60 83V56" stroke="#e5f0f5" stroke-width="3"/>
      <path id="foot" stroke="#81e6de" stroke-width="4"/>
      <circle id="tip" cx="60" cy="56" r="2" fill="#ffe1b1"/>
    </svg>
    <div class="line"><span>平面影长 / 杆高</span><output id="ratio"></output></div>
    <span class="note">盘心切平面的几何推演，不是坑底实测。</span>
  </div>
  <label><span class="title"><b>盘心恒星仰角</b><output id="elevation"></output></span>
    <input aria-label="盘心恒星仰角" id="alt" type="range" min="-45" max="90" step="1"></label>
  <label><span class="title"><b>光源方位角</b><output id="azimuth"></output></span>
    <input aria-label="光源方位角" id="az" type="range" min="0" max="359" step="1"></label>
  <div class="actions">
    <button type="button" data-command="out" aria-label="缩小">−</button>
    <button type="button" data-command="in" aria-label="放大">＋</button>
    <button type="button" data-command="reset">复位</button>
  </div>
  <span class="note short">右方为 0°，逆时针为正。<br>切换机位可对比不同地形的明暗。</span>
</div>
<nav aria-label="预设机位">${views.map((v,i)=>'<button type="button" data-index="'+i+'"><span>0'+(i+1)+' / '+v.tag+'</span>'+v.name+'</button>').join('')}</nav>
<dialog aria-labelledby="science"><h2 id="science">怎样读这幅图？</h2>
  <p><b>观测类比　</b>NASA 月球勘测轨道器记录过同一月坑在高、低太阳角度下的不同形貌。低角度光使起伏更突出，高角度光使反照率差异更明显。</p>
  <p><b>模型推演　</b>平行光下，水平地面上的竖杆影长与杆高之比为 1 / tan(仰角)。仰角不大于 0° 时，参考平面没有直射光。月面图另用程序地形和有限步长的光线采样估算遮挡。</p>
  <p><b>虚构设定　</b>Keel I、母星 Carina c 和地形均为游戏创作。高度与照明不按实测比例，机位不构成连续轨道；背景母星只作方位参照。</p>
  <button type="button" data-command="dismiss">回到观测</button>
</dialog>
</section>`;

export function mountObserver(host,{onExit}={}) {
  if(!host?.ownerDocument) throw TypeError('Keel I requires a dedicated DOM container');
  const doc=host.ownerDocument;
  const root=doc.createElement('div');
  host.append(root);
  const ui=root.attachShadow({mode:'open'});
  ui.innerHTML=markup;
  const $=s=>ui.querySelector(s);
  const canvas=$('canvas'), dialog=$('dialog'), before=doc.activeElement;
  let cam, index=0, view={...views[0]}, closed=false, drag=null, pending=0;
  const signal=new AbortController();
  const listen=(node,type,fn,opts={})=>node.addEventListener(type,fn,{...opts,signal:signal.signal});
  const noGL=msg=>{
    const error=doc.createElement('p');
    error.role='alert';error.textContent=msg;error.style.padding='30px';
    $('main').replaceChildren(error);
  };
  try { cam=camera(canvas); }
  catch(e){ noGL(e.message); }
  function paint(){
    pending=0;
    if(closed)return;
    cam?.render(view);
    $('#tag').textContent='0'+(index+1)+' / '+view.tag;
    $('#coords').textContent= Math.abs(view.lon).toFixed(1)+'°'+(view.lon<0?'W':'E')+
      '   '+Math.abs(view.lat).toFixed(1)+'°'+(view.lat<0?'S':'N')+'   ×'+view.zoom.toFixed(2);
    $('#legend').textContent=modes[view.mode];
    if(view.mode===1)$('#legend').append(doc.createElement('i'));
    $('#title').textContent=view.name;
    $('#note').textContent=views[index].mode===view.mode ? view.note :
      ['模拟反照率与坡面明暗。','冷色低，暖色高。此处并非温度图。','橙色为直射照明，深蓝色为阴影。'][view.mode];
    for(const el of ui.querySelectorAll('[data-index]'))el.setAttribute('aria-pressed',Number(el.dataset.index)===index);
    for(const el of ui.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',Number(el.dataset.mode)===view.mode);
    $('#alt').value=view.alt;$('#az').value=view.az;
    $('#elevation').value=view.alt+'°';
    $('#azimuth').value=view.az+'°';
    const length=shadowRatio(view.alt);
    $('#ratio').value=length===null ? '无直射光':length.toFixed(2)+' ×';
    const dx=52*Math.cos(view.alt*radians),dy=52*Math.sin(view.alt*radians);
    const height=Math.min(27,150/(length||1)),tip=83-height;
    const end=60+height*(length??0);
    $('#rod').setAttribute('d','M60 83V'+tip);
    $('#tip').setAttribute('cy',tip);
    $('#sun').setAttribute('cx',60-dx);$('#sun').setAttribute('cy',tip-dy);
    $('#ray').setAttribute('d',length===null?'':('M'+(60-dx)+' '+(tip-dy)+' L'+end+' 83'));
    $('#foot').setAttribute('d','M60 83H'+end);
    $('section').dataset.view=view.id;
    $('section').dataset.ready=cam?'true':'error';
  }
  function update(){
    if(!closed&&!pending) pending=requestAnimationFrame(paint);
  }
  function select(i){ index=i;view={...views[i]};update(); }
  function rotate(x,y){view.lon=wrap(view.lon+x);view.lat=clamp(view.lat+y,-85,85);update();}
  function zoom(s){view.zoom=clamp(view.zoom*s,.54,5.2);update();}
  const resize=new ResizeObserver(update);
  resize.observe(root);
  function destroy(){
    if(closed)return;
    closed=true;
    signal.abort();resize.disconnect();cancelAnimationFrame(pending);
    if(dialog.open)dialog.close();
    cam?.dispose();cam=null;
    root.remove();
    if(before?.isConnected)before.focus({preventScroll:true});
  }
  function leave(){
    if(closed)return;
    destroy();onExit?.(observerId);
  }
  listen(ui,'click',event=>{
    const el=event.target.closest('button');
    if(!el)return;
    if(el.hasAttribute('data-index'))select(Number(el.dataset.index));
    if(el.hasAttribute('data-mode')){view.mode=Number(el.dataset.mode);update();}
    switch(el.dataset.command){
      case 'in':zoom(1.24);break;
      case 'out':zoom(1/1.24);break;
      case 'reset':select(index);break;
      case 'exit':leave();break;
      case 'help':dialog.showModal();break;
      case 'dismiss':dialog.close();break;
    }
  });
  for(const id of ['alt','az'])listen($('#'+id),'input',e=>{view[id]=Number(e.target.value);update();});
  listen(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.001,-.3,.3)));},{passive:false});
  listen(canvas,'pointerdown',e=>{
    if(drag||!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  listen(canvas,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const speed=120/Math.max(1,Math.min(canvas.clientWidth,canvas.clientHeight)*view.zoom);
    rotate((drag.x-e.clientX)*speed,(e.clientY-drag.y)*speed);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,ev,e=>{
    if(drag?.id===e.pointerId)drag=null;
  });
  listen(ui,'keydown',e=>{
    e.stopPropagation();
    if(dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();leave();return;}
    if(/^[1-8]$/.test(e.key)){select(Number(e.key)-1);return;}
    if(e.target!==canvas)return;
    switch(e.key) {
      case 'ArrowLeft':rotate(-5,0);break;
      case 'ArrowRight':rotate(5,0);break;
      case 'ArrowUp':rotate(0,5);break;
      case 'ArrowDown':rotate(0,-5);break;
      case '+':case '=':zoom(1.2);break;
      case '-':zoom(1/1.2);break;
      case 'Home':select(index);break;
      default:return;
    }
    e.preventDefault();
  });
  listen(ui,'keyup',e=>e.stopPropagation());
  paint();
  (cam?canvas:$('[data-command=exit]')).focus({preventScroll:true});
  return { destroy, snapshot:()=>({...view,index,closed}) };
}
