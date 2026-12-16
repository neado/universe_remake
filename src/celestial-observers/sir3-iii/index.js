import { createCamera } from './optics.js';
import { styles } from './styles.js';

export const target = Object.freeze({
  id: 'sir3-iii', route: 'atlas-orbit:sir3-iii', name: 'Canis III',
  systemId: 'sirius', bodyId: 'sirius-3', moonId: 'sir3-iii',
  key: 'moon:sirius:sir3-iii', fictional: true,
});

// Positions: normalized screen x/y from lower left; radius in viewport heights.
// Body angles, lamp azimuth/phase and ring roll in degrees. Not an ephemeris.
const scenes = [
  ['宽环之下','从天狼星系望向虚构的第三颗卫星。拖动球面，寻找亮色的放射纹。',
    [ .61,.51,.354 ],[.224,.46,.152],[148,54],[-19,.32], 8,5],
  ['撞击留下的光纹','明亮的溅射物从坑缘向外铺开。拖动检查：放射纹会随地形一起转动。',
    [.60,.49,1.27],[0,0,0],[35,60],[0,.25],-20,13],
  ['日界线上的双沟','低角度光线掠过两道弧形断沟。放大观察沟底和脊顶的明暗反转。',
    [.73,.255,.762],[.2,.49,.102],[71,94],[14,.23],60,-16],
  ['双坑间的鞍部','蓝色代表相对低地，橙色代表高地。切回明暗图，沿两座环壁寻找交点。',
    [.592,.508,1.06],[0,0,0],[170,66],[0,.31],-63,-17,true],
  ['背光弯月','主光源移到轮廓后方。细看暗面，弱蓝色补光保留了高地的形状。',
    [.556,.518,.361],[0,0,0],[24,132],[0,.3],24,8],
  ['极区斜照','从北纬 61°上空俯视极区。低角度照明凸显环壁与坑底的落差。',
    [.736,.39,.679],[.178,.455,.127],[135,88],[35,.19],107,61],
  ['凌越蓝巨行星','卫星遮住宽环和云带。前后景按构图缩放，不代表实际轨道距离。',
    [.52,.477,.176],[.77,.57,.46],[147,107],[-34,.29],61,-11],
  ['远侧盆地','转到另一面。近顺光压低起伏反差，北侧一串小坑与暗色盆地同框。',
    [.563,.506,.405],[0,0,0],[9,18],[0,.29],157,-8],
];
export function station(i) {
  if (!Number.isInteger(i) || !scenes[i]) throw RangeError('Unknown Canis III station');
  const [title,note,moon,planet,light,ring,lon,lat,map=false] = scenes[i];
  return {i,title,note,moon:[...moon],planet:[...planet],light:[...light],ring:[...ring],lon,lat,zoom:1,map};
}

const wrap = n => ((n+180)%360+360)%360-180;
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
const num = n=>String(n).padStart(2,'0');
const deg = (n,pos,neg)=>Math.abs(Math.round(n))+'°'+(n<0?neg:pos);
const markup = `
  <style>${styles}</style>
  <section tabindex="-1" aria-label="Canis III 近轨观测" lang="zh-CN">
    <canvas aria-label="拖动旋转虚构卫星；滚轮缩放；左右方向键切换观察点" tabindex="0"></canvas>
    <header>
      <div class="signature"><svg viewBox="0 0 36 36" width="32" height="32" fill="none" stroke="currentColor">
        <circle cx="18" cy="18" r="11"/><ellipse cx="18" cy="18" rx="19" ry="4" transform="rotate(-32 18 18)"/>
        <circle cx="29" cy="7" r="1.8" fill="currentColor"/></svg>ATLAS DRIFT <span>/</span> <span>天狼星系</span></div>
      <div class="actions"><button data-do="info" aria-expanded="false">科学边界</button>
        <button data-do="exit" aria-label="退出观测">退出 <span>↗</span></button></div>
    </header>
    <div class="identity"><div class="slug">SIRIUS III　/　MOON 03</div>
      <h1>Canis III</h1><div class="status"><b></b>虚构卫星 · 模型推演</div>
    </div>
    <aside hidden>
      <strong>观测事实</strong><p>哈勃望远镜观测过约 8.6 光年外的天狼星双星系统，其中天狼星 B 是白矮星。</p>
      <strong>游戏设定</strong><p>宽环蓝巨行星 Sirius III、卫星 Canis III 及其全部地貌均为虚构，并非望远镜照片。</p>
      <strong>推演范围</strong><p>用撞击坑、溅射纹及方向光模拟地形起伏。高程图是相对示意；场景比例、角度和补光为美术设定。</p>
    </aside>
    <div class="readout"><div class="channel"></div><span class="angle"></span></div>
    <nav aria-label="观测工具">
      <button data-do="map" aria-pressed="false">高程</button>
      <button data-do="plus" aria-label="放大">+</button>
      <button data-do="minus" aria-label="缩小">−</button>
      <button data-do="reset">复位</button>
    </nav>
    <footer>
      <div class="caption" aria-live="polite"><div class="name"><span></span><h2></h2></div><p></p></div>
      <div class="stepper"><button data-do="prev" aria-label="上一个观察点">←</button>
        <div class="track">${scenes.map(([title],i)=>'<button data-station="'+i+'" aria-label="'+title+'"></button>').join('')}</div>
        <button data-do="next" aria-label="下一个观察点">→</button>
      </div>
    </footer>
  </section>`;

/** Mount inside a sized host. Does not attach listeners to document or own the game canvas. */
export function mountCanisIII(host, {onExit, initial=0}={}) {
  let frame = station(initial);
  const previous = host.ownerDocument.activeElement;
  const mount = host.ownerDocument.createElement('div');
  mount.dataset.observer = target.id;
  mount.style.cssText = 'width:100%;height:100%;position:relative';
  const shadow = mount.attachShadow({mode:'open'});
  shadow.innerHTML = markup;
  host.append(mount);
  const get = q => shadow.querySelector(q);
  const section = get('section'), canvas = get('canvas'), info = get('aside');
  let camera;
  try { camera = createCamera(canvas); }
  catch(err){ mount.remove(); throw err; }
  const controller = new AbortController();
  const listen = (node,name,fn,opts={}) => node.addEventListener(name,fn,{...opts,signal:controller.signal});
  let pending, dragging, closed = false, lost = false;

  function draw(){
    if (closed || lost) return;
    camera.draw(frame,dragging ? 0.56 : 1);
    get('.angle').textContent = deg(frame.lat,'N','S')+'  /  '+ deg(frame.lon,'E','W')+'　'+frame.zoom.toFixed(2)+'×';
    get('.channel').textContent = frame.map ? '相对高程  ·  低　→　高' : '模拟相位角　'+frame.light[1]+'°';
    get('[data-do="map"]').setAttribute('aria-pressed',String(frame.map));
    const guide=frame.map === scenes[frame.i][8] || (!frame.map && !scenes[frame.i][8])
      ? frame.note : frame.map
        ? '蓝色为低地，橙色为高地。对照明暗图，判断亮纹来自地势还是表面颜色。'
        : '两处坑缘在斜光下相接。对照高程图，分辨鞍部与坑底。';
    if (get('.caption p').textContent!==guide) get('.caption p').textContent=guide;
    section.dataset.map = String(frame.map);
    section.dataset.station = frame.i;
  }
  function queue(){
    cancelAnimationFrame(pending);
    pending=requestAnimationFrame(draw);
  }
  function briefing() {
    get('.name span').textContent = num(frame.i+1)+' / '+num(scenes.length);
    get('h2').textContent=frame.title;
    for(const b of shadow.querySelectorAll('.track button'))
      b.setAttribute('aria-pressed',String(Number(b.dataset.station)===frame.i));
    draw();
  }
  function toggleInfo(flag){
    info.hidden=!flag;
    get('[data-do="info"]').setAttribute('aria-expanded',String(flag));
  }
  function stop(){
    if(!dragging) return;
    const id = dragging.id;
    dragging=null;
    if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    queue();
  }
  function go(i){
    if(closed) return;
    stop();
    frame=station(i);
    toggleInfo(false);
    briefing();
  }
  function dispose(){
    if(closed)return;
    closed=true;
    controller.abort(); resize.disconnect(); stop(); cancelAnimationFrame(pending);
    camera.dispose(); mount.remove();
    if(previous?.isConnected) previous.focus({preventScroll:true});
  }
  function zoom(factor){
    frame.zoom=clamp(frame.zoom*factor,.54,2.5);
    queue();
  }
  const actions={
    exit(){dispose(); onExit?.(target);},
    info(){toggleInfo(info.hidden);},
    map(){frame.map=!frame.map; draw();},
    reset(){go(frame.i);},
    plus(){zoom(1.2);},minus(){zoom(1/1.2);},
    next(){go((frame.i+1)%scenes.length);},
    prev(){go((frame.i+scenes.length-1)%scenes.length);},
  };
  listen(section,'click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-station'))go(Number(b.dataset.station));
    else actions[b.dataset.do]?.();
  });
  listen(section,'keydown',e=>{
    e.stopPropagation();
    if(e.altKey || e.metaKey || e.ctrlKey) return;
    if(e.key==='Escape'&&!info.hidden){toggleInfo(false);return;}
    const act={ArrowLeft:'prev',ArrowRight:'next',Home:'reset',Escape:'exit','+':'plus','=':'plus','-':'minus',m:'map'}[e.key];
    if(act){e.preventDefault();actions[act]();}
  });
  listen(canvas,'wheel',e=>{e.preventDefault();e.stopPropagation();zoom(Math.exp(-clamp(e.deltaY,-160,160)*.0014));},{passive:false});
  listen(canvas,'pointerdown',e=>{
    if(dragging || e.button!==0)return;
    toggleInfo(false);
    canvas.setPointerCapture(e.pointerId);
    dragging={id:e.pointerId,x:e.clientX,y:e.clientY,lon:frame.lon,lat:frame.lat};
  });
  listen(canvas,'pointermove',e=>{
    if(dragging?.id!==e.pointerId)return;
    const f=115/(Math.max(1,canvas.clientHeight)*frame.moon[2]*frame.zoom*2);
    frame.lon=wrap(dragging.lon-(e.clientX-dragging.x)*f);
    frame.lat=clamp(dragging.lat+(e.clientY-dragging.y)*f,-88,88);
    queue();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])
    listen(canvas,name,e=>{if(dragging?.id===e.pointerId)stop();});
  listen(canvas,'blur',stop);
  listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;stop();});
  listen(canvas,'webglcontextrestored',()=>{camera=createCamera(canvas);lost=false;draw();});
  const resize = new ResizeObserver(queue);
  resize.observe(canvas);
  briefing();
  canvas.focus({preventScroll:true});
  return {go, dispose, snapshot:()=>({index:frame.i, lon:frame.lon, lat:frame.lat, zoom:frame.zoom, map:frame.map})};
}
