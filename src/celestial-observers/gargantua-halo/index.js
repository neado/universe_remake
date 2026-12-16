import { createObservationShell } from '../_shared/shell.js';
import { haloDefaults, haloScatter, isHaloRingTarget } from './model.js';
import { buildHaloIllustration } from './illustration.js';

export const haloSources=Object.freeze({
  cassini:'https://science.nasa.gov/resource/a-dark-bend/',
  mosaic:'https://science.nasa.gov/resource/in-saturns-shadow/',
  method:'https://articles.adsabs.harvard.edu/pdf/1941ApJ....93...70H',
});
const css=`
#app [data-atlas-observation="gargantua-halo"]{position:fixed;z-index:25;left:max(calc(env(safe-area-inset-left) + 12px),calc(50vw - 260px));top:max(68px,calc(env(safe-area-inset-top) + 64px));bottom:auto;min-height:44px;background:#172633;color:#f1e8d5;border-color:#ba9869}
#app:is(.hud-hidden,.warp-cinema) [data-atlas-observation="gargantua-halo"]{display:none!important}
.atlas-observation-shell[data-atlas-observation-panel="gargantua-halo"]{--observation-width:950px;--observation-bg:#141e2b;--observation-accent:#e5c899;text-align:left}
.gh-deck,.gh-controls,.gh-facts{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);gap:9px}
.gh-deck{margin-top:9px;align-items:start}
.gh-card{margin:0;border:1px solid #455a68;background:#090f1b;border-radius:9px;padding:8px;color:#c3dbe4;min-width:0}
.gh-card h3,.gh-facts p{margin:0}
.gh-card h3{font-size:13px;margin-bottom:4px}
.gh-card canvas,.gh-card svg{display:block;width:100%;height:auto}
.gh-card canvas{border-radius:4px}
.gh-card figcaption{padding-top:4px;font-size:11px}
.gh-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:8px 0;gap:6px}
.gh-stats div{padding:6px 8px;border:1px solid #485567;background:#1d2e39;border-radius:7px;font-size:11px;color:#d2dde4}
.gh-stats strong{display:block;color:#e8ecd9;font:700 17px/1.2 system-ui,sans-serif;font-variant-numeric:tabular-nums}
.gh-controls{grid-template-columns:repeat(2,minmax(0,1fr))}
.gh-controls section{min-width:0}
.gh-row{display:flex;justify-content:space-between;gap:6px;align-items:baseline;color:#d2dbe3;font-size:12px;font-weight:600}
.gh-row output{font-size:14px;color:#f6e7c8;font-variant-numeric:tabular-nums}
.gh-controls input{display:block;width:100%;margin:3px 0;min-height:28px;touch-action:pan-y}
.gh-buttons{display:flex;gap:5px;flex-wrap:wrap}
.gh-buttons button{min-height:44px;font:600 12px system-ui,sans-serif}
.gh-facts{grid-template-columns:1fr 1fr}
.gh-facts p{padding:8px 9px;border-radius:7px;color:#cadce3;background:#1d2c3a;font-size:12px}
.gh-facts p:first-child{border-left:2px solid #d0a473}
.gh-facts b{color:#e7d3aa}
.gh-status{color:#e5d6b9;font-size:12px;min-height:1.55em;margin:6px 0}
@media(max-width:700px){#app [data-atlas-observation="gargantua-halo"]{top:max(106px,calc(env(safe-area-inset-top) + 102px))}}
@media(max-width:560px){.gh-deck,.gh-facts{grid-template-columns:1fr}.gh-controls{gap:5px}.gh-buttons button{padding-inline:6px}.gh-stats strong{font-size:15px}.gh-card figcaption{font-size:10px}}
`;
const plotMax=175;
const x=a=>46+340*a/plotMax;
const y=value=>180-(180-23)*Math.log(Math.max(.05,value)/.05)/Math.log(42/.05);
const c1=v=>v.toFixed(1),c2=v=>v.toFixed(2);
const ticks=[.05,.2,1,5,20,42];
const graph=`<svg viewBox="0 0 408 228" role="img" aria-label="相对均向散射的模型方向倍率，纵轴为对数刻度">
 <defs><linearGradient id="gh-graph-fill" x2="0" y2="1"><stop stop-color="#a7d7d7" stop-opacity=".29"/><stop offset="1" stop-color="#a7d7d7" stop-opacity=".015"/></linearGradient></defs>
 <g stroke="#515c69" stroke-width=".7" fill="none"><path d="M46 23V180H386 ${ticks.map(v=>`M46 ${y(v)}H386`).join(' ')}"/></g>
 <g fill="#c6dce5" font-size="10" font-family="system-ui,sans-serif">
   <text x="5" y="12">相对均向倍率（对数刻度）</text>
   ${ticks.map(v=>`<text x="38" y="${y(v)+3}" text-anchor="end">${v}×</text>`).join(' ')}
   <text x="46" y="196">0° 顺光</text><text x="${x(90)-8}" y="196">90°</text><text x="348" y="196">175°</text>
   <text x="266" y="219">相位角 α · 逆光 →</text>
 </g>
 <line x1="${x(169)}" y1="23" x2="${x(169)}" y2="180" stroke="#b0906d" stroke-dasharray="2 4" opacity=".7"/>
 <path data-gh-fill fill="url(#gh-graph-fill)"/>
 <path data-gh-curve fill="none" stroke="#b0ebe1" stroke-width="2.3"/>
 <path d="M46 ${y(1)}H386" fill="none" stroke="#e5bc8d" opacity=".88" stroke-width="1.4" stroke-dasharray="4 5"/>
 <line data-gh-cursor y1="23" y2="180" stroke="#f4e6c8" stroke-dasharray="2 3"/>
 <circle data-gh-dot r="4.1" fill="#f9edce" stroke="#9a875d" stroke-width="1.2"/>
 </svg>`;
const controls=(name,items)=>items.map(([v,label])=>`<button type="button" data-gh-${name}="${v}" aria-pressed="false">${label}</button>`).join('');

function render({body,dialog,eyebrow}) {
  eyebrow.textContent='ATLAS 虚构环巨星 · 单光源散射实验';
  body.innerHTML=`<div class="gh-deck">
    <figure class="gh-card"><h3>01 · 同一尘环，不同照明方向</h3><canvas width="580" height="338" role="img" aria-label="固定观察机位，展示行星及虚构尘环的单灯比较"></canvas>
     <figcaption>固定观察机位与尘量；颜色和光泽为示意，图像拉伸并非测光。</figcaption></figure>
    <figure class="gh-card"><h3>02 · 同一份薄尘朝观察者散射多少光</h3>${graph}
     <figcaption>青线：假设薄尘；金色虚线：同条件各向同性参照。未拟合 Cassini。</figcaption></figure>
    </div>
    <div class="gh-stats" aria-label="当前假设模型读数">
     <div>相位角 α · 光源—尘粒—观察者<strong data-gh-phase-out></strong></div><div>散射偏转 θ = 180° − α<strong data-gh-deflect></strong></div><div>薄尘方向倍率 · 相对均向<strong data-gh-mult></strong></div>
    </div>
    <div class="gh-controls">
     <section><label class="gh-row" for="gh-angle">照明相位角 <output data-gh-alpha for="gh-angle"></output></label><input id="gh-angle" type="range" min="0" max="175" step="1" value="${haloDefaults.phase}">
     <div class="gh-buttons" role="group" aria-label="相位角预设">${controls('phase',[[30,'顺光 30°'],[90,'侧光 90°'],[169,'逆光 169°']])}</div></section>
     <section><label class="gh-row" for="gh-bias">假设前向偏好 g <output data-gh-g for="gh-bias"></output></label><input id="gh-bias" type="range" min="0" max=".78" step=".01" value="${haloDefaults.g}">
     <div class="gh-buttons" role="group" aria-label="薄尘散射偏好">${controls('bias',[[0,'各向同性'],[.42,'中等前向'],[.72,'较强前向']])}</div></section>
    </div>
    <p class="gh-status" role="status" data-gh-status></p>
    <footer class="gh-facts">
     <p><b>实测类比 · 土星，而非这颗巨星。</b> 卡西尼在约 169° 相位看到较暗的密环和更显眼的含尘结构。细尘偏向沿入射光方向散射；逆光亮不等于尘量增加。<br><a href="${haloSources.cassini}" target="_blank" rel="noopener noreferrer">NASA · 169° 影像</a> · <a href="${haloSources.mosaic}" target="_blank" rel="noopener noreferrer">NASA · 土星逆光全景</a></p>
     <p><b>假设 · 虚构的吸积尘环巨星。</b> 单灯只演示几何；倍率是单次散射相函数的相对值。没有测到该星、环粒大小、成分和尘量；不计算吸积盘发光或引力透镜。<br><a href="${haloSources.method}" target="_blank" rel="noopener noreferrer">Henyey–Greenstein · 模型出处</a></p>
    </footer>`;
  const q=s=>dialog.querySelector(s);
  const angle=q('#gh-angle'),bias=q('#gh-bias');
  const draw=buildHaloIllustration(q('canvas'));
  let plotted=-1;
  function update() {
    const r=haloScatter(Number(angle.value),Number(bias.value));
    if(plotted!==r.g){
      const line=Array.from({length:97},(_,i)=>{
        const a=i*plotMax/96, s=haloScatter(a,r.g);
        return `${i?'L':'M'}${c2(x(a))} ${c2(y(s.enhancement))}`;
      }).join(' ');
      q('[data-gh-curve]').setAttribute('d',line);
      q('[data-gh-fill]').setAttribute('d',line+'L386 180L46 180Z');
      plotted=r.g;
    }
    const current=x(r.phase);
    q('[data-gh-cursor]').setAttribute('x1',current);q('[data-gh-cursor]').setAttribute('x2',current);
    q('[data-gh-dot]').setAttribute('cx',current);q('[data-gh-dot]').setAttribute('cy',y(r.enhancement));
    q('[data-gh-phase-out]').textContent=r.phase+'°';
    q('[data-gh-deflect]').textContent=r.deflection+'°';
    q('[data-gh-mult]').textContent=c2(r.enhancement)+'×';
    q('[data-gh-alpha]').textContent=r.phase+'°';
    q('[data-gh-g]').textContent=c2(r.g);
    q('[data-gh-status]').textContent=r.g===0
      ? '各向同性：改变相位角也不会改变这项散射倍率；巨星的照亮面仍随方向改变。'
      : `α ${r.phase}°，散射偏转 ${r.deflection}°：薄尘向镜头散射为各向同性参照的 ${c2(r.enhancement)} 倍；不是尘量比。`;
    for(const b of dialog.querySelectorAll('[data-gh-phase]'))b.setAttribute('aria-pressed',String(Number(b.dataset.ghPhase)===r.phase));
    for(const b of dialog.querySelectorAll('[data-gh-bias]'))b.setAttribute('aria-pressed',String(Number(b.dataset.ghBias)===r.g));
    draw(r);
  }
  const actions=[['[data-gh-phase]','ghPhase',angle],['[data-gh-bias]','ghBias',bias]];
  for(const [sel,key,input] of actions)for(const b of dialog.querySelectorAll(sel))
    b.addEventListener('click',()=>{input.value=b.dataset[key];update();});
  for(const input of [angle,bias])input.addEventListener('input',update);
  return update;
}
const mount=createObservationShell({id:'gargantua-halo',label:'吸积尘环巨星 · 逆光散射',
  matches:(system,target)=>system==='gargantua'&&target==='gargantua-halo',render});

export function syncGargantuaHaloObservation(app,primary,system,raw,resetInput) {
  const active=isHaloRingTarget(primary,system,raw);
  if(active&&!app.ownerDocument.getElementById('gargantua-halo-observer-style')){
    const style=app.ownerDocument.createElement('style');
    style.id='gargantua-halo-observer-style';style.textContent=css;app.ownerDocument.head.append(style);
  }
  mount(app, active?'gargantua':null, active?'gargantua-halo':null, resetInput);
}
