import {createRenderer} from './scene.mjs';
import {styles} from './styles.mjs';

export const observerId = 'sirius-3';
export const routes = Object.freeze(['atlas-orbit:sirius-3']);

const views = [
  ['总览','01 / 广角','展示行星、主环和最外层薄环。','Overview', .83,.36,8.2,1.58,0,.02],
  ['薄环','02 / 掠环截面','低仰角压缩环面；三处低密度带仍与维修航道无关。','Grazing plane', 1.55,.023,6.35,1.12,-.025,0],
  ['极区','03 / 高纬观测','拉高视线，分辨极冠、云带纹理与环的径向条带。','Polar survey', .57,1.05,6.3,1.01,.08,.02],
  ['云顶','04 / 云带近观','低纬剪切带与椭圆风暴是合成纹理，不是气象测量。','Cloud transect', 1.88,.13,3.05,1.27,-.09,-.032],
  ['晨昏','05 / 斜照晨昏线','让低角度光线明示朝向，观察大气边缘与环影。','Terminator', .085,.28,5.75,1.12,-.09,.01],
  ['夜侧','06 / 背光剪影','用背光分辨环内外层；暗面残亮为游戏曝光。','Backscatter', -.82,.40,6.2,1.10,.06,-.02],
  ['环影','07 / 盘面阴影','从南半面看本影穿过环带；各处明暗随遮挡改变。','Ring shadow', 2.10,-.52,5.75,1.10,-.10,.042],
  ['外缘','08 / 外环细查','偏置取景，近观外环和断续条带；不表示存在实测裂缝。','Outer annulus', 1.98,.40,5.2,1.26,.36,.033],
].map(([title,index,detail,en,yaw,pitch,distance,focal,dx,dy])=>({title,index,detail,en,yaw,pitch,distance,focal,dx,dy}));

const escapeView = (degrees) => ((degrees%360)+360)%360;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

export function mountObserver(host, { onExit = () => {} } = {}) {
  if (!(host instanceof HTMLElement)) throw new TypeError('Sirius III observer needs an HTMLElement host');
  const root = document.createElement('div');
  root.className='s3-root';
  const frame=root.attachShadow({mode:'open'});
  frame.innerHTML = `
    <style>${styles}</style>
    <section class="studio" aria-label="天狼星 III 轨道观测器">
      <header><div class="wordmark"><span class="mark" aria-hidden="true">◈</span><span>ATLAS <b>/</b> DRIFT<small>VISUAL SURVEY LAB</small></span></div>
        <div class="crumb">NEARBY / SIRIUS SYSTEM</div>
        <span class="mode"><i></i> 模拟观测</span>
      </header>
      <section class="hero"><div><div class="eyebrow">SIRIUS SYSTEM <b>/</b> ORBITAL SURVEY 03</div><h1>天狼星 III<span>SIRIUS III</span></h1><p>宽环蓝气态巨行星 <b>·</b> 游戏虚构天体</p></div>
        <div class="fact"><span>目录半径</span><strong>66,000<small> km</small></strong><span>虚构设定 · 不可着陆</span></div></section>
      <div class="stage" tabindex="0" aria-label="轨道成像。方向键调整相机，Home 重置。">
        <canvas aria-label="合成的蓝色气态巨行星及颗粒环" role="img"></canvas>
        <div class="ticks top-left" aria-hidden="true"></div><div class="ticks top-right" aria-hidden="true"></div>
        <div class="ticks bottom-left" aria-hidden="true"></div><div class="ticks bottom-right" aria-hidden="true"></div>
        <div class="scope" aria-hidden="true"><i></i> SYNTHETIC / VIS</div>
        <div class="heading"><span data-index></span><strong data-english></strong></div>
        <div class="angles" data-angles></div>
        <span class="error" role="alert" hidden></span>
      </div>
      <div class="actions" role="group" aria-label="观测视角">
        ${views.map((v,i)=>`<button type="button" data-view="${i}" aria-pressed="false"><span>0${i+1}</span>${v.title}</button>`).join('')}
      </div>
      <div class="notes"><div><strong data-title></strong><p data-detail></p><div class="hint">拖动 / 方向键转向 · Home 重置 · Esc 退出</div></div>
        <button type="button" class="exit">退出观测 <span>ESC</span></button></div>
      <footer><span>观测事实 · Sirius A/B 是双星</span><span>模型类比 · 土星颗粒环</span><span>画面 · 非实拍 / 未按比例</span></footer>
    </section>`;
  const stage=frame.querySelector('.stage'), canvas=frame.querySelector('canvas');
  const error=frame.querySelector('.error');
  const $=s=>frame.querySelector(s);
  const buttons=[...frame.querySelectorAll('[data-view]')];
  host.append(root);
  const mountState={current:0, yawOffset:0,pitchOffset:0};
  const owner=new AbortController();
  const {signal}=owner;
  let renderer=null, resize=null, raf=0, destroyed=false, pointer=null;
  function fail(message){error.textContent=message;error.hidden=false;root.dataset.rendered='error';}
  try {renderer=createRenderer(canvas);} catch(e){fail(`成像不可用：${e.message}`);}
  function render() {
    raf=0;
    if(destroyed) return;
    const v=views[mountState.current];
    const yaw=v.yaw+mountState.yawOffset, pitch=clamp(v.pitch+mountState.pitchOffset,-1.38,1.38);
    const aspect=stage.clientWidth/Math.max(1,stage.clientHeight);
    const fit=aspect<1.38?Math.max(.68,aspect/1.38):1;
    $('[data-angles]').textContent=`AZ ${escapeView(Math.round(yaw*180/Math.PI)).toString().padStart(3,'0')}°  /  EL ${pitch<0?'−':'+'}${Math.abs(Math.round(pitch*180/Math.PI)).toString().padStart(2,'0')}°`;
    if(renderer?.draw({...v,yaw,pitch,focal:v.focal*fit,dx:v.dx*fit})) {
      error.hidden=true;
      root.dataset.rendered='true';
    }
  }
  function schedule() {if(!raf&&!destroyed)raf=requestAnimationFrame(render);}
  function view(i) {
    mountState.current=i; mountState.yawOffset=0; mountState.pitchOffset=0;
    buttons.forEach((el,k)=>el.setAttribute('aria-pressed',String(k===i)));
    const v=views[i];
    $('[data-index]').textContent=v.index;
    $('[data-english]').textContent=v.en;
    $('[data-title]').textContent=v.title;
    $('[data-detail]').textContent=v.detail;
    root.dataset.view=String(i+1);
    schedule();
  }
  function orbit(dx,dy) {
    mountState.yawOffset+=dx;
    const p=views[mountState.current].pitch;
    mountState.pitchOffset=clamp(p+mountState.pitchOffset+dy,-1.38,1.38)-p;
    schedule();
  }
  function destroy() {
    if(destroyed)return;
    destroyed=true;
    owner.abort();
    resize?.disconnect();
    if(raf)cancelAnimationFrame(raf);
    renderer?.destroy();
    root.remove();
  }
  function close(){if(!destroyed){destroy();onExit();}}
  buttons.forEach((b,i)=>b.addEventListener('click',()=>view(i),{signal}));
  $('.exit').addEventListener('click',close,{signal});
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.composedPath()[0]!==stage)return;
    const moves={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]};
    if(moves[e.key]){e.preventDefault();orbit(...moves[e.key]);}
    if(e.key==='Home'){e.preventDefault();view(mountState.current);}
  },{signal});
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer)return;
    pointer={x:e.clientX,y:e.clientY,id:e.pointerId};
    stage.focus({preventScroll:true});
    stage.setPointerCapture(e.pointerId);
  },{signal});
  stage.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    orbit((pointer.x-e.clientX)*.007,(e.clientY-pointer.y)*.007);
    pointer.x=e.clientX;pointer.y=e.clientY;
  },{signal});
  stage.addEventListener('lostpointercapture',()=>{pointer=null;},{signal});
  canvas.addEventListener('webglcontextlost',()=>{
    fail('成像上下文已丢失，请退出并重新进入观测。');
  },{signal});
  resize=new ResizeObserver(schedule);
  resize.observe(stage);
  view(0);
  stage.focus({preventScroll:true});
  return Object.freeze({destroy});
}
