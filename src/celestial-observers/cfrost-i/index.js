import { createObservationShell } from '../_shared/shell.js';
import { MODEL, MODES, BEAMS, DEPTHS, echoSample } from './model.js';
import { drawSurface, drawRadargram, beamPct, timePct } from './render.js';

export const TAURUS_SOURCES=Object.freeze({
  galileo:'https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/3d-view-of-double-ridges-on-europa/',
  icebridge:'https://www.nature.com/articles/s41467-022-29458-3',
  reason:'https://science.nasa.gov/mission/europa-clipper/spacecraft-instruments-reason/',
});
export const TAURUS_BOUNDARY='Taurus I 是虚构冰卫星，不是蟹状星云 M1。双脊、冰下界面与回波是模型示意，不是这颗卫星或木卫二的雷达实测。';
export const isTaurusIOrbit=(system,id)=>system==='crab-nebula'&&id==='cfrost-i';
const fmt=x=>x.toFixed(2);
const actions=(options,key)=>options.map(([v,label])=>`<button type="button" data-taurus-${key}="${v}">${label}</button>`).join('');

function render({dialog,body,heading,eyebrow}){
  dialog.style.setProperty('--observation-width','970px');
  dialog.style.setProperty('--observation-accent','#9bddee');
  dialog.style.setProperty('--observation-bg','#182639');
  eyebrow.textContent='TAURUS I / 虚构冰卫星';
  heading.textContent='同一对冰脊，冰下会有回波吗？';
  body.classList.add('taurus-radar');
  body.innerHTML=`
    <p class="taurus-boundary" data-taurus-boundary>${TAURUS_BOUNDARY}</p>
    <div class="taurus-deck">
      <section aria-label="当地双脊俯视">
        <div class="tau-cap"><span>01 / 双脊形貌（模型俯视）</span><span>表面保持不变</span></div>
        <div class="tau-img">
          <canvas width="600" height="244" data-taurus-surface role="img" aria-label="冰面上两座狭长亮脊，中间有暗色沟槽"></canvas>
          <i class="tau-axis" aria-hidden="true"><b>剖线</b></i>
          <i class="tau-cursor" data-taurus-cursor aria-hidden="true"></i>
          <i class="tau-dot" data-taurus-surface-dot aria-hidden="true"></i>
        </div>
        <div class="tau-extent"><span>−2.5 km</span><span>横跨双脊</span><span>+2.5 km</span></div>
      </section>
      <section aria-label="沿同一剖线的模拟雷达回波">
        <div class="tau-cap"><span>02 / 模拟雷达剖面</span><span>以表面回波为 0</span></div>
        <div class="tau-img">
          <canvas width="600" height="244" data-taurus-radar role="img" aria-label="垂直轴表示回波延迟的模型雷达剖面"></canvas>
          <i class="tau-cursor" data-taurus-cursor aria-hidden="true"></i>
          <i class="tau-dot" data-taurus-radar-dot aria-hidden="true"></i>
          <span class="tau-time-top" aria-hidden="true">0 μs</span><span class="tau-time-bottom" aria-hidden="true">10 μs</span>
        </div>
        <div class="tau-extent"><span>银白：表面</span><span>粉色：假设界面回波</span><span>非校准色</span></div>
      </section>
    </div>
    <div class="taurus-controls">
      <label>移动波束 <input type="range" data-taurus-x min="-2.5" max="2.5" step=".05" value="0"></label>
      <div role="group" aria-label="选择波束位置">${actions(BEAMS,'beam')}</div>
      <label>界面中心深度 <input type="range" data-taurus-depth min="${MODEL.depthLo}" max="${MODEL.depthHi}" step=".01" value="${MODEL.depth0}"></label>
      <div role="group" aria-label="比较界面深度">${actions(DEPTHS.map(v=>[v,fmt(v)+' km']),'set-depth')}</div>
    </div>
    <div class="taurus-modes" role="group" aria-label="设置假想介电反差">${actions(MODES,'mode')}</div>
    <output data-taurus-output aria-live="polite"></output>
    <footer>
      <p><strong>真实参照。</strong> 伽利略号拍到木卫二双冰脊；格陵兰同类地貌有机载雷达资料支持浅层水这一机制。形貌相似不等于冰下结构相同。</p>
      <p>只模拟均匀冰内的往返延时（τ = 2d/v）和理想界面反射，不含散射、衰减或仪器。出现回波不等于测到了液态水。</p>
      <div><a href="${TAURUS_SOURCES.galileo}" target="_blank" rel="noopener noreferrer">NASA / 伽利略双脊</a>
      <a href="${TAURUS_SOURCES.icebridge}" target="_blank" rel="noopener noreferrer">Culberg 等 / 格陵兰实测</a>
      <a href="${TAURUS_SOURCES.reason}" target="_blank" rel="noopener noreferrer">NASA / REASON 往返延时</a></div>
    </footer>`;
  const $=s=>body.querySelector(s), x=$('[data-taurus-x]'), depth=$('[data-taurus-depth]');
  const surface=$('[data-taurus-surface]').getContext('2d'), radar=$('[data-taurus-radar]').getContext('2d');
  const cOut=$('[data-taurus-output]'), trace=$('[data-taurus-radar-dot]');
  if(!surface||!radar)return;
  let mode='strong', rasterKey='';
  function redraw(){
    const s=echoSample({x:Number(x.value),depth:Number(depth.value),mode});
    const nextKey=s.depth+' '+s.mode;
    if(nextKey!==rasterKey){drawRadargram(radar,s.depth,s.mode);rasterKey=nextKey;}
    const p=beamPct(s.x)+'%';
    for(const cursor of body.querySelectorAll('[data-taurus-cursor]'))cursor.style.left=p;
    $('[data-taurus-surface-dot]').style.left=p;
    trace.hidden=s.t===null;
    if(s.t!==null){trace.style.left=p;trace.style.top=timePct(s.t)+'%';}
    const pos=fmt(s.x)+' km';
    const echo=s.t!==null ? '额外延时 '+fmt(s.t)+' μs　/　局部深度 '+fmt(s.localDepth)+' km　/　理想反射 '+(100*s.power).toFixed(1)+'%'
      : (s.inside?'没有设定反射界面':'波束离开假设界面')+'，模型只剩表面回波';
    cOut.textContent='波束 '+pos+'　/　'+echo;
    x.setAttribute('aria-valuetext',pos);depth.setAttribute('aria-valuetext',fmt(s.depth)+' km');
    radar.canvas.setAttribute('aria-label','模拟雷达剖面；'+echo);
    for(const ctrl of body.querySelectorAll('[data-taurus-beam]'))
      ctrl.setAttribute('aria-pressed',String(Math.abs(Number(ctrl.dataset.taurusBeam)-s.x)<.0001));
    for(const ctrl of body.querySelectorAll('[data-taurus-set-depth]'))
      ctrl.setAttribute('aria-pressed',String(Math.abs(Number(ctrl.dataset.taurusSetDepth)-s.depth)<.0001));
    for(const ctrl of body.querySelectorAll('[data-taurus-mode]'))
      ctrl.setAttribute('aria-pressed',String(ctrl.dataset.taurusMode===s.mode));
  }
  for(const btn of body.querySelectorAll('[data-taurus-mode]'))
    btn.addEventListener('click',()=>{mode=btn.dataset.taurusMode;redraw();});
  for(const btn of body.querySelectorAll('[data-taurus-beam]'))
    btn.addEventListener('click',()=>{x.value=btn.dataset.taurusBeam;redraw();});
  for(const btn of body.querySelectorAll('[data-taurus-set-depth]'))
    btn.addEventListener('click',()=>{depth.value=btn.dataset.taurusSetDepth;redraw();});
  x.addEventListener('input',redraw);depth.addEventListener('input',redraw);
  for(const canvas of [surface.canvas,radar.canvas])canvas.addEventListener('pointerdown',e=>{
    const box=canvas.getBoundingClientRect();
    x.value=(MODEL.lo+(MODEL.hi-MODEL.lo)*(e.clientX-box.left)/box.width).toFixed(2);
    redraw();
  });
  drawSurface(surface);redraw();
}

export const syncTaurusIObservation=createObservationShell({
  id:'cfrost-i',label:'Taurus I · 双脊雷达',matches:isTaurusIOrbit,render,
});
