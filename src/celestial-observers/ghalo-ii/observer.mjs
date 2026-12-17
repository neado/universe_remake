import { makeLattice, camera, FLYBY_MS, PROFILE, VIEWS, ROUTE, createState, isHorizonIiRoute, lookupView, reduce, viewport } from './model.mjs';
import { vertex, fragment } from './shader.mjs';

function shader(gl, kind, src) {
  const sh = gl.createShader(kind);
  if (!sh) throw new Error('Horizon II shader allocation failed');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(log || 'shader compilation failed');
  }
  return sh;
}
function init(canvas) {
  const gl = canvas.getContext('webgl', { depth:false, alpha:false, antialias:false, preserveDrawingBuffer:true });
  if (!gl) throw new Error('WebGL unavailable');
  let ve, fr, program, buffer, lattice;
  try {
    ve = shader(gl, gl.VERTEX_SHADER, vertex);
    fr = shader(gl, gl.FRAGMENT_SHADER, fragment);
    program = gl.createProgram();
    if (!program) throw new Error('Horizon II program allocation failed');
    gl.attachShader(program, ve); gl.attachShader(program, fr); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const attr = gl.getAttribLocation(program,'a');
    buffer = gl.createBuffer();
    if (!buffer) throw new Error('Horizon II buffer allocation failed');
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attr); gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0); gl.useProgram(program);
    lattice=gl.createTexture();
    if (!lattice) throw new Error('Horizon II texture allocation failed');
    gl.bindTexture(gl.TEXTURE_2D,lattice);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,makeLattice());
    gl.uniform1i(gl.getUniformLocation(program,'uLattice'),0);
    const names = ['uSize','uMoon','uGiant','uHole','uSpin','uOpen','uGain','uMode','uGuides','uLens','uPass'];
    const u = Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
    let lastState, lastPass, lastW, lastH;
    return {
      draw(state,pass,moving) {
        if (gl.isContextLost()) return false;
        const box = canvas.getBoundingClientRect();
        const sizes = viewport(box.width,box.height,canvas.ownerDocument.defaultView.devicePixelRatio||1,moving);
        if (!sizes) return false;
        const [w,h] = sizes;
        if (state===lastState && pass===lastPass && w===lastW && h===lastH) return true;
        if (canvas.width!==w) canvas.width=w;
        if (canvas.height!==h) canvas.height=h;
        gl.viewport(0,0,w,h);
        const v = lookupView(state.id);
        const [mx,my,mr,gx,gy,gr,bx,by,br,open,yaw,pitch] = camera(v.id,pass);
        const shrink = Math.min(1,(w/h)/1.54);
        // Shrink rings before their ansae leave a portrait frame. Keep
        // the flyby foreground filling the lower field even in that frame.
        const close = pass*pass*(3-2*pass);
        const moonScale = 1-(1-shrink)*.72*(1-close);
        gl.uniform2f(u.uSize,w,h);
        gl.uniform3f(u.uMoon,mx*shrink,my,mr*moonScale);
        gl.uniform3f(u.uGiant,gx*shrink,gy,gr*shrink);
        gl.uniform3f(u.uHole,bx*shrink,by,br*(.5+.5*shrink));
        gl.uniform2f(u.uSpin,yaw+state.yaw,pitch+state.pitch);
        gl.uniform1f(u.uOpen,open);
        gl.uniform1f(u.uPass,pass);
        gl.uniform1f(u.uGain,state.gain);
        gl.uniform1f(u.uMode,VIEWS.indexOf(v));
        gl.uniform1f(u.uGuides,Number(state.guides));
        gl.uniform1f(u.uLens,Number(state.lensing));
        gl.drawArrays(gl.TRIANGLES,0,3);
        lastState=state; lastPass=pass; lastW=w; lastH=h;
        return !gl.isContextLost();
      },
      dispose() { gl.deleteTexture(lattice); gl.deleteBuffer(buffer); gl.deleteProgram(program); },
    };
  } catch (error) {
    if (lattice) gl.deleteTexture(lattice);
    if (buffer) gl.deleteBuffer(buffer);
    if (program) gl.deleteProgram(program);
    throw error;
  } finally {
    if (ve) gl.deleteShader(ve);
    if (fr) gl.deleteShader(fr);
  }
}

export function mountGhaloIiObserver(host, { route = ROUTE, onExit = () => {}, initialView = 'alignment' } = {}) {
  if (!isHorizonIiRoute(route)) throw new RangeError('Horizon II accepts only atlas-orbit:ghalo-ii');
  const doc = host?.ownerDocument, win = doc?.defaultView;
  if (!doc || !win || typeof host.append !== 'function') throw new TypeError('Horizon II requires a live host');
  const initial = createState(initialView);
  const focus = doc.activeElement;
  const owner = doc.createElement('section');
  owner.className = 'atlas-horizon-ii';
  const root = owner.attachShadow({ mode:'open' });
  // The game ships as standalone HTML and as a bundled web build.
  // Mirror observer.css here because this shadow tree cannot inherit document CSS.
  const css = doc.createElement('style');
  css.textContent = String.raw`
:host{display:block;background:#070d13;color:#e4e2ee;color-scheme:dark;font-family:"Noto Sans CJK SC",system-ui,sans-serif;container-type:inline-size}
*,*::before,*::after{box-sizing:border-box}
.station{display:grid;grid-template-columns:minmax(0,1fr) minmax(315px,29%);grid-template-rows:auto minmax(520px,1fr) auto;gap:14px;padding:clamp(12px,2.25vw,31px);background:radial-gradient(ellipse at 30% 4%,#141b23 0%,#0b121b 50%,#090c11 90%);min-height:min(720px,100dvh)}
header{grid-column:1/-1;display:flex;align-items:center;gap:14px;border-bottom:1px solid #3c3a39;padding-bottom:15px}
.emblem{position:relative;width:46px;height:46px;background:#2c2023;border:1px solid #a77a57;flex:none;display:grid;place-items:center}
.emblem::before,.emblem::after,.emblem i{content:"";position:absolute;width:25px;height:15px;border:1px solid #81aac2;border-radius:50%;transform:rotate(-25deg)}
.emblem::after{border-color:#f7c894;border-radius:100%;width:15px;height:15px;transform:none;z-index:1;background:#2c2023}
.emblem i{height:1px;width:31px;background:#f7c894;border:0;z-index:2}
.micro,.badge,.legend{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px;letter-spacing:.15em;font-weight:600}
.banner{color:#f1bd83}
.annex{color:#dedbe5;font-size:14px;margin-top:5px}
.badge{margin-left:auto;white-space:nowrap;background:#473025;border:1px solid #875e3e;padding:7px 11px;color:#ffd095;letter-spacing:.10em}
.stage{position:relative;min-height:520px;background:#0b121f;border:1px solid #3c454f;overflow:hidden;isolation:isolate}
canvas{position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none;cursor:grab}
canvas:active{cursor:grabbing}
canvas:focus-visible{outline:2px solid #d7e9fa;outline-offset:-5px}
.window{position:absolute;inset:11px;border:1px solid #50667849;pointer-events:none}
.frame-title,.frame-mode,.legend,.tip,.fallback{position:absolute;pointer-events:none;z-index:1}
.frame-title{top:25px;left:26px;color:#f2cfab}
.frame-mode{top:25px;right:24px;color:#a8c9e6;text-align:right}
.legend{bottom:23px;left:25px;color:#b8c7d4;font-size:8px}
.legend b,.legend i{display:inline-block;width:6px;height:6px;background:#a9d8f0}
.legend i{background:#f7ae67}
.tip{bottom:24px;right:25px;color:#bbc4d4;font-size:10px}
[data-guides=false] .window,[data-guides=false] .legend{visibility:hidden}
.fallback{inset:0;display:grid;place-items:center;color:#f9cd97;text-align:center;padding:24px}
.fallback[hidden]{display:none}
aside{background:linear-gradient(150deg,#16202a 0%,#111922 64%);border:1px solid #2f3a48;padding:clamp(17px,2.15vw,30px);display:flex;flex-direction:column}
.plate{color:#b8c1d7}
h1{font:600 clamp(43px,4.8vw,75px)/1 Georgia,serif;letter-spacing:-.071em;color:#fff0dd;margin:11px 0 8px;white-space:nowrap}
h1 span{color:#f3b27a;margin-left:.21em;font-style:italic;font-size:.79em}
.host{font-size:12px;color:#bad9ec;margin:0;padding-bottom:18px;border-bottom:1px solid #50475a}
.pane{margin:20px 0 18px}
.status{color:#e9b680}
h2{margin:6px 0 7px;font-size:20px;color:#ffe5ca}
.read{font-size:13px;line-height:1.72;color:#d2d3e0;margin:0}
.tools{margin-top:auto;display:grid;grid-template-columns:1fr auto;gap:6px 8px;font-size:12px}
output{color:#f9cf9a;font:600 12px ui-monospace,monospace}
input{grid-column:1/-1;width:100%;margin:6px 0 11px;accent-color:#f3b87f}
.actions{display:flex;gap:7px;flex-wrap:wrap}
button{background:#131d27;color:#e7e3f0;border:1px solid #344455;border-radius:0;min-height:37px;padding:7px 11px;font:500 12px/1.25 "Noto Sans CJK SC",system-ui,sans-serif;cursor:pointer}
button:hover{background:#24374b}
button:focus-visible,input:focus-visible{outline:2px solid #deb78d;outline-offset:2px}
button[aria-pressed=true]{background:#443528;color:#ffdbad;border-color:#cb9d6c}
footer{margin-top:16px;padding-top:9px;border-top:1px solid #50475a;font-size:11px;line-height:1.56;color:#bec3d3}
footer p{margin:0 0 5px}
.boundary{color:#f6c98d}
nav{grid-column:1/-1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}
nav button{text-align:center;min-height:45px;font-size:13px;letter-spacing:.08em}
@container(max-width:920px){.station{grid-template-columns:minmax(0,1fr) minmax(242px,34%);gap:9px}h1{font-size:50px}}
@container(max-width:680px){
 .station{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto;padding:11px}
 header{gap:8px;padding-bottom:9px;flex-wrap:wrap}
 .emblem{width:36px;height:36px}
 .banner,.badge,.frame-mode,.frame-title{font-size:8px}
 .badge{padding:4px 6px}
 .exit button{font-size:10px;min-height:29px;padding:4px 6px}
 .annex{font-size:11px}
 .stage{min-height:350px}
 aside{grid-row:4;padding:16px}
 nav{grid-row:3;gap:5px}
 nav button{padding:6px;font-size:10px}
 .tip{bottom:42px;left:21px;right:auto}
 .legend{left:21px;bottom:20px}
 .frame-title{left:21px}
 .frame-mode{right:21px}
 h1{font-size:55px}
}
.flight{display:flex;gap:7px}
.flight button{min-width:68px}
.station[data-wide=true]{grid-template-columns:1fr;grid-template-rows:auto 1fr;min-height:100dvh;padding:0;gap:0}
.station[data-wide=true] header{padding:8px 18px}
.station[data-wide=true] .stage{min-height:380px;border:0}
.station[data-wide=true] nav,.station[data-wide=true] aside,.station[data-wide=true] .window{display:none}
.station[data-wide=true] .legend,.station[data-wide=true] .tip{display:none}
@container(max-width:815px){
 header{flex-wrap:wrap;gap:6px}
 .flight{gap:5px}
 .flight button{font-size:10px;min-width:52px;min-height:29px;padding:4px 6px}
}
@container(max-width:510px){
 .station[data-wide=true] .stage{min-height:350px;max-height:118cqw}
 .flight{margin-left:auto}
 .flight,.exit{order:2}
 .annex{display:none}
 .banner{font-size:8px}
}

.flight-title{position:absolute;top:25px;left:26px;color:#ffdda7;display:none;pointer-events:none}
[data-pass=true] .flight-title{display:block}
[data-pass=true] .frame-title{display:none}
.frame-title,.flight-title,.frame-mode,.legend,.tip{text-shadow:0 1px 5px #000,0 0 6px #000b}
@container(max-width:680px){.flight-title{left:21px;font-size:8px}}
:host{height:100%}.station,.station[data-wide=true]{min-height:100%}
`;
  const ui = doc.createElement('div');
  ui.className = 'station';
  ui.setAttribute('aria-label','Horizon II 虚构轨道观察仪');
  ui.innerHTML = '<header><div class="emblem" aria-hidden="true"><i></i></div><div><div class="micro banner">ATLAS DRIFT&nbsp; / &nbsp;GARGANTUA</div><div class="annex">外环掠影观测台</div></div><span class="badge">游戏虚构 · FICTION</span><div class="flight"></div><div class="exit"></div></header>'
    + '<main class="stage" data-render="pending"><canvas tabindex="0" aria-label="使用方向键或拖动旋转 Horizon II 轨道模型"></canvas><div class="window" aria-hidden="true"></div><div class="flight-title micro">HORIZON II &nbsp;/&nbsp; 近掠</div><div class="frame-title micro" aria-hidden="true"></div><div class="frame-mode micro" aria-hidden="true">VIRTUAL OPTICS</div><div class="fallback" role="status" hidden></div><div class="legend" aria-hidden="true"><b></b> HORIZON II &ensp; <i></i> ACCRETION SCHEMATIC</div><div class="tip">拖动或按方向键观测</div></main>'
    + '<aside><div class="micro plate">CAT. / GH–02 / OUTER SATELLITE</div><h1>Horizon<span>II</span></h1><p class="host">吸积尘环巨星 · 外侧卫星</p><div class="pane" aria-live="polite"><div class="micro status"></div><h2></h2><p class="read"></p></div><div class="tools"><label for="gh-gain">显示增益</label><output for="gh-gain"></output><input id="gh-gain" type="range" min=".6" max="2.4" step=".1"></div><div class="actions"></div><footer><p class="boundary"></p><p class="approx"></p></footer></aside>'
    + '<nav aria-label="观测档位"></nav>';
  root.append(css,ui);
  host.append(owner);
  const query = s=>ui.querySelector(s);
  function button(text,action) {
    const el=doc.createElement('button'); el.type='button'; el.textContent=text; el.dataset.action=action; return el;
  }
  const close=button('退出观测 ↗','exit'), guide=button('标线','guide');
  const lens=button('弯光示意','lens'), reset=button('重置','reset');
  const flight=button('近掠 ▷','flight'), wide=button('全景','wide');
  query('.flight').append(flight,wide);
  query('.exit').append(close);
  query('.actions').append(lens,guide,reset);
  const tabs=VIEWS.map(v=>button(v.tab,v.id)); query('nav').append(...tabs);
  query('.boundary').textContent=PROFILE.boundary;
  query('.approx').textContent=PROFILE.approximation;
  const canvas=query('canvas'), stage=query('.stage'), fallback=query('.fallback');
  const input=query('input'), output=query('output');
  const controller=new win.AbortController();
  const listen=(el,name,fn)=>el.addEventListener(name,fn,{signal:controller.signal});
  let state, drawing=null, failure=null, disposed=false, frame=0, drag=null;
  let pass=0, started=0, flying=false, lastFrame=0;
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  function describeFlight() {
    // Leave a persistent return control even when the film frame is paused.
    ui.dataset.pass=String(pass>0||flying);
    query('.flight-title').textContent='HORIZON II / '+(flying?'近掠中':pass>=1?'近掠终点':'近掠暂停');
    query('.tip').textContent=flying?'拖动可暂停并转动卫星':'拖动或按方向键观测';
  }
  function stopFlight(clear=false) {
    flying=false;
    if(clear) pass=0;
    flight.textContent=pass>=1?'返回机位':pass?'继续 ▷':reduced.matches?'近掠定格':'近掠 ▷';
    flight.setAttribute('aria-pressed','false');
    describeFlight();
    // Refresh full resolution when a paused shot becomes stationary.
    if(!clear && pass<1) schedule();
  }
  function toggleFlight() {
    if(failure || doc.hidden) return;
    if (flying) { stopFlight(); return; }
    if(pass>=1) stopFlight(true);
    else if(reduced.matches) { pass=1; stopFlight(); }
    else {
      flying=true; started=win.performance.now()-pass*FLYBY_MS;
      flight.textContent='暂停 Ⅱ'; flight.setAttribute('aria-pressed','true');
      describeFlight();
    }
    schedule();
  }
  function schedule() {
    if (disposed || frame || !drawing || failure) return;
    frame=win.requestAnimationFrame(now=>{
      frame=0;
      if(flying) {
        if(now-lastFrame<40) { schedule();return; }
        lastFrame=now;
        pass=Math.max(0,Math.min(1,(now-started)/FLYBY_MS));
        if(pass>=1) stopFlight();
      }
      try { if (drawing.draw(state,pass,flying)) stage.dataset.render='ready'; }
      catch (err) { unavailable(err); }
      if(flying) schedule();
    });
  }
  function unavailable(err) {
    stopFlight(true); flight.disabled=true;
    failure=err;
    stage.dataset.render='unavailable';
    fallback.hidden=false;
    fallback.textContent='无法绘制三维模型。仍可阅读各档位与虚构说明。';
  }
  const ro=new win.ResizeObserver(schedule);
  ro.observe(canvas);
  listen(win,'resize',schedule);
  function update(next) {
    if (disposed || state===next) return;
    const changedView=state?.id!==next.id;
    const changedGain=state?.gain!==next.gain;
    const changedLens=state?.lensing!==next.lensing;
    const changedGuides=state?.guides!==next.guides;
    state=next;
    const v=lookupView(state.id);
    if(changedView) {
      ui.dataset.view=v.id;
      query('.frame-title').textContent='VISOR / '+v.mark;
      query('.status').textContent=v.mark;
      query('h2').textContent=v.title;
      query('.read').textContent=v.copy;
      tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===v.id)));
    }
    if(changedGain) {
      input.value=String(state.gain);
      output.value=state.gain.toFixed(1)+'×';
    }
    if(changedLens) {
      lens.setAttribute('aria-pressed',String(state.lensing));
      query('.frame-mode').textContent=state.lensing?'定性弯光 / LENSING':'平盘示意 / FLAT DISK';
    }
    if(changedGuides) {
      guide.setAttribute('aria-pressed',String(state.guides));
      ui.dataset.guides=String(state.guides);
    }
    schedule();
  }
  function dispatch(a){
    if(a.type==='view'||a.type==='reset') { stopFlight(true); schedule(); }
    else if(a.type==='pan'&&flying) stopFlight();
    update(reduce(state,a));
  }
  function setWide(value) {
    ui.dataset.wide=String(value);
    wide.textContent=value?'还原':'全景';
    wide.setAttribute('aria-pressed',String(value));
    schedule();
  }
  function dispose() {
    if (disposed) return;
    disposed=true;
    if (frame) win.cancelAnimationFrame(frame);
    const shouldRestore=doc.activeElement===owner;
    controller.abort(); ro.disconnect(); drawing?.dispose(); drawing=null; owner.remove();
    if (shouldRestore && focus?.isConnected && typeof focus.focus==='function') focus.focus({preventScroll:true});
  }
  function exit() {
    if(disposed) return;
    dispose();
    onExit({ id:PROFILE.id, route });
  }
  listen(close,'click',exit);
  listen(wide,'click',()=>setWide(ui.dataset.wide!=='true'));
  listen(flight,'click',toggleFlight);
  listen(doc,'visibilitychange',()=>{ if(doc.hidden && flying) stopFlight(); });
  listen(reduced,'change',()=>stopFlight());
  listen(lens,'click',()=>dispatch({type:'lens'}));
  listen(guide,'click',()=>dispatch({type:'guide'}));
  listen(reset,'click',()=>dispatch({type:'reset'}));
  tabs.forEach(b=>listen(b,'click',()=>dispatch({type:'view',id:b.dataset.action})));
  listen(input,'input',()=>dispatch({type:'gain',value:input.valueAsNumber}));
  listen(canvas,'pointerdown',e=>{
    if(drag||e.button!==0) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  });
  listen(canvas,'pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    dispatch({type:'pan',dx:(e.clientX-drag.x)*.008,dy:(e.clientY-drag.y)*.008});
    drag.x=e.clientX; drag.y=e.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    listen(canvas,name,e=>{if(drag?.id===e.pointerId) drag=null;});
  }
  listen(ui,'keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();exit();return;}
    if(e.target!==canvas) return;
    const d={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,.09],ArrowDown:[0,-.09]}[e.key];
    if(d){e.preventDefault();dispatch({type:'pan',dx:d[0],dy:d[1]});}
  });
  listen(canvas,'webglcontextlost',e=>{
    e.preventDefault();
    if(frame){win.cancelAnimationFrame(frame);frame=0;}
    drawing=null;
    unavailable(new Error('Horizon II WebGL context lost'));
  });
  listen(canvas,'webglcontextrestored',()=>{
    try{drawing=init(canvas);flight.disabled=false;failure=null;fallback.hidden=true;stage.dataset.render='pending';schedule();}
    catch(e){unavailable(e);}
  });
  try{drawing=init(canvas);}catch(e){unavailable(e);}
  stopFlight(true); setWide(false);
  update(initial);
  close.focus({preventScroll:true});
  return Object.freeze({ getState:()=>state, getFlight:()=>({progress:pass,playing:flying}), getRenderError:()=>failure, dispose, exit });
}
