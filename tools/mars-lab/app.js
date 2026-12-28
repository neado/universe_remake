import * as T from 'three';
import { createMarsShowcase } from '../../src/scene/mars-showcase.js';
import { makeSurface, impact } from './reference.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = stage.querySelector('canvas'), photo = $('photo').querySelector('img');
const narrow = matchMedia('(max-width:800px)');
const sites = {
  '全球':[-86,-5,1], '奥林帕斯山':[-133.8,18.65,5.2], '水手谷':[-69,-10,3.3],
  '希腊盆地':[70,-42,2.35], '盖尔坑':[137.4,-5.4,12], '北极':[0,89.99,2.8],
  '模拟撞击':impact, '背面':[94,5,1], '南极':[180,-89.99,2.8], '180° 经线':[180,0,2.3],
};
const lights = [[.74,.31,.65],[.08,.06,1],[-.96,.19,.18],[-.68,.46,.57]].map(x=>new T.Vector3(...x).normalize());
const state = {
  view:MARS_PURE||narrow.matches?'b':'all', lon:-86,lat:-5,zoom:1,site:'全球',spin:false,
  pureOnly:MARS_PURE,
  frames:0, milestones:{module:performance.now()}, ready:false,
};
window.marsLab = state;
const mark = key => state.milestones[key] ??= Math.round(performance.now());
const clamp = T.MathUtils.clamp;
const wrap = n => T.MathUtils.euclideanModulo(n+180,360)-180;
const pose = new T.Quaternion(), inverse = new T.Quaternion();
const camera = new T.PerspectiveCamera(6,1,.1,80);
camera.position.z = 1.075/Math.sin(Math.PI/60);
const current = new T.Scene(), experiment = new T.Scene();
let renderer, model, surface, frame=0, last=0, dem, rate=1;
const pic = {scale:1, x:0, y:0};
const point = (n,plus,minus) => Math.abs(n).toFixed(2)+'°'+(n<0?minus:plus);
function readout() {
  $('readout').textContent = point(state.lat,'N','S')+'   '+point(state.lon,'E','W');
  if(dem && ['c','bc','all'].includes(state.view)){
    const i = 2*(Math.min(2879,Math.floor((90-state.lat)*16))*5760+Math.floor((state.lon+360)%360*16));
    $('readout').textContent += '   MOLA '+(dem[i]*256+dem[i+1]-10000).toLocaleString('en-US')+' m';
  }
  $('scale').value=state.zoom.toFixed(1)+'×';
  $('zoom').value=Math.log(state.zoom)/Math.log(26)*100;
}
function modeUI(){
  const view=state.view;
  const bName = ['实测 + 模拟撞击','程序地形 · Viking 校色','纯程序地形'][+$('source').value];
  const titles = {a:'游戏原版', b:bName, c:'Viking · MOLA 高程', hi:'HiRISE 增强 RGB'};
  const keys = view==='all'?['a','b','c']:view==='bc'?['b','c']:view==='hi'?['b','hi']:[view];
  stage.dataset.view=view;
  // The two usable surfaces fill the stage until A has actually compiled.
  if(!model && view==='all') keys.shift();
  if(!MARS_PURE){
    document.querySelector('button[data-view="a"]').disabled=!model;
    document.querySelector('button[data-view="all"]').textContent=model?'三联':'三联准备中';
  }
  $('save').disabled=!surface;
  $('labels').replaceChildren(...keys.map(k=>{
    const el=document.createElement('div');
    el.className='label';
    const badge=MARS_PURE?'04':k==='hi'?'MRO':k.toUpperCase();
    el.innerHTML='<div class="tag"><span class="key">'+badge+'</span>'+(MARS_PURE?(state.site||'自由观测'):titles[k])+'</div>';
    return el;
  }));
  $('photo').hidden=view!=='hi';
  $('split').hidden=$('divider').hidden=view!=='bc';
  $('divider').style.left=$('split').value+'%';
  $('level').value=$('strength').value+'%';
  $('spin').textContent=state.spin?'暂停':'自转';
  $('spin').setAttribute('aria-pressed',state.spin);
  document.querySelectorAll('button[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
  document.querySelectorAll('#sites button').forEach(b=>b.setAttribute('aria-pressed',state.site===b.textContent));
  $('mode').disabled=view==='a';
  $('strength').disabled=$('source').disabled=$('ejecta').disabled=!keys.includes('b');
  $('light').disabled=view!=='all' && view!=='a' && $('mode').value==='1';
  $('note').textContent = view==='all' && !model ? 'B 和 C 可以先旋转、缩放与对照，A 正在编译游戏原版材质。':
    view==='hi'?'B 在取景区放大模拟撞击，仅对比形态。HiRISE 中央为增强彩色条带，两侧为灰度影像。两幅图可分别拖动和缩放。':
    view==='a'?'A 沿用游戏的合成地貌与原版材质。坐标只表示视角，无法按地名核对位置。':
    MARS_PURE && $('mode').value==='2'?'合成高程由低到高依次为深蓝、青绿、橙红和白色。高度为程序推演值。':
    $('mode').value==='2'?'高程由低到高依次为深蓝、青绿、橙红和白色。仅 MOLA 有实测海拔，读数为画面中心所在网格。':
    view==='b' && $('source').value==='2'?(state.site==='模拟撞击'?'调节模拟强度与喷出物明暗，比较坑壁、放射纹与远处的次生坑。':'地表颜色与高程由程序生成。选择「模拟撞击」观察近处的喷出物毯和远处的断续射线。'):
    view==='c'?'C 使用 Viking 全球拼图与 MOLA 米制地形。光照和坡度增强用于辨认起伏，读数取自中心网格。':
    state.site==='模拟撞击'?'B 的撞击为模拟。拖动强度观察坑壁、喷出物毯和远处的次生坑。C 保留原始地形。':
    'A 保留游戏原版。B 可切换地形来源，选择「模拟撞击」查看程序放射纹。C 使用 Viking 色图和 MOLA 高程。';
  readout();
  schedule();
}
function draw(now){
  frame=0;
  if(!renderer || !surface) return;
  if(state.spin){
    state.lon=wrap(state.lon+Math.min(60,now-last)*.009/state.zoom);
    readout();
  }
  last=now;
  pose.setFromEuler(new T.Euler(state.lat*Math.PI/180,-state.lon*Math.PI/180,0,'XYZ'));
  inverse.copy(pose).invert();
  const sun=lights[+$('light').value];
  const w=stage.clientWidth, h=stage.clientHeight;
  if(!w || !h) return;
  if(canvas.width!==Math.floor(w*rate)||canvas.height!==Math.floor(h*rate)) renderer.setSize(w,h,false);
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  function panel(which,x,y,width,height,clipX=x,clipW=width) {
    if(clipW<1) return;
    camera.aspect=width/height;
    camera.zoom=state.zoom*Math.min(1,camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setViewport(x,h-y-height,width,height);
    renderer.setScissor(clipX,h-y-height,clipW,height);
    if(which==='a'){
      if(!model) return;
      model.quaternion.copy(pose);
      model.material.uniforms.uLight.value.copy(sun);
      for(const child of model.children) child.material?.uniforms?.uSunWorldPos?.value.copy(sun).multiplyScalar(250);
      renderer.render(current,camera);
    }else{
      const u=surface.material.uniforms;
      const b=which==='b';
      u.sun.value.copy(sun).applyQuaternion(inverse);
      u.amount.value=b?+$('strength').value/100:0;
      u.darkRays.value=$('ejecta').value==='1';
      u.source.value=b?+$('source').value:0;
      u.mode.value=+$('mode').value;
      surface.quaternion.copy(pose);
      renderer.render(experiment,camera);
    }
  }
  if(state.view==='bc'){
    const x=Math.round(w*+$('split').value/100);
    panel('b',0,0,w,h,0,x);panel('c',0,0,w,h,x,w-x);
  }else{
    const panes=state.view==='all'?(model?['a','b','c']:['b','c']):state.view==='hi'?['b','hi']:[state.view];
    panes.forEach((key,i)=>{
      if(key==='hi') return;
      const vertical=narrow.matches;
      const size=vertical?h:w;
      const start=Math.round(i*size/panes.length), len=Math.round((i+1)*size/panes.length)-start;
      panel(key,vertical?0:start,vertical?start:0,vertical?w:len,vertical?len:h);
    });
  }
  renderer.setScissorTest(false);
  state.frames++;
  mark('firstDraw');
  if(state.spin) schedule();
}
function schedule(){if (!frame && surface) frame=requestAnimationFrame(draw);}
function photoTransform(){
  const pw=$('photo').clientWidth, ph=$('photo').clientHeight;
  pic.scale=clamp(pic.scale,1,18);
  const visibleWidth=Math.min(pw,ph*2048/3661)*pic.scale;
  const visibleHeight=Math.min(ph,pw*3661/2048)*pic.scale;
  const maxX=Math.max(0,(visibleWidth-pw)/2), maxY=Math.max(0,(visibleHeight-ph)/2);
  pic.x=clamp(pic.x,-maxX,maxX);
  pic.y=clamp(pic.y,-maxY,maxY);
  photo.style.transform='translate('+pic.x+'px,'+pic.y+'px) scale('+pic.scale+')';
}
function position(name){
  [state.lon,state.lat,state.zoom]=sites[name];
  state.spin=false;
  state.site=name;
  modeUI();
}
function view(key){
  state.view=key;
  if(key==='hi'){
    $('mode').value=0;
    $('source').value=2;
    $('ejecta').value=1;
    $('light').value=3;
    $('strength').value=100;
    position('模拟撞击');
    // HiRISE merged browse includes a central color strip over a monochrome
    // swath. Centre the impact instead of showing it as a dot on the full strip.
    const height=Math.min($('photo').clientHeight,$('photo').clientWidth*3661/2048);
    Object.assign(pic,{scale:4.2,x:height*.038*4.2,y:0});
    photoTransform();
  }else modeUI();
}
function reset(){
  $('source').value=MARS_PURE?2:1;
  $('strength').value=100;
  $('split').value=50;
  $('mode').value=$('light').value=$('ejecta').value=0;
  if(state.view==='hi') view('hi'); else position('全球');
}
function orbit(dx,dy){
  const size=Math.min(stage.clientWidth,stage.clientHeight)/2;
  state.lon=wrap(state.lon-dx*60/(size*state.zoom));
  state.lat=clamp(state.lat+dy*60/(size*state.zoom),-89.99,89.99);
  if(state.spin || state.site){state.site='';state.spin=false;modeUI();}
  readout();schedule();
}
function magnify(value,image){
  if(image){
    const next=clamp(value,1,18);
    pic.x*=next/pic.scale;pic.y*=next/pic.scale;pic.scale=next;
    photoTransform();
  }else{state.zoom=clamp(value,1,26);readout();schedule();}
}
function overPhoto(e){
  const r=$('photo').getBoundingClientRect();
  return state.view==='hi' && e.clientX>=r.left && e.clientY>=r.top;
}
function bind(){
  for(const name of Object.keys(sites)){
    const b=document.createElement('button');b.textContent=name;
    b.onclick=()=>{
      if(state.view==='hi' && name!=='模拟撞击') state.view='b';
      if(name==='模拟撞击' && ['a','c'].includes(state.view)) state.view='b';
      if(state.view==='a' && !['全球','背面'].includes(name)) state.view='c';
      position(name);
    };
    $('sites').append(b);
  }
  for(const b of document.querySelectorAll('button[data-view]')) b.onclick=()=>view(b.dataset.view);
  for(const id of ['source','light','mode','strength','split','ejecta']) $(id).oninput=modeUI;
  $('zoom').oninput=()=>magnify(26**(+$('zoom').value/100),false);
  $('reset').onclick=reset;
  $('spin').onclick=()=>{state.spin=!state.spin;state.site='';modeUI();};
  window.addEventListener('keydown',e=>{if(!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='r')reset();});
  const contacts=new Map();
  const distance=()=>{
    const [a,b]=contacts.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  };
  stage.onpointerdown=e=>{
    if(e.target===$('split')||e.target===$('scrollRail')||e.button!==0) return;
    stage.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,image:overPhoto(e)});
  };
  stage.onpointermove=e=>{
    const p=contacts.get(e.pointerId);
    if(!p)return;
    const two=contacts.size===2;
    const old=two?distance():1;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(two){
      if([...contacts.values()].every(c=>c.image===p.image))magnify((p.image?pic.scale:state.zoom)*distance()/old,p.image);
    }else if(p.image){pic.x+=dx;pic.y+=dy;photoTransform();}
    else orbit(dx,dy);
  };
  stage.onpointercancel=stage.onpointerup=stage.onlostpointercapture=e=>contacts.delete(e.pointerId);
  stage.addEventListener('wheel',e=>{
    if(e.target===$('split')) return;
    e.preventDefault();
    const image=overPhoto(e);
    magnify((image?pic.scale:state.zoom)*Math.exp(-e.deltaY*.0015),image);
  },{passive:false});
  $('save').onclick=()=>{
    draw(performance.now());
    const out=document.createElement('canvas');
    out.width=canvas.width;out.height=canvas.height;
    const ctx=out.getContext('2d');
    ctx.fillStyle='#080a0e';ctx.fillRect(0,0,out.width,out.height);
    ctx.drawImage(canvas,0,0);
    const box=stage.getBoundingClientRect();
    ctx.scale(rate,rate);
    if(state.view==='hi'){
      const r=$('photo').getBoundingClientRect();
      ctx.save();ctx.beginPath();ctx.rect(r.x-box.x,r.y-box.y,r.width,r.height);ctx.clip();
      const sc=Math.min(r.width/photo.naturalWidth,r.height/photo.naturalHeight)*pic.scale;
      const w=photo.naturalWidth*sc,h=photo.naturalHeight*sc;
      ctx.drawImage(photo,r.x-box.x+(r.width-w)/2+pic.x,r.y-box.y+(r.height-h)/2+pic.y,w,h);
      ctx.fillStyle='white';ctx.font='11px sans-serif';
      ctx.fillText('ESP_018352_1805 · NASA/JPL-Caltech/UArizona',r.x-box.x+10,r.bottom-box.y-10);
      ctx.restore();
    }
    for(const tag of document.querySelectorAll('.tag')){
      const r=tag.getBoundingClientRect();
      ctx.fillStyle='#101117df';ctx.fillRect(r.x-box.x,r.y-box.y,r.width+8,r.height);
      ctx.fillStyle='#ffc59e';ctx.font='13px sans-serif';
      ctx.fillText(tag.firstChild.textContent+'  '+tag.lastChild.textContent,r.x-box.x+6,r.y-box.y+20);
    }
    out.toBlob(blob=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Mars-'+state.view+'.png';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    });
  };
  new ResizeObserver(()=>{schedule();photoTransform();}).observe(stage);
}
function payload(id){
  const node=$(id), data=node.textContent;
  node.remove();
  return data;
}
async function inflate(id){
  const coded=payload(id);
  const binary=Uint8Array.fromBase64 ? Uint8Array.fromBase64(coded) : Uint8Array.from(atob(coded),c=>c.charCodeAt(0));
  const stream=new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function decodeTerrain(){
  const bytes=await inflate('terrain');
  const pixels=4096*2048;
  if(bytes.length!==pixels*3)throw Error('程序地形数据不完整');
  const data=new Uint8Array(pixels*4);
  let level=0,tone=0;
  for(let i=0;i<pixels;i++){
    level+=((bytes[pixels+i]<<24)>>16)+bytes[i];
    tone=(tone+bytes[2*pixels+i])&255;
    data[4*i]=level>>8;
    data[4*i+1]=level;
    data[4*i+2]=tone;
    data[4*i+3]=255;
  }
  const tex=new T.DataTexture(data,4096,2048,T.RGBAFormat);
  tex.flipY=true;
  tex.wrapS=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  mark('terrain');
  return tex;
}
async function decodeDEM(maxSize){
  const bytes=await inflate('mola');
  const count=5760*2880;
  if(bytes.length!==count*2) throw Error('高程长度错误');
  const rg=new Uint8Array(bytes.length);
  let m=10000;
  for(let i=0;i<count;i++){
    m+=((bytes[i+count]<<24)>>16)+bytes[i];
    rg[2*i]=m>>8;rg[2*i+1]=m;
  }
  dem=rg;
  const step=maxSize<5760?2:1;
  const buf=step===1?rg:new Uint8Array(count/2);
  if(step===2){
    for(let y=0,k=0;y<2880;y+=2)for(let x=0;x<5760;x+=2){
      const j=(y*5760+x)*2;
      const mean=Math.round(((rg[j]+rg[j+2]+rg[j+11520]+rg[j+11522])*256+
        rg[j+1]+rg[j+3]+rg[j+11521]+rg[j+11523])/4);
      buf[k++]=mean>>8;buf[k++]=mean;
    }
  }
  const tex=new T.DataTexture(buf,5760/step,2880/step,T.RGFormat);
  tex.flipY=true;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true;
  state.demWidth=tex.image.width;
  mark('dem');
  return tex;
}
async function start(){
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.autoClear=false;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.1;
  rate=Math.min(devicePixelRatio,2);renderer.setPixelRatio(rate);
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  state.gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const synthetic=decodeTerrain();
  const color=MARS_PURE?null:new T.TextureLoader().loadAsync('data:image/jpeg;base64,'+payload('viking'));
  if(!MARS_PURE)photo.src='data:image/jpeg;base64,'+payload('hirise');
  const photoReady=MARS_PURE?null:photo.decode();
  const elevation=MARS_PURE?null:decodeDEM(renderer.capabilities.maxTextureSize);
  bind();modeUI();mark('controlsBound');mark('bakeStart');
  const baseline=MARS_PURE?null:createMarsShowcase(T,1);
  mark('bakeEnd');
  const [map,terrain,generated]=await Promise.all([color,elevation,synthetic]);
  if(map){
    map.wrapS=T.RepeatWrapping;
    map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  surface=makeSurface(map,terrain,generated);
  experiment.add(surface);
  await renderer.compileAsync(experiment,camera);
  modeUI();draw(performance.now());
  $('loading').hidden=true;
  state.interactive=true;
  if(MARS_PURE){
    state.ready=true;mark('completeDraw');
    return;
  }
  // Keep both georeferenced panels usable while the larger baseline compiles.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  current.add(baseline);
  mark('baselineCompile');
  await Promise.all([renderer.compileAsync(current,camera),photoReady]);
  model=baseline;
  modeUI();draw(performance.now());
  state.ready=true;mark('completeDraw');
}
start().catch(e=>{$('loading').hidden=false;$('loading').textContent='加载失败 · '+e.message;console.error(e);});
