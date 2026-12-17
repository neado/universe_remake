import { destination, dot, sound, station, trace } from './ranging.js';
import { camera, relay, shots } from './camera.js';
import { createIce } from './ice.js';
import { echo } from './echo.js';
import { layout } from './layout.js';

export { destination };

// Coordinator supplies an empty, sized overlay and pauses/resumes the game's
// input loop. No game singleton or window key binding is read or modified.
export function mountIceOutpost(container,{onExit=()=>{}}={}) {
  const previous=document.activeElement;
  const host=document.createElement('div');
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=layout;
  const get=selector=>shadow.querySelector(selector);
  const section=get('section'), field=get('#field'), over=get('#orbiter'), ctx=over.getContext('2d');
  const phase=get('#phase'), read=get('#reading'), send=get('#send'), pulse=get('#pulse');
  const explain=get('#explain');
  const artist=createIce(field);
  container.append(host);
  const listeners=new AbortController();
  function listen(el,event,f,options={}) {
    el.addEventListener(event,f,{...options,signal:listeners.signal});
  }
  let view, shot, drag, renderFrame=0, ping=0, disposed=false;
  let instrument, measurement=null, progress=null;
  function drawOrbit() {
    if(!instrument || disposed) return;
    relay(ctx,instrument);
    if(measurement) echo(ctx,instrument,measurement,progress);
  }
  function draw() {
    renderFrame=0;
    const w=field.clientWidth, h=field.clientHeight;
    if(!w || !h || disposed) return;
    const ratio=Math.min(1.6,window.devicePixelRatio || 1,Math.sqrt(2600000/(w*h)));
    const width=Math.max(1,Math.round(w*ratio)), height=Math.max(1,Math.round(h*ratio));
    if(field.width!==width || field.height!==height) {
      field.width=over.width=width; field.height=over.height=height;
    }
    const cam=camera(view,width,height);
    if(w<=715) cam.cy-=Math.min(90*ratio,.11*height);
    artist.render(cam);
    instrument=cam;
    drawOrbit();
    field.dataset.view=[shot,view.az,view.lat,view.size].join('/');
  }
  function schedule() { if(!renderFrame && !disposed) renderFrame=requestAnimationFrame(draw); }
  function cancelPulse() {
    cancelAnimationFrame(ping);
    ping=0;
    pulse.setAttribute('visibility','hidden');
    send.disabled=false;
  }
  function attrs(el,map) {
    for(const [k,v] of Object.entries(map)) el.setAttribute(k,String(v));
  }
  function position(el,[cx,cy]) { attrs(el,{cx,cy}); }

  // Exact meridional section: projected A–B separation equals their 3D distance.
  function display(fire=false) {
    cancelPulse();
    const link=sound(phase.valueAsNumber);
    measurement=fire ? link : null;
    progress=null;
    drawOrbit();
    const aNorm=Math.hypot(...station);
    const angle=Math.acos(dot(station,link.beacon)/(aNorm*2.7));
    const alpha=Math.atan2(station[1],station[2]);
    const toScreen=(r,theta)=>[52+17.4*r*Math.cos(theta),52-17.4*r*Math.sin(theta)];
    const a=toScreen(aNorm,alpha), b=toScreen(2.7,alpha-angle);
    position(get('#a'),a);position(get('#b'),b);
    const active=link.visible;
    attrs(get('#beam'),{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:active?'#82e5ee':'#ff946f',
      'stroke-dasharray':active?'none':'3 3'});
    get('output').value=link.phase+'°';
    const status=get('#status');
    const finish=()=>{
      cancelPulse();
      progress=null;
      drawOrbit();
      const margin=Math.round(link.clearanceKm);
      status.textContent=(active?'往返 · 净空 +':'遮挡 · 净空 ')+margin+' km';
      read.classList.toggle('lost',!active);
      read.textContent=active?link.delayMs.toFixed(2)+' ms':'回波丢失';
    };
    read.classList.remove('lost');
    read.textContent=Math.round(link.lengthKm).toLocaleString('en-US')+' km';
    status.textContent='斜距 · 等待测距';
    if(!fire) return;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    status.textContent='脉冲传播中';
    send.disabled=true;
    const start=performance.now();
    // When obstructed, stop the animated outgoing signal at the first sphere hit.
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const {reach}=trace(link);
    attrs(pulse,{visibility:'visible'});
    const tick=now=>{
      const t=(now-start)/650;
      if(t>=(active?2:reach+.35)) return finish();
      const f=active?1-Math.abs(1-t):Math.min(reach,t);
      position(pulse,[a[0]+dx*f,a[1]+dy*f]);
      progress=f;
      drawOrbit();
      ping=requestAnimationFrame(tick);
    };
    tick(start);
  }
  const buttons=Array.from(shadow.querySelectorAll('[data-shot]'));
  function select(i) {
    shot=i;
    const [name,note,az,lat,roll,size,target,angle]=shots[i];
    view={az,lat,roll,size,target};
    get('#number').textContent='VIEW  0'+(i+1)+' / 08';
    get('#scene').textContent=name;
    get('#note').textContent=note;
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    phase.value=angle;
    display();
    schedule();
  }
  buttons.forEach((btn,i)=>listen(btn,'click',()=>select(i)));
  listen(phase,'input',()=>display());
  listen(send,'click',()=>display(true));
  listen(field,'pointerdown',e=>{
    if(e.button!==0 || !e.isPrimary) return;
    section.focus({preventScroll:true});
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,az:view.az,lat:view.lat};
    field.setPointerCapture(e.pointerId);
  });
  listen(field,'pointermove',e=>{
    if(e.pointerId!==drag?.id) return;
    view.az=drag.az+(drag.x-e.clientX)*.23;
    const lat=Math.max(-87,Math.min(87,drag.lat+(e.clientY-drag.y)*.19));
    view.lat=Math.abs(lat)<1.5?(lat<0?-1.5:1.5):lat;
    schedule();
  });
  listen(field,'lostpointercapture',()=>{drag=null;});
  listen(field,'wheel',e=>{
    e.preventDefault();
    view.size=Math.min(1.72,Math.max(.16,view.size*Math.exp(-e.deltaY*.001)));
    schedule();
  },{passive:false});
  function help(show) {
    explain.hidden=!show;
    for(const child of section.children) if(child!==explain) child.inert=show;
    get(show?'#back':'#info').focus({preventScroll:true});
  }
  listen(get('#info'),'click',()=>help(true));
  listen(get('#back'),'click',()=>help(false));
  const watcher=new ResizeObserver(schedule);
  function dispose() {
    if(disposed) return;
    disposed=true;
    cancelAnimationFrame(renderFrame);
    cancelPulse();
    listeners.abort();
    watcher.disconnect();
    artist.dispose();
    host.remove();
    if(previous?.isConnected) previous.focus({preventScroll:true});
  }
  function exit() { if(!disposed) { dispose(); onExit(destination); } }
  listen(get('#exit'),'click',exit);
  listen(field,'webglcontextlost',exit);
  listen(section,'keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape') {
      e.preventDefault();
      if(explain.hidden) exit(); else help(false);
    } else if(e.key==='Tab') {
      const tabStops=explain.hidden?[get('#info'),...buttons]:[get('#back')];
      const first=tabStops[0],last=tabStops.at(-1);
      if(e.shiftKey && [section,first].includes(shadow.activeElement)) { e.preventDefault();last.focus(); }
      if(!e.shiftKey && shadow.activeElement===last) { e.preventDefault(); first.focus(); }
    } else if(explain.hidden && !e.altKey && !e.ctrlKey && !e.metaKey && /^[1-8]$/.test(e.key)) {
      e.preventDefault();
      select(Number(e.key)-1);
    }
  });
  watcher.observe(section);
  select(0);
  section.focus({preventScroll:true});
  return {dispose};
}
