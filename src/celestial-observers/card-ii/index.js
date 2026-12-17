import { target, stops, pick, measure, transmission, depthAt, halfWidth } from './model.js';
import { makeRenderer } from './render.js';
import { styles } from './style.js';
export { target, stops, measure } from './model.js';

const pad = a=>String(a).padStart(2,'0');
const template = `
<style>${styles}</style>
<dialog aria-labelledby="title" lang="zh-CN">
  <header>
    <div class="brand">
      <svg aria-hidden="true" viewBox="0 0 42 42" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="21" cy="21" r="12"/><path d="M13 12a10 10 0 0 0 14 19M6 33l31-24M4 29l30-23"/>
        <circle cx="35.5" cy="29" r="2" fill="currentColor"/>
      </svg>
      <div><h1 id="title">Argos II · 环影测光</h1><span class="mono">CARINA D &nbsp; / &nbsp; CARD-II</span></div>
    </div>
    <button type="button" class="exit" aria-label="退出观测">退出观测<span aria-hidden="true">×</span></button>
  </header>
  <main>
    <figure>
      <canvas tabindex="0" aria-label="点击月面取样，或用方向键移动探针"></canvas>
      <div class="mark" aria-hidden="true"><i></i></div>
      <div class="caption"><small id="label"></small><h2></h2></div>
      <div class="overlay"><span id="mode"></span><small id="phase"></small></div>
      <p class="fault" hidden role="alert"></p>
    </figure>
    <aside aria-label="测光读数与设置">
      <div class="head">取样探针<small>PHOTOMETER</small></div>
      <div class="switch" role="group" aria-label="显示模式">
        <button type="button" data-mode="0">地貌</button><button type="button" data-mode="1">透光率</button>
      </div>
      <div class="read">
        <div class="measure" aria-live="polite"><strong><span id="trans"></span><span>%</span></strong><em>环带透光率</em></div>
        <svg class="plot" role="img" aria-label="沿投影法向从负一到正一卫星半径的透光率曲线，金点是当前探针" preserveAspectRatio="none" viewBox="0 0 300 76">
          <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#6ce1d6" stop-opacity=".26"/><stop offset="1" stop-color="#6ce1d6" stop-opacity=".02"/></linearGradient></defs>
          <path d="M0 4H300 M0 38H300 M0 72H300" stroke="#364152" stroke-dasharray="3 3"/>
          <path id="area" fill="url(#fill)"/><path id="curve" fill="none" stroke="#80d9da" stroke-width="1.4" vector-effect="non-scaling-stroke"/>
          <line id="tick" y1="0" y2="76" stroke="#ffcb84" stroke-width="1"/>
          <circle id="reading" r="4" fill="#ffcb84" stroke="#201810" stroke-width="1"/>
        </svg>
      </div>
      <div class="values">
        <p>法向光深<b id="tau"></b></p><p>相对直射通量<b id="flux"></b></p>
      </div>
      <div>
        <label class="row" for="shift">环影偏移<output id="off"></output></label>
        <input id="shift" aria-label="环影偏移" type="range" min="-160" max="160" step="1">
      </div>
      <div>
        <label class="row" for="opening">光线开角<output id="deg"></output></label>
        <input id="opening" aria-label="光线开角" type="range" min="5" max="80">
      </div>
      <p class="note"><span class="badge">推演</span><span id="note"></span></p>
    </aside>
  </main>
  <footer>
    <p><span>虚构卫星 · 局部环影模型</span>点击月面取样，切换视点对照</p>
    <nav aria-label="观测视点">${stops.map((s,i)=>`<button type="button" data-stop="${i}" aria-label="${s.title}" title="${s.title}">${pad(i+1)}</button>`).join('')}</nav>
    <button class="reset" type="button">重置视点</button>
  </footer>
</dialog>`;

function plot(root,s,m) {
  const set=(selector,attrib,value)=>root.querySelector(selector).setAttribute(attrib,value);
  let d='';
  for(let i=0;i<=600;i++){
    const x=i/300-1;
    const y=72-68*transmission(depthAt((x-s.shift)/halfWidth),s.opening);
    d+=(i?'L':'M')+(i/2)+' '+y.toFixed(2);
  }
  set('#area','d',d+'L300 72H0Z');set('#curve','d',d);
  const x=150*(1+m.offset);
  set('#reading','cx',x);set('#reading','cy',72-68*m.T);
  set('#tick','x1',x);set('#tick','x2',x);
}

// The coordinator pauses the native scene and owns restoration of flight
// controls. This component never mutates the game, camera or document styles.
export function mountObserver(host, {id,route,onExit=()=>{}}={}) {
  if(id!==target.id || route!==target.route) throw RangeError('Expected atlas-orbit:card-ii');
  if(!host?.isConnected || typeof onExit!=='function') throw TypeError('Connected host and exit handler required');
  // Atlas owns the top-layer dialog, keyboard isolation and return to orbit.
  // Keep its header reachable; standalone previews still own a single modal.
  const embedded=!!host.closest('dialog[open][data-atlas-observation-panel="card-ii"]');
  const prior=document.activeElement;
  const wrapper=document.createElement('div');
  const root=wrapper.attachShadow({mode:'open'});
  root.innerHTML=template;
  const $=selector=>root.querySelector(selector);
  const txt=(key,value)=>{$(key).textContent=value;};
  const modal=$('dialog'), canvas=$('canvas'), stage=$('figure');
  const events=new AbortController();
  const listen=(node,name,fn)=>node.addEventListener(name,fn,{signal:events.signal});
  let drawn, index=0, scene, disposed=false, raf=0;
  const resize=new ResizeObserver(()=>schedule());
  function schedule(){
    if(disposed||raf)return;
    wrapper.dataset.ready='false';
    raf=requestAnimationFrame(()=>{
      raf=0;
      if(!drawn || disposed)return;
      const w=stage.clientWidth,h=stage.clientHeight;
      const scale=Math.min(window.devicePixelRatio||1,2,1800/Math.max(w,h));
      const width=Math.round(w*scale),height=Math.round(h*scale);
      if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
      drawn.render(scene);
      read();
      wrapper.dataset.ready='true';
    });
  }
  function read(){
    const m=measure(scene);
    txt('#trans',(m.T*100).toFixed(1));txt('#tau',m.tau.toFixed(3));txt('#flux',m.flux.toFixed(3));
    const w=stage.clientWidth,h=stage.clientHeight,r=scene.radius*Math.min(w,h);
    const marker=$('.mark');
    marker.style.left=(w*scene.centre[0]+scene.point[0]*r)+'px';
    marker.style.top=(h*(1-scene.centre[1])-scene.point[1]*r)+'px';
    plot(root,scene,m);
  }
  function repaint(){
    txt('h2',scene.title);txt('#label',pad(index+1)+' / '+scene.label);
    txt('#note',scene.note);txt('#phase','相位角 '+scene.phase+'°');
    txt('#mode',scene.mode?'透光率伪彩 · 紫 0% → 金 100%':'地貌示意 · 非实测影像');
    txt('#off',(scene.shift>0?'+':'')+scene.shift.toFixed(2)+' R');
    txt('#deg',scene.opening+'°');
    $('#shift').value=Math.round(scene.shift*100);$('#opening').value=scene.opening;
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.mode)===scene.mode));
    root.querySelectorAll('[data-stop]').forEach((b,i)=>b.setAttribute('aria-current',i===index));
    read();schedule();
  }
  function choose(i){
    if(disposed || !Number.isInteger(i) || !stops[i])return;
    index=i; scene={...stops[index],point:[...stops[index].point]};repaint();
  }
  function close(reason='programmatic'){
    if(disposed) return;
    disposed=true;events.abort();resize.disconnect();cancelAnimationFrame(raf);
    drawn?.destroy();if(modal.open)modal.close();
    wrapper.remove();if(prior?.isConnected)prior.focus({preventScroll:true});
    onExit({id,route,reason});
  }
  function startGL(){
    try {drawn=makeRenderer(canvas);$('.fault').hidden=true;schedule();}
    catch (e){drawn=null;$('.fault').hidden=false;txt('.fault','图形初始化失败，请使用支持 WebGL 2 的设备。');console.error(e);}
  }
  wrapper.dataset.observer=id;
  host.append(wrapper);
  if(embedded){
    wrapper.dataset.embedded='true';
    modal.show();
    $('.exit').focus({preventScroll:true});
  } else modal.showModal();
  listen(modal,'cancel',e=>{e.preventDefault();close('escape');});
  listen(modal,'close',()=>close('native'));
  listen(modal,'click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');if(!b)return;
    if(b.matches('.exit'))return close('button');
    if(b.matches('.reset'))choose(index);
    if(b.hasAttribute('data-stop'))choose(Number(b.dataset.stop));
    if(b.hasAttribute('data-mode')){scene.mode=Number(b.dataset.mode);repaint();}
  });
  listen(modal,'input',e=>{
    e.stopPropagation();
    if(e.target.id==='opening')scene.opening=Number(e.target.value);
    if(e.target.id==='shift')scene.shift=Number(e.target.value)/100;
    repaint();
  });
  listen(modal,'keydown',e=>{
    e.stopPropagation();
    if(embedded && e.key==='Escape' && !e.isComposing){
      e.preventDefault();
      if(!e.repeat)close('escape');
      return;
    }
    if(e.target===canvas && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      const [x,y]=scene.point;
      const r=canvas.getBoundingClientRect(), scale=scene.radius*Math.min(r.width,r.height);
      const step=e.shiftKey ? .08 : .02;
      const nx=x+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));
      const ny=y+step*((e.key==='ArrowUp')-(e.key==='ArrowDown'));
      const px=scene.centre[0]*r.width+nx*scale,py=(1-scene.centre[1])*r.height-ny*scale;
      if(nx*nx+ny*ny<.999 && px>0 && px<r.width && py>0 && py<r.height){scene.point=[nx,ny];read();}
    }
  });
  for(const event of ['keyup','pointerdown','pointerup','pointermove','wheel'])listen(modal,event,e=>e.stopPropagation());
  listen(canvas,'click',e=>{
    const r=canvas.getBoundingClientRect(),point=pick(scene,r.width,r.height,e.clientX-r.left,e.clientY-r.top);
    if(point){scene.point=point;read();}
  });
  listen(canvas,'webglcontextlost',e=>{
    e.preventDefault();drawn=null;wrapper.dataset.ready='false';$('.fault').hidden=false;txt('.fault','图形上下文已暂停，等待恢复。');
  });
  listen(canvas,'webglcontextrestored',startGL);
  choose(0);startGL();resize.observe(stage);
  return {select:choose,inspect:()=>({index,...scene,point:[...scene.point],...measure(scene)}),dispose:()=>close()};
}
