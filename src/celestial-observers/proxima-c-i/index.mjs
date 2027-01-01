import {DIAMETER,SITES,STAGE,createField,expose,probe,sampleRgb,locate,eclipse} from './terrain.mjs';
// Cross-entry seam: one fictional atlas entity, no solar-system or substring aliases.
export const BOREAS = Object.freeze({
  id: 'proxima-c-i', name: 'Boreas', systemId: 'alpha-centauri', parentId: 'proxima-c',
  route: 'atlas-orbit:proxima-c-i', classification: 'fictional-satellite'
});
export const MODES = Object.freeze(['natural', 'survey', 'occultation']);
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const {cx,cy,radius,width:W,height:H}=STAGE;
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(high,x));
const fract=x=>x-Math.floor(x);
const hash=(x,y,z)=>fract(Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453);

export function isBoreasOrbit({view, systemId, body} = {}) {
  return view === 'orbit' && systemId === BOREAS.systemId && body?.isMoon === true
    && body?.id === BOREAS.id && body?.parentId === BOREAS.parentId;
}

export function geometry(phase, mode = 'natural') {
  if (!Number.isFinite(phase) || !MODES.includes(mode)) throw new TypeError('Invalid Boreas geometry');
  const angle = clamp(phase, 0, 180), a = angle * RAD;
  // Orthographic sphere; the coordinate origin points toward the camera.
  const star = Object.freeze([-0.935 * Math.sin(a), 0.3546477123 * Math.sin(a), Math.cos(a)]);
  const attenuation=mode==='occultation'?eclipse(0,0,angle):1;
  return Object.freeze({angle,star,illuminated:(1+Math.cos(a))*.5,attenuation});
}

// A reopened instrument can reuse the immutable field. Let memory pressure
// reclaim the ~20 MB of samples after the previous dialog has been disposed.
let cached;
function surface(){
  const prior=cached?.deref();
  if(prior)return prior;
  const field=createField();
  if(typeof WeakRef==='function')cached=new WeakRef(field);
  return field;
}
export function sampleSurface(nx,ny,nz,state,mode='natural'){
  if(![nx,ny,nz].every(Number.isFinite)||nz<0)throw new RangeError('Expected visible hemisphere');
  const p=locate(nx,ny);
  return sampleRgb(surface(),p.x,p.y,state,mode);
}

function night(doc) {
  const canvas=doc.createElement('canvas');
  canvas.width=W;canvas.height=H;
  const g=canvas.getContext('2d');
  const base=g.createRadialGradient(163,39,15,381,280,795);
  base.addColorStop(0,'#513833');base.addColorStop(.25,'#182839');
  base.addColorStop(.6,'#0d1b2b');base.addColorStop(1,'#070e18');
  g.fillStyle=base;g.fillRect(0,0,W,H);
  for(let i=0;i<1090;++i){
    const x=hash(i,17,3)*W,y=hash(i,31,5)*H,a=hash(i,11,7)**4;
    g.fillStyle=i%5===0?'#ffc8ac':'#d2e4ff';
    g.globalAlpha=.09+a*.71;
    g.beginPath();g.arc(x,y,.38+1.08*a,0,TAU);g.fill();
    if(a>.9){g.globalAlpha=.12;g.beginPath();g.arc(x,y,3.1,0,TAU);g.fill();}
  }
  g.globalAlpha=1;
  g.strokeStyle='#8ba6bd47';g.lineWidth=1;
  for(let i=0;i<108;i++){
    const theta=TAU*i/108;
    const tick=i%9===0?8:3;
    g.beginPath();g.moveTo(cx+264*Math.cos(theta),cy+264*Math.sin(theta));
    g.lineTo(cx+(264+tick)*Math.cos(theta),cy+(264+tick)*Math.sin(theta));g.stroke();
  }
  return canvas;
}
const percent=x=>(100*x).toFixed(1).replace(/\.0$/,'')+'%';
const signed=x=>(x>=0?'+':'')+x.toFixed(1);
export function createBoreasRenderer(canvas,doc){
  const ctx=canvas.getContext('2d'), sky=night(doc), data=surface();
  const moon=doc.createElement('canvas');
  moon.width=moon.height=DIAMETER;
  const globe=moon.getContext('2d'), image=globe.createImageData(DIAMETER,DIAMETER);
  const ink=(text,x,y,size=17,color='#9bb6ca')=>{
    ctx.font='500 '+size+'px ui-monospace, monospace';ctx.fillStyle=color;ctx.fillText(text,x,y);
  };
  const circle=(x,y,r,tint)=>{
    ctx.strokeStyle=tint;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();
  };
  const reticle=(x,y,r)=>{
    for(let i=0;i<4;i++){
      const t=i*TAU/4;
      ctx.beginPath();ctx.moveTo(x+(r-6)*Math.cos(t),y+(r-6)*Math.sin(t));
      ctx.lineTo(x+(r+7)*Math.cos(t),y+(r+7)*Math.sin(t));
      ctx.strokeStyle='#091322ae';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#f8e6c3';ctx.lineWidth=2;ctx.stroke();
    }
  };
  let last='';
  return (state,mode,marks,place=SITES[0])=>{
    const key=mode==='survey'?mode:mode+state.angle;
    if(last!==key){
      expose(data,state,mode,image.data);
      globe.putImageData(image,0,0);last=key;
    }
    const local=probe(data,place,state,mode);
    ctx.drawImage(sky,0,0);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(moon,cx-radius,cy-radius,radius*2,radius*2);
    const px=cx+radius*place.x, py=cy-radius*place.y;
    const u=1006,v=250,lens=180,zoom=2.50;
    const field=lens/zoom, scale=field/radius*DIAMETER*.5;
    if(marks){
      circle(px,py,field,'#061724bd');circle(px,py,field+1.5,'#a5ece9d0');reticle(px,py,13);
      ctx.strokeStyle='#a4dad961';ctx.beginPath();ctx.moveTo(px+field+5,py);
      ctx.lineTo(744,py);ctx.lineTo(792,v);ctx.lineTo(811,v);ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();ctx.arc(u,v,lens,0,TAU);ctx.clip();
    ctx.fillStyle='#050c16';ctx.fillRect(u-lens,v-lens,lens*2,lens*2);
    ctx.drawImage(moon,local.x+.5-scale,local.y+.5-scale,2*scale,2*scale,u-lens,v-lens,2*lens,2*lens);
    ctx.restore();
    circle(u,v,lens+1,'#8cbbbfc7');circle(u,v,lens+8,'#6b87954e');reticle(u,v,13);
    ink('BOREAS',26,42,22,'#f5d5b7');
    ink('ICE SHELL',26,68);
    ink(String(state.angle).padStart(3,'0')+' DEG',26,H-52,15);
    ink(mode.toUpperCase(),26,H-25,17,'#c2ece9');
    ink('LOCAL PROFILE    /    2.50×',848,39,19,'#e7d7bf');
    const x0=u-lens,y0=495;
    ctx.strokeStyle='#778b9e85';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(u+lens,y0);ctx.stroke();
    ctx.beginPath();ctx.moveTo(u,y0-39);ctx.lineTo(u,y0+39);ctx.stroke();
    ctx.strokeStyle='#9ed6d2';ctx.lineWidth=2;
    ctx.beginPath();
    let gap=true;
    for(let dx=-lens;dx<=lens;dx++){
      const x=local.x+Math.round(dx*scale/lens);
      const i=local.y*DIAMETER+x;
      if(x<0||x>=DIAMETER||!data.z[i]){gap=true;continue;}
      const y=y0-38*clamp(data.elevation[i]/.027,-1,1);
      if(gap) ctx.moveTo(u+dx,y);else ctx.lineTo(u+dx,y);
      gap=false;
    }
    ctx.stroke();
    return local;
  };
}

const CSS=`
:host{display:block;color:#d5e3ed;--tide:#a4ded8;font:14px/1.45 system-ui,"Noto Sans SC",sans-serif}
*{box-sizing:border-box}p,figure{margin:0}
canvas{display:block;width:100%;max-width:clamp(550px,calc((100dvh - 364px)*2.28),100%);height:auto;aspect-ratio:16/7;margin:auto;cursor:crosshair;border-radius:8px}
.bar,.group,.metrics{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.bar{justify-content:space-between;margin:9px 0}
button{cursor:pointer;color:#e4eef4;background:#132b3c;border:1px solid #4b6a7d;border-radius:6px;padding:7px 11px;min-height:35px;font:inherit}
button:hover{border-color:var(--tide)}
button[aria-pressed=true]{background:var(--tide);color:#142e32;border-color:var(--tide);font-weight:650}
button:focus-visible,canvas:focus-visible,input:focus-visible{outline:2px solid #f6d4a0;outline-offset:2px}
label,.hint{font-size:12px;color:#b2c7d6}
.metrics{margin:5px 0 0;gap:6px 24px;justify-content:space-between;background:#0c1724;padding:7px 11px;border-radius:6px;font-size:12px;color:#b6c7d6}
.metrics b{color:#b6e5df;font:600 16px ui-monospace,monospace;margin-left:7px;vertical-align:middle}
.phase{flex:1;display:flex;align-items:center;min-width:220px;gap:10px}
input{accent-color:#8dd7cb;margin:0;vertical-align:middle}
input[type=range]{flex:1;min-width:115px;height:32px}
.explain{font-size:13px;color:#bbcedd}
@media(max-width:700px){
 .bar{gap:9px}.group{width:100%}.channels button,.sites button{flex:1}
 button{padding-inline:7px;font-size:13px}.metrics{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
 .metrics b{font-size:14px}.sites label{width:100%;margin-top:4px}
 .phase{min-width:100%}canvas{max-width:100%}
}`;
export function mountBoreas(host,options={}){
  if(!host?.ownerDocument||typeof host.append!=='function')throw new TypeError('Boreas needs a DOM host');
  const doc=host.ownerDocument;
  const element=doc.createElement('section');
  const shadow=element.attachShadow({mode:'open'});
  element.setAttribute('aria-label','北风 · 冰壳剖面仪');
  const native=!!host.closest('[data-atlas-observation-panel="proxima-c-i"]');
  shadow.innerHTML=`<style>${CSS}</style>
  <article>
   ${native?'':'<p>北风 Boreas · 虚构卫星 / 模拟画面 · 非实测数据</p>'}
   <figure>
    <canvas width="1280" height="560" tabindex="0" role="img" aria-label="冰壳地貌、探针局部放大和水平剖面。点击左侧月面或用方向键移动探针。"></canvas>
    <figcaption class="metrics" role="status" aria-live="polite">
      <span>相位角<b data-angle></b></span><span>几何亮面<b data-lit></b></span>
      <span>局部透光<b data-light></b></span><span>局部日照<b data-sun></b></span>
      <span>相对起伏<b data-height></b></span>
    </figcaption>
   </figure>
   <div class="bar">
    <div role="group" aria-label="观测通道" class="group channels">
      <button type="button" data-mode="natural">可见光</button><button type="button" data-mode="survey">地貌测绘</button><button type="button" data-mode="occultation">掩光推演</button>
    </div>
    <label class="phase">模拟相位角 0°<input type="range" min="0" max="180" step="1" id="boreas-phase">180°</label>
   </div>
   <div class="bar">
    <div role="group" aria-label="探针定位" class="group sites">
      ${SITES.map((s,i)=>'<button type="button" data-site="'+i+'">'+s.name+'</button>').join('')}
      <label><input type="checkbox" data-marks> 定位环</label>
    </div>
    <div class="group"><button type="button" data-reset>复位</button><button type="button" class="exit">退出观测</button></div>
   </div>
   <p class="explain"></p><p class="hint">点选左侧月面或聚焦后用方向键移动探针。右侧放大 2.50 倍，曲线为探针横向剖面。起伏为模型相对值，无量纲。</p>
  </article>`;
  const one=s=>shadow.querySelector(s);
  const canvas=one('canvas'), slider=one('[type=range]'), marker=one('[data-marks]');
  const modes=[...shadow.querySelectorAll('[data-mode]')], sites=[...shadow.querySelectorAll('[data-site]')];
  const render=createBoreasRenderer(canvas,doc);
  const lifecycle=new AbortController(), cfg={signal:lifecycle.signal};
  const restore=options.returnFocus??doc.activeElement;
  let mode='natural',phase=64,place=SITES[0],marks=true,active=true;
  let frame=0;
  function update(){
    frame=0;
    const state=geometry(phase,mode);
    const local=render(state,mode,marks,place);
    slider.value=phase;marker.checked=marks;
    slider.setAttribute('aria-valuetext',phase+' 度，几何亮面 '+percent(state.illuminated));
    for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    for(const b of sites)b.setAttribute('aria-pressed',String(SITES[b.dataset.site]===place));
    one('[data-angle]').textContent=phase+'°';
    one('[data-lit]').textContent=percent(state.illuminated);
    one('[data-light]').textContent=percent(local.occlusion);
    one('[data-sun]').textContent=percent(local.irradiance);
    one('[data-height]').textContent=signed(local.height*1000);
    one('.explain').textContent=mode==='survey'?'固定侧光伪彩测绘：低处蓝、脊顶浅金。模拟相位只改变日照读值，不改地形。'
      :mode==='occultation'?'将相位从 66° 调至 110°，观察母星投影扫过冰壳。透光只计遮挡，日照还取决于局部坡度和阴影。'
      :'调整相位，让低角度光照出坑壁和断裂谷。局部日照同时考虑坡向和地形遮挡。';
  }
  const schedule=()=>{if(!frame)frame=doc.defaultView.requestAnimationFrame(update);};
  const detach=focus=>{
    if(!active)return;
    active=false;lifecycle.abort();element.remove();
    if(frame)doc.defaultView.cancelAnimationFrame(frame);
    if(focus&&restore?.isConnected)restore.focus({preventScroll:true});
  };
  const dispose=()=>detach(Boolean(shadow.activeElement)||element.matches(':focus'));
  const close=()=>{if(active){detach(true);options.onExit?.();}};
  const move=next=>{place=next;marks=true;schedule();};
  for(const b of modes)b.addEventListener('click',()=>{mode=b.dataset.mode;schedule();},cfg);
  for(const b of sites)b.addEventListener('click',()=>move(SITES[b.dataset.site]),cfg);
  slider.addEventListener('input',()=>{phase=Number(slider.value);schedule();},cfg);
  marker.addEventListener('change',()=>{marks=marker.checked;schedule();},cfg);
  one('[data-reset]').addEventListener('click',()=>{mode='natural';phase=64;move(SITES[0]);},cfg);
  one('.exit').addEventListener('click',close,cfg);
  canvas.addEventListener('click',e=>{
    const rect=canvas.getBoundingClientRect();
    const x=((e.clientX-rect.left)/rect.width*W-cx)/radius;
    const y=(cy-(e.clientY-rect.top)/rect.height*H)/radius;
    if(x*x+y*y<=1)move(locate(x,y));
  },cfg);
  canvas.addEventListener('keydown',e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,-1],ArrowUp:[0,1]}[e.key];
    if(!Array.isArray(d))return;
    e.preventDefault();move(locate(place.x+d[0]*.025,place.y+d[1]*.025));
  },cfg);
  shadow.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close();}
  },cfg);
  update();host.append(element);
  if(options.focus!==false) modes[0].focus({preventScroll:true});
  return Object.freeze({element,dispose});
}
