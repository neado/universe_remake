import { drawCanis, releaseCanis, views } from './render.js';
import { styles } from './styles.js';

export const targetId = 'sir3-i';
export const routes = Object.freeze(['atlas-orbit:sir3-i']);
const degrees=angle=>Math.round(angle*180/Math.PI);
const constrain=(x,low,high)=>Math.max(low,Math.min(high,x));

/** Host owns flight, pause and return context; the observer only owns its subtree. */
export function mountCanisObserver(host, { route = routes[0], onExit = () => {} } = {}) {
  if (!routes.includes(route)) throw new RangeError(`Unknown Canis I route: ${route}`);
  if (!host?.ownerDocument) throw new TypeError('An observation host element is required');
  if (typeof onExit !== 'function') throw new TypeError('onExit must be callable');
  const previous = host.ownerDocument.activeElement;
  const shell = host.ownerDocument.createElement('section');
  shell.setAttribute('aria-label', 'Canis I 近轨观测');
  const root = shell.attachShadow({mode:'open'});
  root.innerHTML = `<style>${styles}</style>
    <div class="frame" data-route="${route}" data-state="ready">
      <canvas tabindex="0" role="img" aria-label="天狼星 III 的虚构冰月 Canis I"></canvas>
      <div class="fade"></div>
      <header>
        <div class="identity"><i></i>CANIS I<span>天狼星 III · 内侧冰月</span></div>
        <div class="right">
          <button class="clear" hidden type="button" title="按 H 切换，轻触画面恢复">净图 <kbd>H</kbd></button>
          <button class="exit" type="button">退出观测 <kbd>Esc</kbd></button>
        </div>
      </header>
      <main>
        <p class="index">SIRIUS III　 /　 CANIS I</p>
        <h1>断环之上</h1>
        <p>虚构冰月 · 以土星冰卫星形貌类比推演</p>
        <button class="start" type="button">进入近轨观测 <span>↗</span></button>
      </main>
      <div class="observe" hidden>
        <section class="readout">
          <p class="index">近轨观测　/　 <span class="count"></span></p>
          <h2></h2><p class="detail"></p>
        </section>
        <section class="lens" aria-label="观测控制">
          <div class="pose"></div>
          <div class="controls">
            <button type="button" class="map" aria-pressed="false" title="切换相对高差着色">等高线</button>
            <button type="button" data-zoom="-1" aria-label="缩小">−</button>
            <button type="button" class="reset" title="恢复预设视角" aria-label="复位">1.00 倍</button>
            <button type="button" data-zoom="1" aria-label="放大">+</button>
          </div>
        </section>
        <footer>
          <nav aria-label="观测机位">
            <button type="button" data-step="-1" aria-label="上一机位">←</button>
            ${views.map((v,i)=>`<button type="button" data-view="${i}" aria-label="${v.title}" aria-pressed="false"><small>${String(i+1).padStart(2,'0')}</small>${v.short}</button>`).join('')}
            <button type="button" data-step="1" aria-label="下一机位">→</button>
          </nav>
          <div class="footnotes"><span>虚构天体 · 冰卫星形貌类比推演</span><span>拖动冰月　/　点倍率复位</span></div>
        </footer>
        <aside class="legend" hidden>低 <i></i> 高　·　模型相对高差</aside>
      </div>
      <p role="alert" hidden></p><div class="sr" aria-live="polite"></div>
    </div>`;
  host.append(shell);
  const el=s=>root.querySelector(s);
  const frame=el('.frame'), canvas=el('canvas'), start=el('.start');
  const buttons=Array.from(root.querySelectorAll('[data-view]'));
  const win=host.ownerDocument.defaultView;
  const abort=new win.AbortController();
  const listen=(node,event,fn,opts={})=>node.addEventListener(event,fn,{...opts,signal:abort.signal});
  let closed=false, active=false, current=0, raf=0, drag=null, lost=false;
  let yaw=0, pitch=0, zoom=1, relief=false, lastFrame='';
  const clean=()=>frame.dataset.clean==='true';
  const alert=el('[role="alert"]');
  function toggleClean(force=!clean()){
    frame.dataset.clean=String(force);
    canvas.focus({preventScroll:true});
    el('.sr').textContent=force?'按 H 或点按画面恢复控件':'已恢复观测控件';
  }
  function render(){
    if(closed||lost)return;
    const v=views[current],preview=!!drag?.moved;
    const key=[current,canvas.clientWidth,canvas.clientHeight,yaw,pitch,zoom,relief,preview].join(':');
    if(lastFrame===key)return;
    try {
      drawCanis(canvas,v,{yaw,pitch,zoom,relief,preview});
      frame.dataset.rendered=v.id;
      frame.dataset.lod=preview?'drag':'full';
      frame.dataset.renderKey=key;
      lastFrame=key;
      alert.hidden=true;
      start.disabled=false;
    } catch(err) {
      alert.hidden=false;
      alert.textContent='无法绘制冰月，请启用 WebGL 2 或退出观测。';
      start.disabled=true;
      if(clean())toggleClean(false);
      console.error(err);
    }
  }
  function queue(){
    win.cancelAnimationFrame(raf);
    raf=win.requestAnimationFrame(render);
  }
  const resized=new win.ResizeObserver(queue);
  resized.observe(frame);
  function refresh() {
    const v=views[current];
    const lon=(degrees(v.pose[1]+yaw)%360+360)%360;
    const lat=degrees(v.pose[0]+pitch);
    el('.pose').textContent=`视轴　${String(lon).padStart(3,'0')}° E　${Math.abs(lat)}° ${lat<0?'S':'N'}`;
    el('.reset').textContent=zoom.toFixed(2)+' 倍';
    el('.map').setAttribute('aria-pressed',String(relief));
    el('.legend').hidden=!relief;
    el('.detail').textContent=v.map&&!relief?'斜入射光下的盆底与高地。点击等高线，对照同一地形的高差。':v.description;
    canvas.setAttribute('aria-label',v.title+'，'+(relief?'相对高度假色示意。':'虚构冰月视图。')+'拖动旋转，按 H 切换净图。');
    queue();
  }
  function reset(){
    drag=null; pitch=0; yaw=0; zoom=1;
    relief=!!views[current].map;
    refresh();
  }
  function show(index) {
    if(!active||closed)return;
    current=(index+views.length)%views.length;
    const view=views[current];
    frame.dataset.view=view.id;
    el('h2').textContent=view.title;
    el('.count').textContent=`${String(current+1).padStart(2,'0')}　/　0${views.length}`;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
    el('.sr').textContent=view.title;
    reset();
  }
  function destroy(){
    if(closed)return;
    closed=true;
    const restoreFocus=host.ownerDocument.activeElement===shell;
    abort.abort();
    resized.disconnect();
    win.cancelAnimationFrame(raf);
    releaseCanis(canvas);
    shell.remove();
    if(restoreFocus&&previous?.isConnected)previous.focus({preventScroll:true});
  }
  function exit(){
    if(closed)return;
    destroy();
    onExit({route,targetId});
  }
  function magnify(sign){
    zoom=constrain(zoom+sign*.2,.8,2.2);
    refresh();
  }
  listen(start,'click',()=>{
    active=true; frame.dataset.state='observing';
    el('main').hidden=true; el('.observe').hidden=false; el('.clear').hidden=false;
    show(0);canvas.focus({preventScroll:true});
  });
  listen(el('.exit'),'click',exit);
  listen(el('.clear'),'click',()=>toggleClean());
  listen(el('.reset'),'click',reset);
  listen(el('.map'),'click',()=>{relief=!relief;refresh();});
  buttons.forEach((button,i)=>listen(button,'click',()=>show(i)));
  root.querySelectorAll('[data-step]').forEach(b=>listen(b,'click',()=>show(current+Number(b.dataset.step))));
  root.querySelectorAll('[data-zoom]').forEach(b=>listen(b,'click',()=>magnify(Number(b.dataset.zoom))));
  listen(canvas,'webglcontextlost',e=>{
    e.preventDefault();lost=true;lastFrame='';releaseCanis(canvas);
    if(clean())toggleClean(false);
    alert.hidden=false;alert.textContent='观测画面中断，等待恢复。';
  });
  listen(canvas,'webglcontextrestored',()=>{lost=false;queue();});
  listen(canvas,'pointerdown',e=>{
    if(!active||!e.isPrimary||e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId,moved:false};
  });
  listen(canvas,'pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    const v=views[current], scale=Math.max(125,v.moon[2]*Math.min(canvas.clientWidth,canvas.clientHeight)*zoom);
    yaw=drag.yaw-dx/scale;
    pitch=constrain(drag.pitch+dy/scale,-1.49-v.pose[0],1.49-v.pose[0]);
    refresh();
  });
  const endDrag=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(e.type==='pointerup'&&!drag.moved&&clean())toggleClean(false);
    drag=null;queue();
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,endDrag);
  listen(canvas,'wheel',e=>{
    if(!active||!e.deltaY||e.ctrlKey)return;
    e.preventDefault();
    magnify(-Math.sign(e.deltaY));
  },{passive:false});
  listen(shell,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();exit();return;}
    if(!active)return;
    const key=e.key.toLowerCase();
    const actions={
      arrowleft:()=>show(current-1),arrowright:()=>show(current+1),
      '+':()=>magnify(1),'=':()=>magnify(1),'-':()=>magnify(-1),
      '0':reset,h:()=>toggleClean(),
    };
    if(Object.hasOwn(actions,key)){e.preventDefault();e.stopPropagation();actions[key]();}
  });
  start.focus({preventScroll:true});
  queue();
  return {destroy};
}
