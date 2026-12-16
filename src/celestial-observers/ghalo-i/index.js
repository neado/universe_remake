import { createObservationShell } from '../_shared/shell.js';
import { model, tracks, sample, contactPositions, isHorizonITarget } from './model.js';
import { buildHorizonIllustration } from './illustration.js';

export const horizonISources = Object.freeze({
  geometry:'https://science.nasa.gov/moon/eclipses/',
  inclinedOrbit:'https://science.nasa.gov/svs/lunar-eclipses-and-the-moons-orbit-3/',
  observed:'https://www.jpl.nasa.gov/edu/resources/lesson-plan/watch-and-measure-a-lunar-eclipse/',
});
const css=`
#app [data-atlas-observation="ghalo-i"]{position:fixed;z-index:25;left:max(calc(env(safe-area-inset-left) + 12px),calc(50vw - 260px));top:max(68px,calc(env(safe-area-inset-top) + 64px));bottom:auto;min-height:44px;background:#142d35;color:#e7f6f2;border-color:#83b6b1}
#app:is(.hud-hidden,.warp-cinema) [data-atlas-observation="ghalo-i"]{display:none!important}
.atlas-observation-shell[data-atlas-observation-panel="ghalo-i"]{--observation-width:1000px;--observation-bg:#10202a;--observation-accent:#a9ded2;text-align:left}
.hor-overview{margin:4px 0 9px;color:#c6e1e1;font-size:13px}
.hor-deck,.hor-controls,.hor-facts{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:8px}
.hor-card{background:#0a1620;border:1px solid #3d5e66;padding:8px;border-radius:8px;margin:0;min-width:0}
.hor-card h3,.hor-facts p{margin:0}
.hor-card h3{font-size:13px;margin-bottom:4px;color:#ecf9f2}
.hor-card canvas,.hor-card svg{display:block;width:100%;height:auto}
.hor-card canvas{border-radius:5px}
.hor-card figcaption{color:#adcdd0;font-size:11px;margin-top:4px}
.hor-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:8px 0}
.hor-stats div{border-radius:7px;padding:6px 8px;background:#193440;border:1px solid #42636b;color:#c8e2e2;font-size:11px}
.hor-stats strong{display:block;font:700 17px/1.25 system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#f1edce}
.hor-controls{align-items:start}
.hor-controls section{min-width:0}
.hor-buttons{display:flex;gap:5px;flex-wrap:wrap}
.hor-buttons button{min-height:44px;font:600 12px system-ui,sans-serif}
.hor-buttons[aria-label="光源模型"]{margin-top:5px}
.hor-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;color:#deeeea;font-size:12px;font-weight:650}
.hor-row output{color:#f1d9a7;font-variant-numeric:tabular-nums}
.hor-controls input{display:block;width:100%;margin:2px 0 4px;min-height:29px;touch-action:pan-y}
.hor-status{font-size:12px;color:#ebdeb9;margin:6px 0;min-height:1.4em}
.hor-facts p{font-size:12px;padding:7px 8px;border-radius:7px;background:#1b3340;color:#d1e3e3}
.hor-facts p:first-child{border-left:2px solid #81b6ac}
.hor-facts b{color:#ecf6e8}
@media(max-width:700px){#app [data-atlas-observation="ghalo-i"]{top:max(106px,calc(env(safe-area-inset-top) + 102px))}}
@media(max-width:620px){.hor-deck,.hor-controls,.hor-facts{grid-template-columns:1fr}.hor-stats{gap:4px}.hor-stats div{padding-inline:4px}.hor-stats strong{font-size:15px}.hor-card figcaption{font-size:11px}}
`;
const stateLabel={umbra:'本影 · 无直射',penumbra:'半影 · 部分直射',clear:'未遮 · 全部直射'};
const P={x0:228,x1:482,y0:173,y1:36};
const map={x:98,y:102,k:45};
const X=x=>P.x0+(x+model.halfTrack)*(P.x1-P.x0)/(2*model.halfTrack);
const Y=f=>P.y0-f*(P.y0-P.y1);
const c2=v=>Number(v).toFixed(2);
const guide=`<svg viewBox="0 0 504 234" role="img" aria-label="斜越巨星影区示意及直射亮度对照曲线">
 <defs>
  <radialGradient id="hor-pen"><stop offset=".47" stop-color="#82c8c4" stop-opacity=".05"/><stop offset=".48" stop-color="#82c8c4" stop-opacity=".43"/><stop offset="1" stop-color="#82c8c4" stop-opacity=".09"/></radialGradient>
  <linearGradient id="hor-flux" x2="0" y2="1"><stop stop-color="#7de5cb" stop-opacity=".25"/><stop offset="1" stop-color="#7de5cb" stop-opacity="0"/></linearGradient>
 </defs>
 <g fill="#bedadb" font-size="13" font-family="system-ui,sans-serif"><text x="9" y="18">光源反向截面</text><text x="218" y="18">模型直射比例（采样点）</text></g>
 <g stroke="#4b6a73" stroke-width=".65" fill="none" opacity=".85">
  <path d="M8 102H188M98 32V182M228 36V173H482 M228 36H482 M228 104.5H482 M355 36V173"/>
 </g>
 <circle cx="98" cy="102" r="${map.k*(1+model.angularRadius)}" fill="url(#hor-pen)" stroke="#91ccc2" stroke-width="1"/>
 <circle cx="98" cy="102" r="${map.k*(1-model.angularRadius)}" fill="#0e1f2b" stroke="#82b3ba" stroke-width="1"/>
 <circle cx="98" cy="102" r="${map.k}" fill="none" stroke="#e2c08b" stroke-width="1.3" stroke-dasharray="3 4"/>
 <line data-hor-track x1="15" x2="181" stroke="#d8eee4" stroke-width="1.3"/>
 <path data-hor-fill fill="url(#hor-flux)"/>
 <path data-hor-finite fill="none" stroke="#91e1cd" stroke-width="2.4"/>
 <path data-hor-point fill="none" stroke="#f0c783" stroke-width="1.7" stroke-dasharray="4 3"/>
 <line data-hor-cursor y1="36" y2="173" stroke="#d0ded8" stroke-dasharray="2 4"/>
 <circle data-hor-moon r="5.4" fill="#bbeddf" stroke="#091622" stroke-width="1.2"/>
 <circle data-hor-dot r="4" fill="#d8f5e2" stroke="#163941"/>
 <g fill="#bbd2d7" font-size="11.5" font-family="system-ui,sans-serif">
  <text x="228" y="192">先</text><text x="355" y="192" text-anchor="middle">最接近</text><text x="482" y="192" text-anchor="end">后</text>
  <text x="221" y="40" text-anchor="end">100%</text><text x="221" y="109" text-anchor="end">50</text><text x="221" y="176" text-anchor="end">0%</text>
  <text x="10" y="199">内圈：本影</text><text x="10" y="220">外圈：半影外缘</text><text x="96" y="220" fill="#efc78e">虚线：点源边界</text>
  <text x="228" y="220" fill="#a8e6d3">━ 有大小光源</text><text x="372" y="220" fill="#efc78e">┄ 点光源</text>
 </g>
 </svg>`;
const makeButtons=(k,entries)=>entries.map(([id,label])=>
  `<button type="button" data-hor-${k}="${id}" aria-pressed="false">${label}</button>`).join('');
function render({body,dialog,eyebrow}) {
  eyebrow.textContent='ATLAS 虚构卫星 · 吸积尘环巨星 Horizon I';
  body.innerHTML=`<p class="hor-overview">沿同一条飞越路径拖动取样。光源有大小时，来自圆盘边缘的光可以越过巨星，形成半影。</p>
  <div class="hor-deck">
   <figure class="hor-card"><h3>01 · Horizon I 的模拟月面</h3>
     <canvas width="660" height="348" role="img" aria-label="固定机位的虚构月面，在模型本影与半影中移动"></canvas>
     <figcaption>准星是下方读数的采样点。纹理虚构、月面尺寸夸张；暗部留底只为辨认地形。</figcaption>
   </figure>
   <figure class="hor-card"><h3>02 · 为什么有时擦过，有时几乎全暗</h3>${guide}
     <figcaption>实线是均匀圆面光源，虚线为同路径的点源参照。横轴为相对行进距离，不是历表。</figcaption>
   </figure>
  </div>
  <div class="hor-stats" aria-label="模型中心采样读数">
   <div>当前光源 · 影区<strong data-hor-state></strong></div>
   <div>中心剩余直射光<strong data-hor-fraction></strong></div>
   <div>同位置 · 另一光源<strong data-hor-comparison></strong></div>
  </div>
  <div class="hor-controls">
   <section><label class="hor-row" for="horizon-i-pass">飞越位置 s / 巨星角半径 <output data-hor-position for="horizon-i-pass"></output></label>
    <input id="horizon-i-pass" type="range" min="-1.85" max="1.85" step=".01" value="${model.start}" autofocus>
    <div class="hor-buttons" role="group" aria-label="飞越取样预设">${makeButtons('step',[[-1.85,'到达前'],[-.86,'入影侧'],[0,'最接近'],[.86,'出影侧']])}</div></section>
   <section><div class="hor-buttons" role="group" aria-label="飞越路径">${makeButtons('track', Object.entries(tracks).map(([k,v])=>[k,v.label]))}</div>
    <div class="hor-buttons" role="group" aria-label="光源模型">${makeButtons('lamp',[['finite','有大小的光源'],['point','点光源参照']])}</div></section>
  </div>
  <p class="hor-status" role="status" data-hor-status></p>
  <footer class="hor-facts">
   <p><b>真实类比 · 地球月食。</b> NASA/JPL 影像可对照月面初入半影的轻微变暗；月球轨道有倾斜，因此并非每次满月都进入地球影子。<br><a href="${horizonISources.observed}" target="_blank" rel="noopener noreferrer">NASA/JPL · 影像比较</a> · <a href="${horizonISources.geometry}" target="_blank" rel="noopener noreferrer">NASA · 两种影区</a> · <a href="${horizonISources.inclinedOrbit}" target="_blank" rel="noopener noreferrer">NASA · 为什么会错过</a></p>
   <p><b>虚构参数 · 不代表卡冈图雅。</b> 光源圆面均亮，其角半径设为巨星的 0.36 倍；轨迹为直线局部近似。没有 Horizon I 的实测、食时预测、吸积盘辐射、引力透镜或大气折射。</p>
  </footer>`;
  const q=k=>dialog.querySelector(k);
  const input=q('#horizon-i-pass'), draw=buildHorizonIllustration(q('canvas'));
  let lamp='finite', track='center', plotted='';
  const pct=n=>n===0?'0%':n===1?'100%':n<.0005?'＜0.1%':n>.9995?'＞99.9%':(n*100).toFixed(1)+'%';
  const data=k=>q('[data-hor-'+k+']');
  const set=(node,fields)=>{for(const [k,v] of Object.entries(fields))node.setAttribute(k,v);};
  function update() {
    const r=sample(Number(input.value),track,lamp);
    if(plotted!==track){
      const line=Array.from({length:113},(_,i)=>{
        const x=-model.halfTrack+2*model.halfTrack*i/112;
        return `${i?'L':'M'}${c2(X(x))} ${c2(Y(sample(x,track,'finite').finite))}`;
      }).join(' ');
      const edge=contactPositions(r.b,1), [xs,xe]=edge;
      const reference=edge.length===2
        ? `M${P.x0} ${P.y1}H${X(xs)}V${P.y0}H${X(xe)}V${P.y1}H${P.x1}`
        : `M${P.x0} ${P.y1}H${P.x1}`;
      set(data('finite'),{d:line});set(data('point'),{d:reference});
      set(data('fill'),{d:line+`L${P.x1} ${P.y0}H${P.x0}Z`});
      set(data('track'),{y1:map.y-r.b*map.k,y2:map.y-r.b*map.k});
      plotted=track;
    }
    set(data('moon'),{cx:map.x+r.x*map.k,cy:map.y-r.b*map.k,fill:r.state==='umbra'?'#6795a6':'#d8f3d7'});
    set(data('cursor'),{x1:X(r.x),x2:X(r.x)});set(data('dot'),{cx:X(r.x),cy:Y(r.flux),fill:lamp==='finite'?'#c3efdd':'#f6cb8d'});
    data('position').textContent=(r.x>0?'+':'')+c2(r.x);
    data('state').textContent=lamp==='point'&&r.flux===0?'点源 · 被遮住':stateLabel[r.state];
    data('fraction').textContent=pct(r.flux);
    data('comparison').textContent=(lamp==='finite'?'点源 ':'圆面 ')+pct(lamp==='finite'?r.point:r.finite);
    data('status').textContent=track==='miss'
      ? '这条路径的中心始终在外缘之外；最接近也不会发生中心食。'
      : lamp==='point'
      ? '点源参照只有全亮或全暗，没有半影；两条曲线用的是同一条路径。'
      : r.state==='penumbra'?'此刻巨星只盖住一部分光源。直射光逐渐减弱，不会突然跳到零。'
      : r.state==='umbra'?'中心处的圆面光源被完全遮住；月面图的暗部留底不是真实残光。'
      : '中心在半影外缘之外，光源圆面没有被遮住。';
    for(const b of dialog.querySelectorAll('button[data-hor-track],button[data-hor-lamp],button[data-hor-step]')){
      b.setAttribute('aria-pressed',String(b.dataset.horTrack===track||b.dataset.horLamp===lamp||
        (b.dataset.horStep!==undefined&&Number(b.dataset.horStep)===r.x)));
    }
    draw(r,lamp);
  }
  for(const b of dialog.querySelectorAll('button[data-hor-track],button[data-hor-lamp],button[data-hor-step]')){
    b.addEventListener('click',()=>{
      if(b.dataset.horTrack) track=b.dataset.horTrack;
      if(b.dataset.horLamp) lamp=b.dataset.horLamp;
      if(b.dataset.horStep!==undefined) input.value=b.dataset.horStep;
      update();
    });
  }
  input.addEventListener('input',update);
  return update;
}
const mount=createObservationShell({id:'ghalo-i',label:'Horizon I · 本影与半影',
  matches:(sys,id)=>sys==='gargantua'&&id==='ghalo-i',render});
export function syncHorizonIEclipseObservation(app,primary,system,raw,resetInput) {
  const active=isHorizonITarget(primary,system,raw);
  if(active&&!app.ownerDocument.getElementById('ghalo-i-observer-style')){
    const style=app.ownerDocument.createElement('style');
    style.id='ghalo-i-observer-style';style.textContent=css;app.ownerDocument.head.append(style);
  }
  mount(app,active?'gargantua':null,active?'ghalo-i':null,resetInput);
}
