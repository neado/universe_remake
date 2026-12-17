import { camera, clamp, FRAMES, ID, matches, probe } from './model.js';
import { panel } from './panel.js';
import { createRenderer } from './renderer.js';

const sessions = new WeakMap();
const nativeStudies = new WeakMap();
const filters = [[1,1],[1,0],[0,1]];
const labels = ['红蓝双星','仅蓝星','仅红星'];

function launch(doc,dive,reset,{legacyTrigger=true,onLeave}={}) {
  const win=doc.defaultView;
  const host=doc.createElement('div');
  host.dataset.observer=ID;
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=panel;
  const $ = sel=>root.querySelector(sel);
  const dialog=$('dialog'), open=$('.open'); let canvas=$('canvas');
  open.hidden=!legacyTrigger;
  const hud=$('.hud'), mark=$('.point'), error=$('.error'), sources=$('aside');
  const frameButtons=[...root.querySelectorAll('[data-view]')];
  const lightButtons=[...root.querySelectorAll('[data-light]')];
  let gl,resize,paused,raf=0,last=0,gesture,alive=false;
  let view=0,light=0,pose,cam,playing=false,sample=null;

  function render(t) {
    raf=0;
    if(!alive||!gl) return;
    if(playing) {
      if(!last||t-last>=40) {
        pose.time+=last ? Math.min(.15,(t-last)*.001) : 0;
        last=t;
      } else {
        raf=win.requestAnimationFrame(render);
        return;
      }
    }
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const scale=Math.min(win.devicePixelRatio||1,Math.sqrt((playing?640000:2304000)/(w*h)),4096/Math.max(w,h));
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
      sample=null;
    }
    cam=camera(view,width/height,pose);
    gl.draw(cam,pose.time,filters[light],view);
    updateReadout();
    if(playing) raf=win.requestAnimationFrame(render);
  }
  function draw() {
    if(!raf&&alive&&gl) raf=win.requestAnimationFrame(render);
  }
  function updateReadout() {
    const beta=cam.beta.toFixed(1);
    $('output').textContent='环面仰角 '+beta+'°   /   '+pose.zoom.toFixed(2)+'×   /   '+labels[light];
    let text=FRAMES[view][1];
    if(light) text=(light===1?'只保留蓝星的冷光':'只保留红星的暖光')+'。切回双星，比较同一机位的环影。';
    mark.hidden=!sample;
    if(sample) {
      mark.style.left=sample[0]+'px';
      mark.style.top=sample[1]+'px';
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const p=probe(cam,(sample[0]-.5*w)/h,.5-sample[1]/h);
      if(p) {
        const format=({cosine,crossing})=>cosine===0 ? '背光' :
          cosine.toFixed(2)+' · '+(Number.isFinite(crossing)?crossing.toFixed(2)+'R':'不相交');
        text=['纬度 '+p.latitude.toFixed(1)+'°',light!==2&&'蓝 '+format(p.blue),
          light!==1&&'红 '+format(p.red)].filter(Boolean).join('　');
      } else text='点按球面以读取假想云顶的入射余弦与交环半径。';
    }
    if($('.read').textContent!==text) $('.read').textContent=text;
  }
  function setInfo(on) {
    sources.hidden=!on;
    $('#info').setAttribute('aria-expanded',String(on));
  }
  function quiet(on) {
    hud.hidden=on;
    setInfo(false);
    canvas.focus({preventScroll:true});
  }
  function setPlay(on) {
    last=0;
    playing=on;
    $('#play').textContent=on?'暂停':'流动';
    $('#play').setAttribute('aria-pressed',String(on));
    draw();
  }
  function illuminate(i) {
    light=i;
    setPlay(false); // Hold the exact phase while comparing both sources.
    lightButtons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    draw();
  }
  function choose(i) {
    view=i;
    pose={zoom:1,tilt:0,yaw:0,time:0};
    sample=null;
    frameButtons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    illuminate(0);
  }
  function zoom(ratio) {
    pose.zoom=clamp(pose.zoom*ratio,.48,2.65);
    sample=null;
    draw();
  }
  function leave(restore) {
    if(!alive) return;
    alive=false;
    win.cancelAnimationFrame(raf);
    raf=0;
    try {
      resize?.disconnect();
      gl?.dispose();
    } finally {
      resize=gl=null;
      gesture=null;
      if(dialog.open) dialog.close();
      dive.paused=paused;
      try {
        reset();
        if(restore&&legacyTrigger) open.focus({preventScroll:true});
      } finally {
        onLeave?.();
      }
    }
  }
  function enter() {
    if(alive||!dive.active) return;
    reset();
    alive=true;
    paused=dive.paused;
    dive.paused=true;
    error.hidden=true;
    dialog.showModal();
    quiet(false);
    // Use a fresh canvas so repeated opens don't depend on restoration of a
    // disposed WebGL context. Its event handlers are delegated to the dialog.
    const next=canvas.cloneNode(false);
    canvas.replaceWith(next);
    canvas=next;
    canvas.focus({preventScroll:true});
    choose(0);
    try {
      gl=createRenderer(canvas);
      resize=new win.ResizeObserver(draw);
      resize.observe(canvas);
      draw();
    } catch(err) {
      error.textContent=err.message;
      error.hidden=false;
    }
  }

  open.onclick=enter;
  $('#exit').onclick=()=>leave(true);
  $('#hide').onclick=()=>quiet(true);
  $('#reset').onclick=()=>choose(view);
  $('#play').onclick=()=>setPlay(!playing);
  $('#info').onclick=()=>setInfo(sources.hidden);
  $('#in').onclick=()=>zoom(1.2);
  $('#out').onclick=()=>zoom(1/1.2);
  frameButtons.forEach((b,n)=>b.onclick=()=>choose(n));
  lightButtons.forEach((b,n)=>b.onclick=()=>illuminate(n));
  dialog.addEventListener('cancel',e=>{e.preventDefault();leave(true);});
  dialog.addEventListener('close',()=>{if(!dialog.open) leave(true);});
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.metaKey||e.altKey||e.ctrlKey) return;
    const key=e.key.toLowerCase();
    if(key==='escape') {
      if(!sources.hidden) {setInfo(false);$('#info').focus();}
      else leave(true);
    } else if(key==='h') quiet(!hud.hidden);
    else if(key==='tab'&&hud.hidden) quiet(false);
    else if(key==='l') illuminate((light+1)%filters.length);
    else if(key==='r') choose(view);
    else if(/^[1-8]$/.test(key)) choose(Number(key)-1);
    else if(key==='+'||key==='=') zoom(1.2);
    else if(key==='-') zoom(1/1.2);
    else if(e.target===canvas&&key===' ') setPlay(!playing);
    else if(e.target===canvas&&key.startsWith('arrow')) {
      sample=null;
      pose.yaw+=(Number(key==='arrowright')-Number(key==='arrowleft'))*.1;
      const beta=FRAMES[view][5];
      pose.tilt=clamp(pose.tilt+(Number(key==='arrowup')-Number(key==='arrowdown'))*4,-83-beta,83-beta);
      draw();
    } else return;
    e.preventDefault();
  });
  dialog.addEventListener('wheel',e=>{
    e.stopPropagation();
    if(e.target!==canvas||e.ctrlKey) return;
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY,-400,400)*.00135));
  },{passive:false});
  dialog.addEventListener('pointerdown',e=>{
    e.stopPropagation();
    if(e.target!==canvas||gesture||e.button!==0) return;
    gesture={x:e.clientX,y:e.clientY,id:e.pointerId,tilt:pose.tilt,yaw:pose.yaw,moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  dialog.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId) return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.moved&&Math.hypot(dx,dy)<5) return;
    gesture.moved=true;
    sample=null;
    const beta=FRAMES[view][5], scale=Math.min(canvas.clientWidth,canvas.clientHeight);
    pose.yaw=gesture.yaw-3.5*dx/scale;
    pose.tilt=clamp(gesture.tilt+128*dy/scale,-83-beta,83-beta);
    draw();
  });
  dialog.addEventListener('pointerup',e=>{
    if(gesture?.id!==e.pointerId) return;
    if(!gesture.moved) {
      if(hud.hidden) quiet(false);
      else if(!sources.hidden) setInfo(false);
      else {sample=[e.clientX,e.clientY];draw();}
    }
    gesture=null;
  });
  dialog.addEventListener('pointercancel',()=>{gesture=null;});
  doc.body.append(host);
  return {dive,enter,dispose(){
    try {leave(false);} finally {host.remove();}
  }};
}

function nativeDive(scene) {
  return matches(scene) && scene.wonderDive.mode==='body:'+ID &&
    scene.warpState==='idle' && !scene.telescopeTarget ? scene.wonderDive : null;
}

/** The real Explore HUD invokes this without adding a second launch control. */
export function openNativeStudy({doc,scene,trigger,onExit,resetFlightInput=()=>{}}={}) {
  const dive=nativeDive(scene);
  if(!dive||!doc?.body||!doc.defaultView||nativeStudies.has(doc)) return null;
  const win=doc.defaultView, previous=trigger??doc.activeElement;
  const legacy=sessions.get(doc);
  if(legacy){legacy.dispose();sessions.delete(doc);}
  let session,closed=false,watch=null,opened=false;
  function close(){
    if(closed) return;
    closed=true;
    if(watch!==null) win.cancelAnimationFrame(watch);
    nativeStudies.delete(doc);
    try {
      session?.dispose();
    } finally {
      if(opened) {
        const fallback=doc.getElementById('explore-canvas');
        const focus=nativeDive(scene)===dive&&previous?.isConnected&&
          previous!==doc.body&&!previous.closest?.('[hidden]')&&!previous.disabled ? previous : fallback;
        if(focus===fallback&&focus&&!focus.hasAttribute('tabindex')) focus.tabIndex=0;
        try {focus?.focus({preventScroll:true});}
        finally {onExit?.();}
      }
    }
  }
  function checkRoute(){
    watch=null;
    if(nativeDive(scene)!==dive||!doc.body.isConnected) close();
    else if(!closed) watch=win.requestAnimationFrame(checkRoute);
  }
  const handle={close};
  nativeStudies.set(doc,handle);
  try {
    session=launch(doc,dive,resetFlightInput,{legacyTrigger:false,onLeave:close});
    session.enter();
    opened=true;
    watch=win.requestAnimationFrame(checkRoute);
    return handle;
  } catch(error) {
    close();
    throw error;
  }
}

// Call after updates of the native Explore dive, including its exit frame.
export function syncCygnusIce(doc,scene,resetFlightInput=()=>{}) {
  if(nativeStudies.has(doc)) return;
  const current=sessions.get(doc);
  const valid=matches(scene);
  if(current&&(!valid||current.dive!==scene.wonderDive)) {
    current.dispose();
    sessions.delete(doc);
  }
  if(valid&&current?.dive!==scene.wonderDive)
    sessions.set(doc,launch(doc,scene.wonderDive,resetFlightInput));
}
