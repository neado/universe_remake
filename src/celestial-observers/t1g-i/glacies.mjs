import { atlas, SITES, clamp, W, H, TAU, PI } from './ice.mjs';
import { observe } from './optics.mjs';

export { SITES };
export const GLACIES = Object.freeze({
  id:'t1g-i', name:'Glacies', parentId:'trappist-1g', route:'atlas-orbit:t1g-i',
  evidenceClass:'fictional satellite; analytical ice terrain',
});

// Coordinates are angles, in radians. Light vector is authored in camera space.
export const PASSES=Object.freeze([
  {name:'冰脊初照', description:'从晨昏线看向深辐盆地，裂谷穿过古老的环形山。',lon:-.08,lat:.13,sun:1.21,pitch:.46,zoom:1},
  {name:'裂谷低掠', description:'沿弧形裂谷越过两道抬升的脊。切换光向，比较谷底阴影。',lon:-.21,lat:-.46,sun:-1.34,pitch:.01,zoom:1,fly:true},
  {name:'蓝冠环山', description:'撞击坑缘残缺，辐射状亮纹越过北侧的起伏冰原。',lon:1.39,lat:.53,sun:-1.22,pitch:.33,zoom:2.54},
  {name:'远岸薄弦', description:'背面临近日落，环形山边缘的高处仍被照亮。',lon:2.31,lat:-.14,sun:2.02,pitch:-.36,zoom:.94},
  {name:'琉璃断带', description:'大裂谷斜穿较老的横向沟脊，交错处留下断续的暗线。',lon:-.84,lat:-.61,sun:1.19,pitch:-.21,zoom:1.28,fly:true},
  {name:'冰原地势', description:'用相对高差查看远岸盆地。深蓝表示低地，浅青表示冰原，金色表示隆起。',lon:2.67,lat:-.06,sun:.57,pitch:.23,zoom:1.96,mode:'relief'},
  {name:'晨昏交界', description:'掠射光勾出南部冰崖，冰谷退入夜色。',lon:-.94,lat:-.49,sun:-1.61,pitch:.14,zoom:1.28},
  {name:'极地远望', description:'俯瞰高纬冰壳，比较波状冰丘和冰原边缘的撞击坑。',lon:-2.08,lat:1.06,sun:-.74,pitch:.17,zoom:.89},
].map(p=>Object.freeze({mode:'visible',fly:false,...p})));

let sharedAtlas;
const wrap=x=>x-TAU*Math.floor((x+PI)/TAU);
const degrees=angle=>Math.round(angle*180/PI);

// Integrator-facing material helper. Use after observing once to reuse the
// worker result, or build the same data synchronously in a non-DOM host.
export function createGlaciesGlobe(THREE,radius,{mode='visible'}={}) {
  if(!Number.isFinite(radius)||radius<=0||!['visible','relief'].includes(mode))throw new RangeError('Invalid Glacies globe options');
  const data=sharedAtlas??=atlas();
  const color=new Uint8Array(W*H*4),height=new Uint8Array(W*H*4);
  for(let i=0;i<W*H;i++){
    const a=data[i*2]/255, h=data[i*2+1], j=i*4;
    const p=clamp((h-70)/123);
    color[j]=mode==='visible'?Math.round(255*a*a):clamp(15+Math.max(0,p-.58)*565,0,255);
    color[j+1]=mode==='visible'?72+Math.round(178*a):25+Math.round(155*p);
    color[j+2]=mode==='visible'?106+Math.round(149*a):45+Math.round(145*(1-Math.abs(p-.58)*1.71));
    color[j+3]=255;
    height[j]=height[j+1]=height[j+2]=h; height[j+3]=255;
  }
  const map=new THREE.DataTexture(color,W,H),bumpMap=new THREE.DataTexture(height,W,H);
  map.colorSpace=THREE.SRGBColorSpace;
  for(const tex of [map,bumpMap]){
    tex.flipY=true;tex.wrapS=THREE.RepeatWrapping;
    tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;
  }
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,160,96,-PI/2),
    new THREE.MeshStandardMaterial({map,bumpMap,bumpScale:.028*radius,metalness:0,roughness:.76}));
  mesh.name='glacies-ice-shell';
  mesh.userData.glacies={...GLACIES,mode};
  return mesh;
}
const frame=`
<canvas tabindex="0" aria-label="冰脊卫星虚构地貌。拖动或用方向键转动，滚轮缩放，F 隐藏界面，按退出键返回。"></canvas>
<div class="gl-hud">
<header>
 <div class="gl-id"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 26 16 4l12 22-12-6z M9 18l7-4 7 4 M2 25 30 9"/></svg><span>ATLAS DRIFT</span></div>
 <div class="gl-modes" role="group" aria-label="观测通道"><button data-mode="visible" aria-pressed="true">可见光</button><button data-mode="relief" aria-pressed="false">假色地势</button></div>
 <div class="gl-tools"><button data-frame aria-label="隐藏界面，按 F 或点画面恢复" title="隐藏界面 · F"><svg viewBox="0 0 24 24"><path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="3.5"/></svg></button><button data-exit>退出轨道<span> ↗</span></button></div>
</header>
<section class="gl-caption">
 <small>TRAPPIST-1g <span></span> 虚构卫星</small>
 <h1>Glacies</h1>
 <div class="gl-local">冰 脊 卫 星</div>
 <div class="gl-info"><b data-index>01</b> <span data-place></span></div>
 <p data-about></p>
 <div class="gl-coords" data-pose></div>
</section>
<div class="gl-light"><label>模拟光向 <output></output><input type="range" min="-170" max="170" step="1" aria-label="模拟光向"></label><button data-reset title="还原当前视角 · R">还原</button></div>
<footer>
 <div class="gl-keys"><span>拖动</span> 转向 <span>滚轮</span> 缩放 <span>M</span> 通道</div>
 <nav aria-label="观测航段"><button data-prev aria-label="上一航段">‹</button><div data-chapters></div><button data-next aria-label="下一航段">›</button></nav>
 <div class="gl-badge" data-sensor>轨道成像 · 艺术模拟</div>
</footer>
</div>
<div class="gl-boot" role="status">正在构建冰壳 · 4K</div>`;
export function mountGlaciesObserver(root,{onExit=()=>{},trigger=null,workerFactory}={}) {
  const doc=root.ownerDocument, win=doc.defaultView;
  if(!win||typeof onExit!=='function')throw new TypeError('Expected DOM root and onExit callback');
  const view=doc.createElement('section');
  view.className='glacies-instrument';
  view.setAttribute('aria-label','Glacies orbit observer');
  view.innerHTML=frame;
  root.append(view);
  const el=q=>view.querySelector(q),canvas=el('canvas'),hud=el('.gl-hud'),loader=el('.gl-boot');
  const controller=new win.AbortController();
  const listen=(node,ev,fn,opts={})=>node.addEventListener(ev,fn,{...opts,signal:controller.signal});
  const state={...PASSES[0],index:0};
  let active=true,renderer,worker,drag,raf,hqTimer,frameScale=1;
  const tabs=PASSES.map((p,i)=>{
    const node=doc.createElement('button');
    node.textContent=String(i+1).padStart(2,'0');
    node.title=p.name;
    node.setAttribute('aria-label',p.name);
    node.dataset.stop=String(i);
    listen(node,'click',()=>go(i));
    el('[data-chapters]').append(node);
    return node;
  });
  function draw(){
    raf=null;
    if(!active||!renderer)return;
    const b=view.getBoundingClientRect();
    const ratio=Math.min(win.devicePixelRatio||1,2048/Math.max(1,b.width),1600/Math.max(1,b.height))*frameScale;
    const w=Math.max(1,Math.round(b.width*ratio)),h=Math.max(1,Math.round(b.height*ratio));
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    renderer.draw(state);
    canvas.dataset.ready=frameScale===1?'true':'preview';
  }
  function refresh(live=false) {
    if(!active)return;
    canvas.dataset.ready='pending';
    if(hqTimer)win.clearTimeout(hqTimer);
    frameScale=live?.41:1;
    if(live)hqTimer=win.setTimeout(()=>refresh(),155);
    if(!raf&&renderer)raf=win.requestAnimationFrame(draw);
  }
  function update(d={},live=false) {
    Object.assign(state,d);
    state.lon=wrap(state.lon); state.lat=clamp(state.lat,-1.44,1.44);
    state.zoom=clamp(state.zoom,.72,state.fly?1.64:3.62);
    const i=state.index;
    const relief=state.mode==='relief';
    canvas.dataset.channel=state.mode;
    canvas.dataset.pose=[state.lon,state.lat,state.zoom,state.sun].map(x=>x.toFixed(3)).join('/');
    view.dataset.fly=String(state.fly);
    view.dataset.close=String(state.zoom>1.38||state.fly);
    for(const n of view.querySelectorAll('[data-mode]'))n.setAttribute('aria-pressed',String(n.dataset.mode===state.mode));
    tabs.forEach((n,j)=>n.setAttribute('aria-current',String(i===j)));
    el('[data-index]').textContent=String(i+1).padStart(2,'0');
    el('[data-place]').textContent=state.name;
    el('[data-about]').textContent=relief?'假色模型：深蓝为低地，浅青为冰原，金色为隆起。':(PASSES[i].mode==='relief'?'远岸盆地贯穿叠置的古老陨坑与年轻裂隙。':state.description);
    el('.gl-coords').textContent=Math.abs(degrees(state.lat))+'°'+(state.lat<0?'S':'N')+'   '+Math.abs(degrees(state.lon))+'°'+(state.lon<0?'W':'E')+'   /   '+state.zoom.toFixed(2)+'×';
    el('input').value=String(degrees(state.sun)); el('output').value=degrees(state.sun)+'°';
    el('[data-sensor]').textContent=(state.fly?'低空掠视':'轨道成像')+' · '+(relief?'相对高差':'艺术模拟');
    refresh(live);
  }
  function go(i){const index=(i+PASSES.length)%PASSES.length;update({...PASSES[index],index});}
  function clean(){
    hud.hidden=!hud.hidden;
    canvas.focus({preventScroll:true});
  }
  const resize=new win.ResizeObserver(()=>refresh());
  resize.observe(view);
  function destroy(){
    if(!active)return;
    active=false;
    resize.disconnect();controller.abort();
    if(raf)win.cancelAnimationFrame(raf);
    if(hqTimer)win.clearTimeout(hqTimer);
    worker?.terminate();
    drag=null;
    renderer?.dispose(); renderer=null;
    view.remove();
  }
  function exit(){
    if(!active)return;
    destroy();onExit();
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
  }
  listen(el('[data-exit]'),'click',exit);
  listen(el('[data-frame]'),'click',clean);
  listen(el('[data-next]'),'click',()=>go(state.index+1));
  listen(el('[data-prev]'),'click',()=>go(state.index-1));
  listen(el('[data-reset]'),'click',()=>go(state.index));
  listen(el('input'),'input',e=>update({sun:Number(e.target.value)*PI/180},true));
  for(const n of view.querySelectorAll('[data-mode]'))listen(n,'click',()=>update({mode:n.dataset.mode}));
  function stop(e) {
    if(e.pointerId!==drag?.id)return;
    const tapped=!drag.moved;
    drag=null;delete canvas.dataset.dragging;
    if(tapped&&hud.hidden&&e.type==='pointerup')clean();
    refresh();
  }
  listen(canvas,'pointerdown',e=>{
    if(drag||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);canvas.dataset.dragging='true';
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  });
  listen(canvas,'pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    const factor=(state.fly?.0008:.0033)/state.zoom;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<3)return;
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
    update({lon:state.lon-factor*dx,lat:state.lat+factor*dy},true);
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,ev,stop);
  listen(canvas,'wheel',e=>{e.preventDefault();update({zoom:state.zoom*Math.exp(-e.deltaY*.0013)},true);},{passive:false});
  listen(view,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;
    const key=e.key.toLowerCase();
    if(key==='escape')exit();
    else if(key==='m')update({mode:state.mode==='relief'?'visible':'relief'});
    else if(key==='f')clean();
    else if(key==='r')go(state.index);
    else if(/^[1-8]$/.test(key))go(Number(key)-1);
    else if(e.target===canvas){
      const n=(state.fly?.042:.12)/state.zoom;
      const inc={arrowleft:[-n,0],arrowright:[n,0],arrowup:[0,n],arrowdown:[0,-n]}[key];
      if(!inc)return;
      update({lon:state.lon+inc[0],lat:state.lat+inc[1]},true);
    }else return;
    e.preventDefault();e.stopPropagation();
  });
  const fail=msg=>{
    loader.hidden=false;hud.hidden=false;loader.textContent=msg;
    canvas.dataset.ready='failed';
  };
  function boot(data){
    if(!active)return;
    worker?.terminate();worker=null;
    if(!(data instanceof Uint8Array)||data.length!==W*H*2){fail('冰壳生成失败，请退出后重试。');return;}
    sharedAtlas=data;
    try{
      renderer=observe(canvas,data);loader.hidden=true;refresh();
    }catch(error){
      fail('需要 WebGL 2，请检查图形加速后重新进入。');console.error(error);
    }
  }
  listen(canvas,'webglcontextlost',e=>{e.preventDefault();renderer=null;fail('图形连接暂时中断，等待恢复…');});
  listen(canvas,'webglcontextrestored',()=>{if(sharedAtlas)boot(sharedAtlas);});
  update();
  canvas.focus({preventScroll:true});
  if(sharedAtlas)boot(sharedAtlas);
  else {
    try{
      worker=workerFactory?workerFactory():new win.Worker(new URL('./ice-worker.mjs',import.meta.url),{type:'module'});
      listen(worker,'message',e=>boot(e.data),{once:true});
      listen(worker,'error',()=>{worker?.terminate();worker=null;fail('冰壳线程不可用，请检查资源路径。');},{once:true});
    }catch{
      fail('无法启动冰壳线程，请检查资源路径。');
    }
  }
  return Object.freeze({destroy,snapshot:()=>({...state})});
}
