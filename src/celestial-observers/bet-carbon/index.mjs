import { ID, SYSTEM, ROUTE, ANGLE, stations, lenses, project } from './model.mjs';
import { createOptics } from './optics.mjs';
import { styles } from './style.mjs';

const bindings=new WeakMap();
const studies=new WeakMap();

export function isCarbonApproach(scene){
  if (scene?.currentSystemId!==SYSTEM || scene.lockedWonderId!==ID || scene.warpState!=='idle') return false;
  const ap=scene.flightController?.autopilot;
  return ap?.targetId===ID && !!(ap.active||ap.arrived) && !!scene.wonderMeshes?.some(
    ({spec})=>spec?.id===ID && spec.planetType==='obsidian' && spec.planetVariant===1
  );
}

function insert(parent,tag,text,cls){
  const el=parent.ownerDocument.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  parent.append(el);
  return el;
}
function button(parent,label,action,title=label) {
  const b=insert(parent,'button',label);
  b.type='button';
  b.title=title;
  b.setAttribute('aria-label',title);
  b.addEventListener('click',action);
  return b;
}

function show(doc,owner){
  const win=doc.defaultView;
  owner.reset?.();
  const dialog=insert(doc.body,'dialog');
  dialog.dataset.betCarbon='view';
  if(owner.nativeRoute)dialog.dataset.nativeStudy=owner.nativeRoute;
  dialog.setAttribute('aria-label','黑曜碳晶行星 · 虚构天体观测');
  dialog.style.cssText='position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;overflow:hidden;border:0;margin:0;padding:0;background:#050913;color-scheme:dark;pointer-events:auto;';
  const root=insert(dialog,'div').attachShadow({mode:'open'});
  insert(root,'style',styles);
  const canvas=insert(root,'canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','行星视图。拖动或方向键转动，滚轮缩放，单击恢复界面，Esc 返回驾驶。');
  const hud=insert(root,'div',null,'hud');
  const top=insert(hud,'header');
  const mark=insert(top,'div',null,'brand');
  mark.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 36" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 11 16 3l14 8v14l-14 8L2 25Z M2 11l14 8 14-8 M16 19v14 M9 7l14 8v14 M9 29V15l14-8"/></svg>';
  const words=insert(mark,'div');
  insert(words,'h1','黑曜碳晶行星');
  insert(words,'small',owner.nativeRoute?'原生观测仪  /  模拟参宿四':'参宿四  /  虚构天体');
  const nav=insert(top,'nav');
  const info=button(nav,'依据',toggleInfo,'观测依据与操作说明 (I)');
  info.setAttribute('aria-expanded','false');
  button(nav,'净景',()=>clean(true),'隐藏界面 (H)，单击画面恢复');
  button(nav,'退出',()=>close(true),'退出观测 (Esc)');
  const bottom=insert(hud,'footer'),readout=insert(bottom,'div',null,'readout');
  readout.setAttribute('aria-live','polite');
  const title=insert(readout,'div',null,'title');
  const seq=insert(title,'span',null,'seq'),name=insert(title,'h2'),note=insert(readout,'p');
  const controls=insert(bottom,'div',null,'controls');
  const measure=insert(controls,'div',null,'measure');
  const geometry=insert(measure,'span',null,'scale');
  const zoomBar=insert(measure,'div',null,'zoom');
  const minus=button(zoomBar,'−',()=>magnify(1/1.22),'缩小');
  const zoomOut=insert(zoomBar,'span',null,'scale');
  const plus=button(zoomBar,'+',()=>magnify(1.22),'放大');
  button(zoomBar,'复位',()=>select(index),'复位当前机位 (R)');
  const deck=insert(controls,'div',null,'deck');
  const views=insert(deck,'div',null,'bar views'),filters=insert(deck,'div',null,'bar lens');
  const choices=stations.map((s,i)=>button(views,s.label,()=>select(i),s.name+' ('+(i+1)+')'));
  const channels=lenses.map(([label,detail],i)=>button(filters,label,()=>{lens=i;update();},label+' · '+detail));
  const article=insert(root,'section',null,'article');
  article.hidden=true;
  article.tabIndex=-1;
  article.setAttribute('aria-label','观测依据与操作说明');
  article.innerHTML=`<h2>蓝色也代表高温吗？</h2>
    <p>保持机位不变，交替选择「反光」和「热脉」。蓝色来自虚拟探灯在晶面的定向反射，只有金色裂隙被设为自发光。高程色带只表示相对起伏。</p>
    <p><strong>观测</strong><a target="_blank" rel="noopener noreferrer" href="https://science.nasa.gov/missions/hubble/hubble-sees-red-supergiant-star-betelgeuse-slowly-recovering-after-blowing-its-top/">哈勃与地面观测</a>支持红超巨星参宿四曾抛射物质；尘埃遮光是其变暗的解释之一。</p>
    <p><strong>推演</strong><a target="_blank" rel="noopener noreferrer" href="https://arxiv.org/abs/1909.07255">富碳岩质行星模型</a>探讨了石墨外壳。深处能否形成金刚石取决于成分和温压条件。</p>
    <p><strong>虚构</strong>这颗行星、高压金刚石地幔、裂谷和色彩均为游戏设定。按目录坐标，从行星中心看恒星的角直径为 ${ANGLE.toFixed(1)}°，不是实测值。画面采用立体投影。</p>
    <p>拖动或方向键转动地表，滚轮缩放。1 至 6 换机位，R 复位，H 净景，单击画面恢复。Esc 关闭说明或退出观测。飞近与观测分别控制。</p>`;
  button(article,'收起说明',toggleInfo);
  const error=insert(root,'div',null,'error');
  error.hidden=true;
  error.setAttribute('role','alert');

  let index=0,lens=0,zoom=1,spin=[...stations[0].spin],pointer=null;
  let closed=false,frame=0,timer=0,renderer;
  const listeners=new win.AbortController();
  const signal=listeners.signal;

  function fail(e){
    dialog.dataset.state='failed';
    error.textContent='无法显示观测画面，请退出并检查 WebGL 2。'+e.message;
    error.hidden=false;
  }
  function redraw(fast=false){
    if(closed||!renderer||!error.hidden)return;
    const w=dialog.clientWidth,h=dialog.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(1,(fast?576:1920)/Math.max(w,h));
    const params=project(index,Math.round(w*scale),Math.round(h*scale),spin,lens,zoom);
    try{
      renderer.draw(params);
      dialog.dataset.state=fast?'preview':'ready';
      if(owner.nativeRoute){
        dialog.dataset.renderedStation=String(index);
        dialog.dataset.renderedLens=String(lens);
        dialog.dataset.draws=String(Number(dialog.dataset.draws||0)+1);
      }
      dialog.dataset.pose=spin.map(x=>x.toFixed(4)).join(',');
      dialog.dataset.zoom=zoom.toFixed(3);
    } catch(e){fail(e);}
  }
  function update(preview=false){
    const v=stations[index];
    seq.textContent='0'+(index+1)+' / 06';
    name.textContent=v.name;
    note.textContent=lens?lenses[lens][1]:v.note;
    geometry.textContent='相位角 '+(180-v.angle)+'°   /   视距 '+v.range.toFixed(2)+' Rₚ';
    zoomOut.textContent=zoom.toFixed(2)+'×';
    minus.disabled=zoom<=.65;
    plus.disabled=zoom>=2.35;
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
    channels.forEach((b,i)=>b.setAttribute('aria-pressed',String(lens===i)));
    dialog.dataset.station=String(index);
    dialog.dataset.lens=String(lens);
    win.clearTimeout(timer);
    win.cancelAnimationFrame(frame);
    frame=win.requestAnimationFrame(()=>redraw(preview));
    if(preview)timer=win.setTimeout(()=>redraw(),170);
  }
  function select(i){
    index=i;
    spin=[...stations[i].spin];
    zoom=1;
    update();
  }
  function magnify(factor,fast=false){
    zoom=Math.max(.65,Math.min(2.35,zoom*factor));
    update(fast);
  }
  function toggleInfo(){
    article.hidden=!article.hidden;
    info.setAttribute('aria-expanded',String(!article.hidden));
    bottom.hidden=!article.hidden;
    (article.hidden?info:article).focus();
  }
  function clean(on){
    if(!article.hidden)toggleInfo();
    hud.hidden=on;
    canvas.focus();
  }
  function release(){
    if(!pointer)return;
    const {id}=pointer;
    pointer=null;
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    if(!closed)update();
  }
  function close(restore){
    if(closed)return;
    closed=true;
    listeners.abort();
    release();
    win.cancelAnimationFrame(frame);
    win.clearTimeout(timer);
    try{
      renderer?.close();
    }finally{
      if(dialog.open)dialog.close();
      dialog.remove();
      owner.stop=null;
      try{
        owner.reset?.();
        if(restore&&owner.launch?.isConnected&&!owner.launch.disabled
          &&!owner.launch.closest('[hidden],[inert]'))owner.launch.focus({preventScroll:true});
      }finally{
        owner.onClosed?.();
      }
    }
  }
  owner.stop=close;
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(!article.hidden)toggleInfo();else close(true);});
  dialog.addEventListener('close',()=>close(true),{once:true});
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    const key=e.key.toLowerCase();
    if(key==='escape'){
      e.preventDefault();
      if(!article.hidden)toggleInfo();else close(true);
    } else if(key==='i')toggleInfo();
    else if(key==='h')clean(!hud.hidden);
    else if(!article.hidden)return;
    else if(/^[1-6]$/.test(key))select(Number(key)-1);
    else if(key==='r')select(index);
    else if(key==='+'||key==='=')magnify(1.22);
    else if(key==='-')magnify(1/1.22);
    else if(['arrowleft','arrowright','arrowup','arrowdown'].includes(key)){
      e.preventDefault();
      spin[0]+=.09*((key==='arrowright')-(key==='arrowleft'));
      spin[1]+=.09*((key==='arrowup')-(key==='arrowdown'));
      update(e.repeat);
    }
  });
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','click','wheel']){
    dialog.addEventListener(type,e=>e.stopPropagation());
  }
  canvas.addEventListener('pointerdown',e=>{
    if(pointer||e.button!==0)return;
    canvas.focus();
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,p:[...spin],moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    if(Math.hypot(dx,dy)<3&&!pointer.moved)return;
    pointer.moved=true;
    const speed=1.26/(stations[index].radius*zoom*Math.min(dialog.clientWidth,dialog.clientHeight));
    spin=[pointer.p[0]+dx*speed,pointer.p[1]-dy*speed];
    update(true);
  });
  canvas.addEventListener('pointerup',e=>{
    if(pointer?.id!==e.pointerId)return;
    if(!pointer.moved&&hud.hidden)clean(false);
    release();
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(pointer?.id===e.pointerId)release();
  });
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey)return;
    e.preventDefault();
    magnify(Math.exp(-Math.sign(e.deltaY)*.12),true);
  },{passive:false});
  canvas.addEventListener('webglcontextlost',()=>{if(!closed)fail(new Error('图形上下文已断开。'));});
  win.addEventListener('blur',release,{signal});
  win.addEventListener('resize',()=>update(true),{signal});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)release();},{signal});
  dialog.showModal();
  canvas.focus();
  try{renderer=createOptics(canvas);update();}catch(e){fail(e);}
  return dialog;
}

// Explore coordinator: call on every live/absent frame, not only upon arrival.
export function syncBetCarbon(doc,scene,resetFlightInput){
  const prev=bindings.get(doc);
  if(prev&&(!isCarbonApproach(scene)||scene!==prev.scene)){
    bindings.delete(doc);
    prev.launch.remove();
    prev.stop?.(false);
  }
  if(!isCarbonApproach(scene))return;
  if(bindings.has(doc)){
    prev.reset=resetFlightInput;
    prev.launch.hidden=doc.body.classList.contains('hud-hidden');
    return;
  }
  const owner={scene,reset:resetFlightInput,stop:null};
  const launch=owner.launch=button(doc.body,'碳晶观测',()=>{
    if(!owner.stop&&bindings.get(doc)===owner&&isCarbonApproach(scene))show(doc,owner);
  });
  launch.dataset.betCarbon='open';
  launch.setAttribute('aria-haspopup','dialog');
  launch.hidden=doc.body.classList.contains('hud-hidden');
  launch.style.cssText='position:fixed;z-index:18;left:max(16px,env(safe-area-inset-left));bottom:calc(24% + env(safe-area-inset-bottom));min-height:44px;padding:8px 18px;border-radius:6px;border:1px solid #f9c587a1;background:#09131fed;color:#ffe0bc;font:15px system-ui;pointer-events:auto;cursor:pointer;';
  launch.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  bindings.set(doc,owner);
}


// The earlier component fixture uses a simulated approach. The native study is
// deliberately gated separately by the actual Explore body flight route.
export function isNativeStudyRoute(scene){
  const dive=scene?.wonderDive;
  return Boolean(dive?.active&&dive.bodyId===ID&&dive.systemId===SYSTEM&&dive.mode==='body:'+ID
    &&scene.currentSystemId===SYSTEM&&scene.lockedWonderId===ID&&scene.warpState==='idle'
    &&!scene.telescopeTarget&&scene.wonderMeshes?.some(({spec,mesh})=>
      spec?.id===ID&&spec.planetType==='obsidian'&&spec.planetVariant===1&&mesh?.isObject3D));
}

/** Open the original model as an instrument from the exact in-game route.
 * Its canvas is intentionally a model/readout and not the flight renderer. */
export function openNativeStudy({doc,scene,trigger,onExit,resetInput}={}){
  if(!doc?.body||!doc.defaultView||!isNativeStudyRoute(scene)
    ||studies.has(doc)||bindings.get(doc)?.stop||doc.querySelector('dialog[open]'))return null;

  const win=doc.defaultView,dive=scene.wonderDive;
  const previousPause=dive.paused;
  let watch=0,closed=false;
  const owner={
    launch:trigger,stop:null,reset:resetInput,nativeRoute:ROUTE,
    onClosed(){
      if(closed)return;
      closed=true;
      win.cancelAnimationFrame(watch);
      if(scene.wonderDive===dive&&dive.active&&dive.bodyId===ID)dive.paused=previousPause;
      studies.delete(doc);
      onExit?.();
    },
  };
  studies.set(doc,owner);
  dive.paused=true;
  let dialog;
  try{
    dialog=show(doc,owner);
  }catch(error){
    if(owner.stop)owner.stop(true);
    else owner.onClosed();
    throw error;
  }
  const close=()=>owner.stop?.(true);
  function check(){
    if(closed)return;
    if(scene.wonderDive!==dive||!isNativeStudyRoute(scene))close();
    else watch=win.requestAnimationFrame(check);
  }
  watch=win.requestAnimationFrame(check);
  return {
    close,
    getReadout(){
      const {station,lens,renderedStation,renderedLens,draws,state,pose,zoom}=dialog.dataset;
      return {route:ROUTE,channel:'instrument-renderer',station,lens,renderedStation,
        renderedLens,draws:Number(draws||0),state,pose,zoom};
    },
  };
}
