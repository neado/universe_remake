import { createObservationShell } from '../_shared/shell.js';
import { CHANNELS, SITES, geology, measure } from './model.js';

export const CARE_ID = 'care-i';
export const CARE_SYSTEM = 'carina';
export const EUROPA_SOURCE = 'https://www.jpl.nasa.gov/images/pia00834-nims-g1-observation-of-europa/';
export const ICE_SOURCE = 'https://ntrs.nasa.gov/citations/19810048188';
const content = `
<style>
[data-atlas-observation-panel=care-i]{--observation-width:940px;--observation-bg:#0b1a27;--observation-accent:#97eaf5}
[data-atlas-observation-panel=care-i] .care-copy{color:#c3dce7;margin:8px 0 12px}
.care-modes,.care-sites,.care-channels{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}
.care-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(245px,1fr);gap:10px}
.care-screen,.care-deck{min-width:0;border:1px solid #315267;border-radius:9px;background:#0c2432}
.care-screen{overflow:hidden;margin:0}
.care-screen header{color:#9be5ee;background:#122f3f;padding:6px 10px;font:600 12px/1.5 system-ui}
.care-screen canvas{display:block;width:100%;height:auto;background:#07131e}
.care-screen figcaption,.care-deck{padding:9px}
.care-scale{display:flex;align-items:center;gap:7px;font-size:11px;color:#c1d8e5}
.care-scale i{flex:1;height:9px;border-radius:2px;background:linear-gradient(90deg,#09243c,#1f707e,#58c7bd,#effacb)}
.care-read{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:0 0 10px}
.care-read div{background:#102f42;padding:5px 3px;border-bottom:1px solid #4b839a;text-align:center}
.care-read dt{color:#b3d4e0;font-size:10px}.care-read dd{margin:0;color:#dbfbfa;font:650 15px/1.5 monospace}
.care-deck label{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 7px;font-size:13px;margin:8px 0}
.care-deck input{grid-column:1/-1;width:100%;margin:0;min-height:24px}
.care-note{color:#bad2df;margin:7px 0 0;font-size:12px}
.care-ice figure{margin:0}.care-ice img{display:block;width:min(100%,690px);max-height:54vh;object-fit:contain;margin:auto}
.care-ice figcaption{margin:7px auto;max-width:690px;color:#d8edf6;font-size:13px}
.care-ice .care-copy{margin:12px auto 4px;max-width:690px}
@media(max-width:650px){.care-grid{grid-template-columns:minmax(0,1fr)}.care-modes button,.care-sites button,.care-channels button{min-height:40px;font-size:12px}.care-screen figcaption,.care-deck{padding:7px}}
</style>
<p class="care-copy">虚构卫星 · 选择波段和取样点，观察粗冰粒与暗色杂质怎样改变水冰信号。色标是示意反射率或带深，不是肉眼颜色。</p>
<div class="care-modes" aria-label="观察来源">
<button type="button" data-care-tab="scan" aria-pressed="true">龙骨冰：教学扫描</button>
<button type="button" data-care-tab="ref" aria-pressed="false">木卫二：真实观测</button>
</div>
<section data-care-view="scan" aria-label="龙骨冰模拟扫描">
<div class="care-grid">
<figure class="care-screen">
<header data-care-map-label></header>
<canvas width="520" height="384" role="img" aria-label="带三个可选样点的龙骨冰虚构半球波段图"></canvas>
<figcaption><div class="care-scale"><span>0%</span><i aria-hidden="true"></i><span>100%</span><span data-care-scale>示意反射率</span></div></figcaption>
</figure>
<div class="care-deck">
<div class="care-channels" aria-label="波段">
<button type="button" data-care-channel="continuum">1.30 µm</button><button type="button" data-care-channel="ice15">1.50 µm</button><button type="button" data-care-channel="ice20">2.00 µm</button><button type="button" data-care-channel="depth">2.00 µm 带深</button>
</div>
<div class="care-sites" aria-label="取样点">
<button type="button" data-care-site="frost">A 霜原</button><button type="button" data-care-site="ridge">B 冰脊</button><button type="button" data-care-site="linea">C 暗纹</button>
</div>
<dl class="care-read" aria-label="所选样点的模型读数">
<div><dt>连续谱</dt><dd data-care-cont></dd></div>
<div><dt>本波段反射</dt><dd data-care-refl></dd></div>
<div><dt>相对带深</dt><dd data-care-depth></dd></div>
</dl>
<label>冰粒光程（细 → 粗）<output data-care-grain-value></output><input type="range" min="0" max="100" value="48" data-care-grain></label>
<label>暗色杂质覆盖强度<output data-care-cover-value></output><input type="range" min="0" max="100" value="58" data-care-cover></label>
<p class="care-note" data-care-lesson></p>
</div></div>
<p class="care-note">实测依据：实验室水霜/水冰近红外光谱（<a href="${ICE_SOURCE}" target="_blank" rel="noopener">Clark 1981 · NASA NTRS</a>）。这里的粒径/覆盖控制为无量纲；地图、量值和端元都是示意，不能据此反演真实成分。</p>
</section>
<section data-care-view="ref" class="care-ice" hidden aria-label="木卫二真实观测">
<p class="care-copy">木卫二（Europa）· 真实观测类比。两块面板来自不同仪器；不是虚构龙骨冰，也不是本文模型的输入。</p>
<figure><img alt="木卫二同一视向的两幅图：左为旅行者号可见光，右为伽利略号 NIMS 的 1.5 微米水冰吸收波段"><figcaption>左：旅行者号可见光。右：伽利略号 NIMS 1.50 µm 吸收波段图像。NASA/JPL · PIA00834（<a href="${EUROPA_SOURCE}" target="_blank" rel="noopener">任务原图与说明</a>）。<br>右图记录单个近红外波段的亮度变化，并不是用连续谱归一化后的带深图，也不能单独识别杂质。</figcaption></figure>
</section>`;

const palette = [[7,24,46],[22,76,103],[37,147,154],[133,218,196],[245,252,215]];
function lp(v,a,b){return a+(b-a)*v;}
function tint(v,idx,out) {
  const t=Math.max(0,Math.min(3.9999,v*4)), q=Math.floor(t), f=t-q;
  for(let j=0;j<3;j++) out[idx+j] = lp(f,palette[q][j],palette[q+1][j]);
  out[idx+3]=255;
}
const mapSize={w:520,h:384,cx:260,cy:193,r:174};
const pct = x => (100*x).toFixed(1)+'%';

function render({doc,dialog,body,heading,eyebrow}) {
  eyebrow.textContent = 'CARINA E / KEEL ICE · 近红外冰面实验';
  heading.textContent = '龙骨冰 · 水冰波段测绘';
  body.innerHTML=content;
  const el=s=>body.querySelector(s), els=s=>Array.from(body.querySelectorAll(s));
  const chart=el('canvas'), ctx=chart.getContext('2d');
  const {w,h,cx,cy,r} = mapSize;
  const image=ctx.createImageData(w,h), samples=[];
  for(let sy=0;sy<h;sy++) for(let sx=0;sx<w;sx++){
    const x=(sx-cx)/r, y=(sy-cy)/r, d=Math.hypot(x,y);
    if(d>1) continue;
    const m=geology(x*(1+.12*d*d),y*(1+.12*d*d));
    samples.push({px:(sy*w+sx)*4,m});
  }
  const controls={grain:el('[data-care-grain]'),cover:el('[data-care-cover]')};
  let channel='ice15', site=SITES[0], mode='scan';
  const place=(x,y) => {const d2=x*x+y*y;return geology(x*(1+.12*d2),y*(1+.12*d2));};
  function draw(){
    const grain=Number(controls.grain.value)/100,cover=Number(controls.cover.value)/100;
    for (const item of samples) {
      const a=measure(item.m,grain,cover,channel);
      tint(channel==='depth'?a.depth:a.refl,item.px,image.data);
    }
    ctx.putImageData(image,0,0);
    ctx.save();
    ctx.translate(cx,cy);
    ctx.strokeStyle='#91eefa66';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(0,0,r+.5,0,Math.PI*2);ctx.stroke();
    ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
    ctx.setLineDash([2,5]);ctx.strokeStyle='#c0f6e044';ctx.beginPath();
    for(const x of [-.65,-.33,0,.33,.65]){ctx.moveTo(x*r,-r);ctx.lineTo(x*r,r);}
    for(const y of [-.65,-.33,0,.33,.65]){ctx.moveTo(-r,y*r);ctx.lineTo(r,y*r);}
    ctx.stroke();ctx.restore();
    ctx.font='600 13px monospace';
    for(let i=0;i<SITES.length;i++){
      const s=SITES[i], x=s.x*r,y=s.y*r, selected=s===site;
      ctx.strokeStyle=selected?'#ffffff':'#b8e1f1';ctx.fillStyle=selected?'#dfffff':'#f5f8de';
      ctx.lineWidth=selected?2:1;ctx.beginPath();ctx.arc(x,y,selected?12:8,0,Math.PI*2);ctx.stroke();
      if(selected){ctx.beginPath();ctx.moveTo(x-18,y);ctx.lineTo(x-8,y);ctx.moveTo(x+8,y);ctx.lineTo(x+18,y);ctx.moveTo(x,y-18);ctx.lineTo(x,y-8);ctx.moveTo(x,y+8);ctx.lineTo(x,y+18);ctx.stroke();}
      ctx.strokeStyle='#10243b';ctx.lineWidth=3;ctx.strokeText('ABC'[i],x+13,y-10);ctx.fillText('ABC'[i],x+13,y-10);
    }
    ctx.restore();
    ctx.fillStyle='#a3cbe2';ctx.font='600 11px monospace';
    ctx.fillText('SYNTHETIC HEMISPHERE',12,18);
    ctx.fillText('NO SURVEY DATA',12,h-13);
    ctx.fillText('N',cx-4,14);ctx.fillText('S',cx-4,h-9);
    const a=measure(place(site.x,site.y),grain,cover,channel);
    const signed=a.depth<-.0005?'−'+pct(-a.depth):pct(Math.max(0,a.depth));
    el('[data-care-map-label]').textContent=CHANNELS[channel].title+' / '+site.title;
    el('[data-care-cont]').textContent=pct(a.cont);
    el('[data-care-refl]').textContent=pct(a.refl);
    el('[data-care-depth]').textContent=signed;
    el('[data-care-scale]').textContent=channel==='depth'?'示意带深':'示意反射率';
    el('[data-care-grain-value]').textContent=Math.round(grain*100)+' / 100';
    el('[data-care-cover-value]').textContent=Math.round(cover*100)+' / 100';
    el('[data-care-lesson]').textContent='粗粒让光在冰内走得更远，吸收更深；暗色颗粒可降低整体亮度、冲淡带深。单看亮度无法分清两种效应。';
    for(const ch of els('[data-care-channel]'))ch.setAttribute('aria-pressed',String(ch.dataset.careChannel===channel));
    for(const s of els('[data-care-site]'))s.setAttribute('aria-pressed',String(s.dataset.careSite===site.id));
  }
  for(const button of els('[data-care-tab]'))button.addEventListener('click',()=>{
    mode=button.dataset.careTab;
    for(const t of els('[data-care-tab]'))t.setAttribute('aria-pressed',String(t===button));
    for(const panel of els('[data-care-view]'))panel.hidden=panel.dataset.careView!==mode;
    if(mode==='ref' && !el('img').src) import('./europa-reference.js').then(({EUROPA_FRAME})=>{const img=el('img');if(img?.isConnected&&!img.src)img.src=EUROPA_FRAME;}).catch(()=>{});
  });
  for(const button of els('[data-care-channel]'))button.addEventListener('click',()=>{channel=button.dataset.careChannel;draw();});
  for(const button of els('[data-care-site]'))button.addEventListener('click',()=>{site=SITES.find(s=>s.id===button.dataset.careSite);draw();});
  chart.addEventListener('click',event=>{
    const rect=chart.getBoundingClientRect(), x=(w*(event.clientX-rect.x)/rect.width-cx)/r,y=(h*(event.clientY-rect.y)/rect.height-cy)/r;
    const nearby=SITES.find(s=>Math.hypot(x-s.x,y-s.y)<.15);
    if(nearby){site=nearby;draw();}
  });
  for(const control of Object.values(controls))control.addEventListener('input',draw);
  draw();
}
export const syncKeelIceObservation = createObservationShell({
  id:CARE_ID, label:'观察 · 龙骨冰波段测绘',
  matches:(system,id)=>system===CARE_SYSTEM && id===CARE_ID, render,
});
