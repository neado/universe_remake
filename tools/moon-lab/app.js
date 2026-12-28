import * as T from 'three';
import { createGalleryMoon } from '../../src/gallery/moon.js';
import { fromBake } from './procedural.js';

const $ = id => document.getElementById(id);
const config = window.MOON_LAB;
const types = ['V43 原版','目标校准','展厅参照'];
const descriptions = ['程序地形 · 原始着色','LROC 色彩 · 程序位移','LROC 色彩 · LOLA 高程'];
const meta = ['2048 × 1024','2048 × 1024','5760 × 2880 DEM'];
const models = [null,null,null];
const field=$('field'), canvas=$('sky'), overlay=$('overlay'), pen=overlay.getContext('2d');
const sun = new T.Vector3();
const view = {fov:1.55, padding:1.052, sun:{
  museum:[.73,.20,.655], solar:[.20,.04,.98], lunar:[-.95,.22,.16],
}};
const front = new T.Quaternion().setFromEuler(new T.Euler(.05502,-.02077,.32743,'ZXY'));
const pose = front.clone();
const camera = new T.PerspectiveCamera(view.fov,1,.1,200);
camera.position.z = view.padding / Math.sin(T.MathUtils.degToRad(view.fov/2));
const state = {layout:innerWidth<=740?'wipe':'all', pair:'01', single:'1', split:.5,
  zoom:1, markers:false, spin:false, back:false};
const pins = [
  ['柏拉图',-9.3,51.6],['哥白尼',-20.08,9.62],['第谷',-11.36,-43.31],['朗格雷努斯',60.9,-8.86],
  ['静海',31.4,8.5],['杰克逊',-163.32,22.05],
].map(([name,x,y])=>[name,new T.Vector3().setFromSphericalCoords(1,(90-y)*Math.PI/180,x*Math.PI/180)]);
let renderer, raf=0, last=0, dpr=1, failed=false, atlasFailed=false, bakeFailed=false;
let compiling=false;
const drawn = new Set();
const names=['baseline','experiment','reference'];
function markFirst(key) {
  if(drawn.has(key))return;
  drawn.add(key);
  performance.mark(key);
}
async function compile(mesh,index) {
  const label=names[index];
  performance.mark(label+'-compile-start');
  await renderer.compileAsync(mesh,camera);
  performance.mark(label+'-compiled');
  performance.measure(label+'-compile',label+'-compile-start',label+'-compiled');
  models[index]=mesh;
}
const item = i => String.fromCharCode(65+Number(i))+' · '+types[i];
const visible = () => state.layout==='all'?[0,1,2]:state.layout==='solo'?[+state.single]:state.pair.split('').map(Number);
const fade = (id,val) => $(id).setAttribute('aria-pressed',String(val));
const active = () => visible().every(i=>models[i]);
const error = message => {
  $('error').hidden=false;
  $('error').textContent+=message+' ';
};
function updateStatus() {
  const waiting = (!models[0]||!models[1])&&!bakeFailed, loadingAtlas=!models[2]&&!atlasFailed;
  $('loading').hidden=!!active() || (!waiting && !loadingAtlas);
  $('loading').textContent=waiting?(compiling?'正在准备 GPU 着色器…':'正在载入 V43 程序地形…'):'正在解码展厅月面图资…';
  $('status').querySelector('span').textContent=failed?'渲染异常':waiting?(compiling?'编译着色器':'载入地形'):
    loadingAtlas?'正在加载参照':atlasFailed||bakeFailed?'部分模型不可用':'视角同步';
  $('save').disabled=failed || !active();
  document.body.dataset.ready=failed?'error':waiting||loadingAtlas?'loading':atlasFailed||bakeFailed?'partial':'ready';
}

function labels() {
  const modes={all:'三联',solo:'单月',wipe:'滑动对照'};
  const layout=state.layout, ids=visible();
  $('deck').dataset.layout=layout;
  for(const b of $('layout').children) b.setAttribute('aria-pressed',String(layout===b.dataset.mode));
  const target=$('target');
  target.hidden=layout==='all';
  target.replaceChildren();
  if(layout==='wipe') {
    for(const pair of ['01','12','02']) target.add(new Option(pair.split('').map(i=>types[i]).join(' / '),pair));
    target.value=state.pair;
  } else if(layout==='solo') {
    types.forEach((_,i)=>target.add(new Option(item(i),i)));
    target.value=state.single;
  }
  $('grip').hidden=layout!=='wipe';
  $('grip').style.left=state.split*100+'%';
  $('grip').setAttribute('aria-valuenow',Math.round(100*state.split));
  const title=i=>'<div class="row"><em>'+String.fromCharCode(65+i)+'</em><b>'+types[i]+'</b></div>';
  const cap=i=>'<div class="cap" data-id="'+i+'">'+title(i)+'<button data-open="'+i+'" aria-label="单独查看'+types[i]+'"><svg viewBox="0 0 24 24"><path d="M5 10V5h5m4 0h5v5m0 4v5h-5m-4 0H5v-5"/></svg></button></div>';
  const sub=i=>'<div class="sub"><span>'+descriptions[i]+'</span><output>'+meta[i]+'</output></div>';
  if(layout==='all'){
    $('caps').innerHTML=ids.map(cap).join('');
    $('subs').innerHTML=ids.map(sub).join('');
  } else {
    const extra=layout==='solo'?'<button data-all>返回三联 ↗</button>':title(ids[1]);
    $('caps').innerHTML='<div class="cap" data-id="'+ids[0]+'">'+title(ids[0])+extra+'</div>';
    $('subs').innerHTML=layout==='solo'?sub(ids[0]):
      '<div class="sub"><span>左右拖动分界线比较同一位置</span><output>◀ '+types[ids[0]]+'　/　'+types[ids[1]]+' ▶</output></div>';
  }
  $('note').textContent=$('layer').value==='elevation'?'A、B 使用合成高程，C 使用 LOLA 测量高程。各图颜色刻度不同。':
    $('layer').value==='albedo'?'反照率经过各自的显示变换，仅用于比较分布。':
    'A 使用 V43 程序地形，B 使用 LROC 色彩并保留程序位移，C 使用 LROC 色彩图与 LOLA 高程。';
  $('version').textContent='V43 · '+config.revision+'   /   '+modes[layout];
  updateStatus();
  request();
}

function request() { if(!raf && !failed) raf=requestAnimationFrame(render); }
function syncReferenceColor() {
  const b=models[1], c=models[2];
  if(!b || !c) return;
  const color=c.material.uniforms.uColor?.value;
  const match=b.material.uniforms.uReferenceColor;
  const enabled=b.material.uniforms.uMatchReference;
  if(color && match && enabled) {
    match.value=color;
    enabled.value=1;
    request();
  }
}
function turn(dx,dy) {
  $('focus').value='';
  if(state.back){state.back=false;fade('back',false);}
  pose.premultiply(new T.Quaternion().setFromEuler(new T.Euler(dy,dx,0,'YXZ'))).normalize();
  request();
}
function resize() {
  dpr=Math.min(devicePixelRatio||1,2,4096/field.clientWidth);
  const cols=state.layout==='all'?3:1;
  const w=cols*Math.max(1,Math.round(field.clientWidth*dpr/cols)), h=Math.max(1,Math.round(field.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h) {
    renderer.setSize(w,h,false);
    overlay.width=w; overlay.height=h;
  }
  camera.aspect=w/cols/h;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(view.fov*.5))/Math.min(1,camera.aspect)));
  camera.zoom=state.zoom;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
function annotate(i,x,width,height) {
  pen.save();
  pen.translate(x,0);
  pen.font=12*dpr+'px "Microsoft YaHei", sans-serif';
  pen.textAlign='center';
  if(!models[i]) {
    pen.fillStyle='#9fa9b8';
    pen.fillText((i===2?atlasFailed:bakeFailed)?'模型未载入':i===2?'解码中…':compiling?'编译中…':'地形载入中…',width/2,height/2);
  } else if(state.markers) {
    for(const [name,point] of pins) {
      const p=point.clone().applyQuaternion(pose);
      if(p.z<1/camera.position.z)continue;
      p.project(camera);
      const u=(p.x+1)*width/2,v=(1-p.y)*height/2;
      if(u<0||v<0||u>=width||v>=height)continue;
      pen.lineWidth=dpr*1.5;pen.strokeStyle='#fff6dd';pen.fillStyle='#171412bb';
      pen.beginPath();pen.arc(u,v,3.5*dpr,0,2*Math.PI);pen.fill();pen.stroke();
      const y=Math.max(22*dpr,v-11*dpr);
      const px=Math.min(width-35*dpr,Math.max(u,35*dpr));
      const half=pen.measureText(name).width/2+5*dpr;
      pen.fillRect(px-half,y-14*dpr,half*2,19*dpr);
      pen.fillStyle='#ffe0ad';pen.fillText(name,px,y);
    }
  }
  pen.restore();
}
function render(now) {
  raf=0;
  if(!renderer || failed)return;
  if(state.spin&&last) turn(Math.min(60,now-last)*.000075,0);
  last=state.spin?now:0;
  resize();
  const ids=visible(), width=canvas.width/(state.layout==='all'?3:1), height=canvas.height;
  const line=Math.round(width*state.split);
  renderer.setScissorTest(false);
  renderer.clear();
  pen.clearRect(0,0,overlay.width,overlay.height);
  sun.fromArray(view.sun[$('sun').value]).normalize();
  const mode=$('layer').value;
  for(const [index,i] of ids.entries()) {
    const x=state.layout==='all'?width*index:0;
    const l=state.layout==='wipe'&&index?line:x;
    const r=state.layout==='wipe'&&!index?line:x+width;
    const mesh=models[i];
    if(mesh) {
      mesh.quaternion.copy(pose);
      const u=mesh.material.uniforms;
      u.uSunDir.value.copy(sun);
      if(i===2)mesh.userData.galleryModes.set(mode);
      else u.uViewMode.value=['mineral','natural','albedo','elevation'].indexOf(mode);
      renderer.setViewport(x,0,width,height);
      renderer.setScissor(l,0,r-l,height);
      renderer.setScissorTest(true);
      renderer.render(mesh,camera);
      if(!failed){
        markFirst(names[i]+'-first-draw');
        markFirst('first-visible-draw');
      }
    }
    pen.save();pen.beginPath();pen.rect(l,0,r-l,height);pen.clip();
    annotate(i,x,width,height);pen.restore();
    if(x){pen.fillStyle='#242933';pen.fillRect(x,0,1,height);}
  }
  const v=new T.Vector3(0,0,1).applyQuaternion(pose.clone().invert());
  if(!failed&&active()&&state.layout==='all')markFirst('first-triptych-draw');
  const lon=Math.atan2(v.x,v.z)*180/Math.PI, lat=Math.asin(T.MathUtils.clamp(v.y,-1,1))*180/Math.PI;
  $('readout').textContent='盘心  '+Math.abs(lon).toFixed(1)+'°'+(lon>=0?'E':'W')+'   '+Math.abs(lat).toFixed(1)+'°'+(lat>=0?'N':'S');
  if(state.spin)request();
}

function change(layout,index) {
  state.layout=layout;
  if(index!==undefined)state.single=String(index);
  labels();
}
function setZoom(value) {
  state.zoom=T.MathUtils.clamp(value,1,6);
  $('zoom').value=state.zoom;
  $('factor').textContent=state.zoom.toFixed(2)+'×';
  request();
}
function toggle(key,on=!state[key]){
  state[key]=on;fade(key,on);
  if(key==='back') {
    $('focus').value='';
    pose.copy(front);
    if(on)pose.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI));
  }
  if(key==='spin')last=0;
  request();
}
function reset() {
  toggle('spin',false);toggle('markers',false);toggle('back',false);setZoom(1);
  $('layer').value='mineral';$('sun').value='museum';state.split=.5;labels();
}
function setSplit(f) {
  state.split=T.MathUtils.clamp(f,.02,.98);
  $('grip').style.left=state.split*100+'%';
  $('grip').setAttribute('aria-valuenow',Math.round(state.split*100));
  request();
}
function save() {
  if(raf)cancelAnimationFrame(raf);
  render(performance.now());
  const ids=visible(), out=document.createElement('canvas');
  out.width=canvas.width;out.height=canvas.height+Math.round(100*dpr);
  const ctx=out.getContext('2d');
  ctx.fillStyle='#101319';ctx.fillRect(0,0,out.width,out.height);
  ctx.drawImage(canvas,0,54*dpr);ctx.drawImage(overlay,0,54*dpr);
  ctx.scale(dpr,dpr);
  const w=out.width/dpr,h=out.height/dpr;
  if(state.layout==='wipe') {
    ctx.fillStyle='#efcf95';ctx.fillRect(w*state.split,54,1,h-100);
  }
  ctx.textAlign='center';ctx.font='bold '+(w<560?12:16)+'px "Microsoft YaHei",sans-serif';
  ctx.fillStyle='#f1d5ad';ids.forEach((i,j)=>ctx.fillText(item(i),w*(j+.5)/ids.length,34));
  ctx.font=(w<560?10:13)+'px sans-serif';ctx.fillStyle='#cad2dd';
  ctx.fillText(['ATLAS DRIFT',$('sun').selectedOptions[0].text,$('layer').selectedOptions[0].text,$('factor').textContent,
    ids.includes(2)?'C · NASA LROC / LOLA':'V43 · '+config.revision].join('   /   '),w/2,h-17,w-12);
  out.toBlob(blob=>{
    if(!blob)return error('无法导出 PNG，请降低浏览器缩放比例。');
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download='ATLAS-Moon-'+ids.map(i=>'ABC'[i]).join('')+'-'+Date.now()+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
}
function events() {
  $('layout').onclick=e=>{if(e.target.dataset.mode)change(e.target.dataset.mode);};
  $('target').onchange=e=>{
    state[state.layout==='solo'?'single':'pair']=e.target.value;labels();
  };
  $('caps').onclick=e=>{
    const btn=e.target.closest('button');
    if(btn)btn.hasAttribute('data-all')?change('all'):change('solo',btn.dataset.open);
  };
  $('zoom').oninput=e=>setZoom(Number(e.target.value));
  $('sun').onchange=request;$('layer').onchange=labels;
  $('focus').onchange=e=>{
    const key=e.target.value;
    toggle('spin',false);toggle('back',false);
    if(!key){setZoom(1);return;}
    const pin=pins[Number(key)][1];
    if(pin.z<0) pose.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI));
    const dir=pin.clone().applyQuaternion(pose);
    pose.premultiply(new T.Quaternion().setFromUnitVectors(dir,new T.Vector3(0,0,1)));
    $('focus').value=key;
    setZoom(3);
  };
  for(const id of ['markers','spin','back'])$(id).onclick=()=>toggle(id);
  $('reset').onclick=reset;$('save').onclick=save;
  $('info').onclick=()=>$('about').showModal();$('close').onclick=()=>$('about').close();
  document.addEventListener('keydown',e=>{
    if($('about').open || e.target.matches('input,select,#grip'))return;
    const keys={ArrowLeft:[-.08,0],ArrowRight:[.08,0],ArrowUp:[0,-.08],ArrowDown:[0,.08]};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();turn(...keys[e.key]);}
    else if(e.key.toLowerCase()==='r')reset();
    else if(['+','=','-'].includes(e.key))setZoom(state.zoom*(e.key==='-'?.88:1.14));
  });
  const grip=$('grip');
  grip.onpointerdown=e=>{e.stopPropagation();grip.setPointerCapture(e.pointerId);};
  grip.onpointermove=e=>{
    if(grip.hasPointerCapture(e.pointerId))setSplit((e.clientX-field.getBoundingClientRect().left)/field.clientWidth);
  };
  grip.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();setSplit(state.split+(e.key==='ArrowLeft'?-.02:.02));
  };
  field.onwheel=e=>{e.preventDefault();setZoom(state.zoom*Math.exp(-e.deltaY*.0014));};
  const pointers=new Map();
  const pinch=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);};
  let tap=null;
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    tap=pointers.size===1?{x:e.clientX,y:e.clientY}:null;
    toggle('spin',false);
  };
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const prev=pointers.size===2?pinch():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>4)tap=null;
    if(pointers.size===2&&prev>0)setZoom(state.zoom*pinch()/prev);
    else if(pointers.size===1&&!tap){
      const speed=2.25/(state.zoom*Math.min(field.clientHeight,field.clientWidth/(state.layout==='all'?3:1)));
      turn((e.clientX-old.x)*speed,(e.clientY-old.y)*speed);
    }
  };
  canvas.onpointerup=e=>{
    if(tap&&state.layout==='all'){
      const pos=(e.clientX-canvas.getBoundingClientRect().left)/field.clientWidth;
      change('solo',T.MathUtils.clamp(Math.floor(pos*3),0,2));
    }
    pointers.delete(e.pointerId);tap=null;
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);tap=null;};
  new ResizeObserver(request).observe(field);
  window.addEventListener('resize',request);
}

function bake() {
  const url=URL.createObjectURL(new Blob([config.worker],{type:'text/javascript'}));
  return new Promise((resolve,reject)=>{
    const worker=new Worker(url);
    function close(){worker.terminate();URL.revokeObjectURL(url);}
    worker.onmessage=({data})=>{close();data.error?reject(new Error(data.error)):resolve(data);};
    worker.onerror=e=>{close();reject(new Error(e.message));};
    worker.postMessage(config.precomputed);
    config.precomputed=null;
  });
}
async function reference() {
  if(!config.maps?.['lola-5760']||!config.maps?.['lroc-4096'])throw Error('没有随包提供两张 LRO 地图');
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>config.maps[/\/([^/]+)\.webp$/.exec(url)?.[1]]||url);
  // Keep the game's loader untouched. Redirect only this instance's two URLs.
  class LocalTextureLoader extends T.TextureLoader {constructor(){super(manager);}}
  return createGalleryMoon({...T,TextureLoader:LocalTextureLoader},1);
}
function start() {
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.autoClear=false;
  renderer.setClearColor(0x020306);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{
    failed=true;error('着色器编译失败。'+gl.getShaderInfoLog(vs)+gl.getShaderInfoLog(fs));updateStatus();
  };
  canvas.addEventListener('webglcontextlost',()=>{failed=true;error('图形上下文中断，请重新打开页面。');updateStatus();});
  events();labels();
  bake().then(async data=>{
    const surfaces=fromBake(T,data);
    performance.mark('procedural-ready');
    compiling=true;
    updateStatus();
    await Promise.all(surfaces.map(async (mesh,i)=>{
      await compile(mesh,i);
      syncReferenceColor();
      updateStatus();request();
    }));
  }).catch(e=>{bakeFailed=true;error('生成程序地形失败。'+e.message);}).finally(labels);
  reference().then(async mesh=>{
    await compile(mesh,2);
    syncReferenceColor();
    performance.mark('reference-ready');
  }).catch(e=>{atlasFailed=true;error('展厅参照不可用。'+e.message);}).finally(labels);
}
try{start();}catch(e){failed=true;error('需要启用 WebGL 2。'+e.message);updateStatus();}
