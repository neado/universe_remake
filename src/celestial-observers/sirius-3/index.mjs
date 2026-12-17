import {createRenderer} from './scene.mjs';
import {styles} from './styles.mjs';

export const observerId = 'sirius-3';
export const routes = Object.freeze(['atlas-orbit:sirius-3']);

const views = [
  ['宽环','冰尘之冠','拉近视野，沿云顶的风眼追踪急流。',1.58,.305,6.5,1.87,.061,.044,.325],
  ['掠面','薄如刀锋','沿环面掠过，观察稠密环带在低仰角下逐渐合拢。',1.91,.026,4.12,1.31,.042,.055,-.156],
  ['极冠','北极旋流','从上方俯看环缝、极光和主环上的行星本影。',1.2,1.27,4.96,1.21,.24,.092,.465],
  ['云眼','风暴流场','靠近云顶，追踪环形风眼和两侧的剪切细丝。',1.98,.26,2.73,2.16,.13,-.13,-.4],
  ['晨昏','暮光弧线','沿晨昏线观察云顶切入暗面时的大气辉光。',.61,.43,3.99,1.36,.18,.034,-.51],
  ['背光','星芒掠影','从行星背后看向光源，寻找逆光中显出的薄尘环。',-.153,-.253,5.0,1.24,.055,.063,.19],
  ['环影','阴影刻度','从南半球看环带投下的阴影。细窄亮线来自透光环缝。',2.76,-.41,3.60,1.64,.15,.11,.175],
  ['外缘','冰屑海岸','斜掠外环，查看从前景伸入远方的细环和间隙。',1.2,.094,2.81,.918,.49,.095,.29],
].map(([title,index,detail,yaw,pitch,distance,focal,dx,dy,roll])=>({title,index,detail,yaw,pitch,distance,focal,dx,dy,roll}));

const names=['WIDE RINGS','ON THE EDGE','POLAR SURVEY','STORM EYE','TERMINATOR','ECLIPSE','RING SHADOW','OUTER ARC'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const degrees=a=>Math.round(a*180/Math.PI);
const padded=(x,count=2)=>String(x).padStart(count,'0');
const graphic=(path,box='0 0 24 24')=>`<svg viewBox="${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55">${path}</svg>`;
const symbol={
  world:graphic('<g transform="rotate(-26 17 17)"><circle cx="17" cy="17" r="11.3"/><path d="M6 14Q0 15 0 17C0 22 34 22 34 17Q34 15 28 14"/><path d="M11 17Q19 12 25 16" opacity=".55"/></g>','-1 -1 36 36'),
  exit:graphic('<path d="M11 5H4v14h7M8 12h13m-5-5 5 5-5 5"/>'),
  crossing:graphic('<ellipse cx="12" cy="12" rx="10" ry="3.2"/><path d="M12 3v18m-3-3 3 3 3-3"/>'),
  orbit:graphic('<circle cx="12" cy="12" r="4.3"/><path d="M10 7C4 10 1 15 2 17s9 1 14-2 7-7 5-8c-1-1-2-1-4-1m2-2-2 2 2 2"/>'),
  frame:graphic('<path d="M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4"/><circle cx="12" cy="12" r="1.8"/>'),
  info:graphic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.6"/>'),
  plus:graphic('<path d="M5 12h14M12 5v14"/>'),
  minus:graphic('<path d="M5 12h14"/>')
};

export function mountObserver(host,{onExit=()=>{}}={}){
  if(!(host instanceof HTMLElement)||typeof onExit!=='function') throw new TypeError('Sirius III needs an HTMLElement and an exit callback');
  const root=document.createElement('div');
  root.className='s3-root';
  const frame=root.attachShadow({mode:'open'});
  frame.innerHTML=`
    <style>${styles}</style>
    <section class="studio" aria-label="天狼星 III 轨道观测器">
      <div class="stage" tabindex="0" aria-label="轨道成像。方向键调整相机，Home 重置。">
        <canvas aria-label="合成的蓝色气态巨行星及颗粒环" role="img"></canvas>
      </div>
      <div class="shade" aria-hidden="true"></div>
      <header>
        <div class="identity">${symbol.world}
          <span class="word">ATLAS DRIFT</span>
          <span class="body">天狼星 III</span>
          <span class="status">虚构天体</span>
        </div>
        <div class="top">
          <button class="info" aria-label="观测说明" type="button" aria-expanded="false" aria-controls="guide">${symbol.info}<span>观测说明</span></button>
          <button class="clean" type="button" aria-pressed="false" title="纯净视野 · H" aria-label="纯净视野">${symbol.frame}</button>
          <button class="exit" aria-label="退出观测" type="button">${symbol.exit}<span>退出观测</span></button>
        </div>
      </header>
      <aside id="guide" hidden>
        <h2>天狼星 III <small>SIRIUS III</small></h2>
        <p><strong>实测</strong>天狼星 A 和 B 构成双星系统。</p>
        <p><strong>推演</strong>参照卡西尼号的土星环观测，计算环面的观测角度、透光和互相投影。</p>
        <p><strong>虚构</strong>本行星、66,000 公里半径、云层、极光、环带、尘粒尺度和视点皆为游戏创作，并非天文照片。</p>
        <hr>
        <p>拖动或方向键转向，滚轮或 ± 变焦。按数字 1–8 切换视点，Home 复位，H 隐藏界面，Esc 退出。</p>
      </aside>
      <div class="legend">
        <div class="serial"><b></b><i></i><span></span></div>
        <h1 data-title></h1>
        <p data-detail></p>
      </div>
      <div class="navigation">
        <div class="telemetry" data-angles></div>
        <div class="buttons">
          <button type="button" class="orbit" aria-pressed="false">${symbol.orbit}<span>自动环绕</span></button>
          <button type="button" class="cross">${symbol.crossing}<span>穿越环面</span></button>
          <button type="button" class="ring-shadow" aria-pressed="true" title="在同一机位开关行星盘面上的环影；可见环不变">盘面环影</button>
          <div class="zoom">
            <button type="button" aria-label="缩小" data-zoom="-1">${symbol.minus}</button>
            <button type="button" aria-label="重置视野" title="重置视野 · Home" class="reset">1.0×</button>
            <button type="button" aria-label="放大" data-zoom="1">${symbol.plus}</button>
          </div>
        </div>
      </div>
      <nav class="actions" aria-label="观测视角">
        ${views.map((v,i)=>`<button type="button" data-view="${i}" aria-pressed="false"><span>${padded(i+1)}</span>${v.title}</button>`).join('')}
      </nav>
      <span class="error" role="alert" hidden></span>
    </section>`;
  const $=s=>frame.querySelector(s);
  const buttons=[...frame.querySelectorAll('[data-view]')];
  const stage=$('.stage'), canvas=$('canvas'), error=$('.error'), panel=$('#guide');
  host.append(root);
  const controller=new AbortController();
  const {signal}=controller;
  function handleError(message){
    error.textContent=message;error.hidden=false;root.dataset.rendered='error';
  }
  let renderer,resize,raf=0,destroyed=false,pointer;
  let current=0,yaw=0,pitch=0,magnification=1,playing=false,transit=null,prev=0;
  let lowResUntil=0,hide=false,refine=0,applyRingShadow=true;
  function guide(open){
    panel.hidden=!open;
    $('.info').setAttribute('aria-expanded',String(open));
  }
  function clean(){
    hide=!hide;
    guide(false);
    $('.studio').classList.toggle('pure',hide);
    $('.clean').setAttribute('aria-pressed',String(hide));
    stage.focus({preventScroll:true});
  }
  function draw(now){
    raf=0;
    if(destroyed||!renderer)return;
    const v=views[current];
    const dt=prev?Math.min(.15,(now-prev)/1000):0;
    prev=now;
    if(playing)yaw+=.18*dt;
    if(transit){
      const f=clamp((now-transit.start)/2200,0,1);
      pitch=transit.from+(transit.to-transit.from)*f*f*(3-2*f);
      if(f===1)cancelTransit();
    }
    const ratio=stage.clientWidth/Math.max(1,stage.clientHeight);
    const fit=clamp(ratio/1.58,.46,1);
    const yawText=padded((degrees(yaw)%360+360)%360,3);
    const pitchText=(pitch<0?'−':'+')+padded(Math.abs(degrees(pitch)));
    $('[data-angles]').textContent=`方位  ${yawText}°   /   仰角  ${pitchText}°`;
    $('.reset').textContent=magnification.toFixed(1)+'×';
    root.dataset.hemisphere=pitch<0?'south':'north';
    const moving=Boolean(playing||transit);
    const draft=moving||now<lowResUntil;
    const framePose={...v,yaw,pitch,focal:v.focal*fit*magnification,dx:v.dx*fit,dy:v.dy*fit,applyRingShadow};
    const ok=renderer.draw(framePose,draft);
    if(!ok){handleError('成像中断，请退出并重新进入。');return;}
    error.hidden=true;
    root.dataset.rendered=draft?'preview':'true';
    root.dataset.renderedRingShadow=String(applyRingShadow);
    root.dataset.renderedPose=JSON.stringify([
      framePose.yaw,framePose.pitch,framePose.distance,framePose.focal,
      framePose.dx,framePose.dy,framePose.roll ?? 0
    ]);
    if(moving)schedule();
    else if(draft){clearTimeout(refine);refine=setTimeout(()=>schedule(),Math.max(10,lowResUntil-now+10));}
  }
  $('.ring-shadow').addEventListener('click',()=>{
    auto(false);cancelTransit();
    applyRingShadow=!applyRingShadow;
    $('.ring-shadow').setAttribute('aria-pressed',String(applyRingShadow));
    schedule();
  },{signal});
  function schedule(){
    if(raf||destroyed||!renderer)return;
    root.dataset.rendered='pending';
    raf=requestAnimationFrame(draw);
  }
  function cancelTransit(){
    transit=null;
    $('.cross').disabled=false;
    $('.cross span').textContent='穿越环面';
  }
  function auto(play){
    playing=play;
    prev=0;
    $('.orbit').setAttribute('aria-pressed',String(playing));
    $('.orbit span').textContent=playing?'暂停环绕':'自动环绕';
    schedule();
  }
  function select(i){
    auto(false);cancelTransit();guide(false);
    lowResUntil=0;clearTimeout(refine);
    current=i;
    const v=views[i];
    yaw=v.yaw;pitch=v.pitch;magnification=1;
    buttons.forEach((el,k)=>el.setAttribute('aria-pressed',String(k===i)));
    $('.serial b').textContent=padded(i+1);
    $('.serial span').textContent=names[i];
    $('[data-title]').textContent=v.index;
    $('[data-detail]').textContent=v.detail;
    root.dataset.view=String(i+1);
    schedule();
  }
  function orbit(dx,dy){
    auto(false);cancelTransit();
    yaw+=dx;
    pitch=clamp(pitch+dy,-1.5,1.5);
    schedule();
  }
  function zoom(step){
    magnification=clamp(magnification*Math.exp(step),.65,2.65);
    schedule();
  }
  function destroy(){
    if(destroyed)return;
    destroyed=true;
    controller.abort();resize?.disconnect();clearTimeout(refine);
    if(raf)cancelAnimationFrame(raf);
    renderer?.destroy();
    root.remove();
  }
  function close(){if(!destroyed){destroy();onExit();}}
  const click=(s,fn)=>$(s).addEventListener('click',fn,{signal});
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i),{signal}));
  click('.exit',close);
  click('.info',()=>guide(panel.hidden));
  click('.clean',clean);
  click('.orbit',()=>auto(!playing));
  click('.reset',()=>select(current));
  click('.cross',()=>{
    auto(false);
    transit={from:pitch,to:(pitch<0?1:-1)*Math.max(Math.abs(pitch),.21),start:performance.now()};
    $('.cross').disabled=true;
    $('.cross span').textContent='穿越中…';
    stage.focus({preventScroll:true});schedule();
  });
  for(const b of frame.querySelectorAll('[data-zoom]')){
    b.addEventListener('click',()=>zoom(Number(b.dataset.zoom)*.21),{signal});
  }
  root.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const moves={ArrowLeft:[-.105,0],ArrowRight:[.105,0],ArrowUp:[0,.085],ArrowDown:[0,-.085]};
    if(e.key==='Escape'||e.key.toLowerCase()==='x'){
      if(!panel.hidden)guide(false);else close();
    }else if(e.key.toLowerCase()==='h')clean();
    else if(e.key==='Home')select(current);
    else if(/^[1-8]$/.test(e.key))select(Number(e.key)-1);
    else if(e.key==='+'||e.key==='=')zoom(.21);
    else if(e.key==='-')zoom(-.21);
    else if(Object.hasOwn(moves,e.key))orbit(...moves[e.key]);
    else return;
    e.preventDefault();e.stopPropagation();
  },{signal});
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    lowResUntil=performance.now()+160;
    zoom(clamp(-e.deltaY*.0015,-.25,.25));
  },{signal,passive:false});
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointer)return;
    guide(false);
    pointer={x:e.clientX,y:e.clientY,id:e.pointerId};
    stage.focus({preventScroll:true});
    stage.setPointerCapture(e.pointerId);
  },{signal});
  stage.addEventListener('pointermove',e=>{
    if(pointer?.id!==e.pointerId)return;
    lowResUntil=performance.now()+160;
    orbit((pointer.x-e.clientX)*.005/magnification,(e.clientY-pointer.y)*.005/magnification);
    pointer.x=e.clientX;pointer.y=e.clientY;
  },{signal});
  stage.addEventListener('lostpointercapture',()=>{pointer=null;lowResUntil=0;schedule();},{signal});
  canvas.addEventListener('webglcontextlost',()=>handleError('成像上下文已丢失，请退出并重新进入。'),{signal});
  try{
    renderer=createRenderer(canvas);
    resize=new ResizeObserver(schedule);
    resize.observe(stage);
  }catch(e){handleError(`成像不可用：${e.message}`);}
  select(0);
  stage.focus({preventScroll:true});
  return Object.freeze({destroy});
}
