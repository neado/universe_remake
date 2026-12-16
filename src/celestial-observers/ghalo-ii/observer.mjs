import { PROFILE, VIEWS, ROUTE, createState, isHorizonIiRoute, lookupView, reduce, viewport } from './model.mjs';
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
  let ve, fr, program, buffer;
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
    const names = ['uSize','uMoon','uGiant','uHole','uSpin','uOpen','uGain','uMode','uGuides','uLens'];
    const u = Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
    let lastState, lastW, lastH;
    return {
      draw(state) {
        if (gl.isContextLost()) return false;
        const box = canvas.getBoundingClientRect();
        const sizes = viewport(box.width,box.height,canvas.ownerDocument.defaultView.devicePixelRatio||1);
        if (!sizes) return false;
        const [w,h] = sizes;
        if (state===lastState && w===lastW && h===lastH) return true;
        if (canvas.width!==w) canvas.width=w;
        if (canvas.height!==h) canvas.height=h;
        gl.viewport(0,0,w,h);
        const v = lookupView(state.id);
        const [mx,my,mr,gx,gy,gr,bx,by,br,open,yaw,pitch] = v.coords;
        const narrow = w/h < 1.0;
        const shrink = narrow ? Math.max(.44,w/h*.83) : 1;
        gl.uniform2f(u.uSize,w,h);
        gl.uniform3f(u.uMoon,mx*shrink,my,mr*(narrow?.86:1));
        gl.uniform3f(u.uGiant,gx*shrink,gy,gr*(narrow?.77:1));
        gl.uniform3f(u.uHole,bx*shrink,by,br*(narrow?.83:1));
        gl.uniform2f(u.uSpin,yaw+state.yaw,pitch+state.pitch);
        gl.uniform1f(u.uOpen,open);
        gl.uniform1f(u.uGain,state.gain);
        gl.uniform1f(u.uMode,VIEWS.indexOf(v));
        gl.uniform1f(u.uGuides,Number(state.guides));
        gl.uniform1f(u.uLens,Number(state.lensing));
        gl.drawArrays(gl.TRIANGLES,0,3);
        lastState=state; lastW=w; lastH=h;
        return !gl.isContextLost();
      },
      dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); },
    };
  } catch (error) {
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
  const css = doc.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./observer.css',import.meta.url).href;
  const ui = doc.createElement('div');
  ui.className = 'station';
  ui.setAttribute('aria-label','Horizon II 虚构轨道观察仪');
  ui.innerHTML = '<header><div class="emblem" aria-hidden="true"><i></i></div><div><div class="micro banner">ATLAS DRIFT&nbsp; / &nbsp;GARGANTUA</div><div class="annex">外环掠影观测台</div></div><span class="badge">游戏虚构 · FICTION</span><div class="exit"></div></header>'
    + '<main class="stage" data-render="pending"><canvas tabindex="0" aria-label="使用方向键或拖动旋转 Horizon II 轨道模型"></canvas><div class="window" aria-hidden="true"></div><div class="frame-title micro" aria-hidden="true"></div><div class="frame-mode micro" aria-hidden="true">VIRTUAL OPTICS</div><div class="fallback" role="status" hidden></div><div class="legend" aria-hidden="true"><b></b> HORIZON II &ensp; <i></i> ACCRETION SCHEMATIC</div><div class="tip">拖动或按方向键观测</div></main>'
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
  function schedule() {
    if (disposed || frame || !drawing || failure) return;
    frame=win.requestAnimationFrame(()=>{
      frame=0;
      try { if (drawing.draw(state)) stage.dataset.render='ready'; }
      catch (err) { unavailable(err); }
    });
  }
  function unavailable(err) {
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
      query('.frame-mode').textContent=state.lensing?'VIRTUAL OPTICS / LENSING':'SCHEMATIC / FLAT DISK';
    }
    if(changedGuides) {
      guide.setAttribute('aria-pressed',String(state.guides));
      ui.dataset.guides=String(state.guides);
    }
    schedule();
  }
  function dispatch(a){ update(reduce(state,a)); }
  function dispose() {
    if (disposed) return;
    disposed=true;
    if (frame) win.cancelAnimationFrame(frame);
    controller.abort(); ro.disconnect(); drawing?.dispose(); drawing=null; owner.remove();
    if (focus?.isConnected && typeof focus.focus==='function') focus.focus({preventScroll:true});
  }
  function exit() {
    if(disposed) return;
    dispose();
    onExit({ id:PROFILE.id, route });
  }
  listen(close,'click',exit);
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
    try{drawing=init(canvas);failure=null;fallback.hidden=true;stage.dataset.render='pending';schedule();}
    catch(e){unavailable(e);}
  });
  try{drawing=init(canvas);}catch(e){unavailable(e);}
  update(initial);
  close.focus({preventScroll:true});
  return Object.freeze({ getState:()=>state, getRenderError:()=>failure, dispose, exit });
}
