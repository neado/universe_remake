import {createObservationShell} from '../_shared/shell.js';
import {ID,SYSTEM,SITE,grid,at,horizon,directions,summarize,limit} from './model.mjs';
export const SOURCE='https://science.nasa.gov/photojournal/south-pole-illumination-map/';
const SHACKLETON='https://www.nasa.gov/missions/lro/nasa-moon-camera-mosaic-sheds-light-on-lunar-south-pole/';
const FROST='https://www.nasa.gov/missions/nasa-orbiter-finds-new-evidence-of-frost-on-moons-surface/';
const MODES={instant:'此刻 · 掠射日光',coverage:'24 方位 · 日照覆盖',section:'沿太阳方位 · 坑缘剖面'};
const gridN=122, mapN=468, deg=Math.PI/180;
const Q=(x,y)=>[x*mapN/2+mapN/2,y*mapN/2+mapN/2];
const sections=`
<style>
[data-atlas-observation-panel=dice-i]{--observation-width:936px;--observation-bg:#0c1724;--observation-accent:#9ee8e8}
[data-atlas-observation-panel=dice-i] .rp-info{margin:7px 0;color:#c9dae5;font-size:13px}
.rp-row{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
.rp-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(237px,1fr);gap:10px;padding-top:3px}
.rp-box{margin:0;min-width:0;background:#112033;border:1px solid #315369;border-radius:9px;padding:8px}
.rp-box canvas{display:block;width:100%;height:auto;max-height:480px;object-fit:contain;margin:auto;background:#081724}
.rp-box figcaption{margin:5px 3px 0;font-size:12px;color:#c4dce9}
.rp-radio label{display:grid;grid-template-columns:1fr auto;margin:10px 0 5px;font-size:13px}
.rp-radio input{grid-column:1/-1;width:100%;margin:6px 0;min-height:22px}
.rp-read{background:#0c1d2a;border:1px solid #3c7188;border-radius:7px;padding:8px;margin:0;font:600 12px/1.55 system-ui}
.rp-read strong{display:block;font-size:16px;color:#c2faf1}
.rp-link{display:flex;flex-wrap:wrap;gap:5px 12px;font-size:12px}
.rp-link a{color:#b9faf5}
.rp-ink{color:#efd9a4}
@media(max-width:640px){.rp-grid{grid-template-columns:minmax(0,1fr)}.rp-box canvas{max-height:42dvh}.rp-row button{font-size:12px;padding:4px 7px}}
</style>
<p class="rp-info">虚构自然卫星 · 本仪器与轨道画面取自同一合成极区。遮挡的是直射光，不等于已识别冰、CO₂ 或已得到温度。</p>
<div class="rp-row" aria-label="极区观察模式">
<button type="button" data-rp-mode="instant">掠射日光</button><button type="button" data-rp-mode="coverage">覆盖伪彩</button><button type="button" data-rp-mode="section">坑缘剖面</button>
</div>
<div class="rp-grid">
<figure class="rp-box"><canvas width="468" height="468" role="img" aria-label="合成极区地形以及取样点 A、B、C"></canvas><figcaption data-rp-legend></figcaption></figure>
<section class="rp-box rp-radio">
<div class="rp-row" aria-label="选择地貌取样点">
<button type="button" data-rp-site="sink">A 深坑</button><button type="button" data-rp-site="notch">B 缺口</button><button type="button" data-rp-site="ridge">C 高脊</button>
</div>
<label>太阳高度<output data-rp-alt-text></output><input type="range" min="1" max="26" step="1" value="4" data-rp-alt></label>
<label>太阳方位 · 顺时针从北<output data-rp-direction-text></output><input type="range" min="0" max="345" step="15" value="240" data-rp-direction></label>
<div class="rp-read" data-rp-readout><strong data-rp-result></strong><span data-rp-detail></span></div>
<p class="rp-info" data-rp-explainer></p></section>
</div>
<p class="rp-info">类比：LRO 以多时相图像区分亮坑缘和暗坑底，ShadowCam 可利用间接光。这里仅比较同一高度下的 24 个离散方位和有限地形遮挡，未计算整年光照、反射、传热或挥发物。</p>
<div class="rp-link"><a href="${SOURCE}" target="_blank" rel="noopener">NASA / LROC · 真实月球南极照度图</a><a href="${SHACKLETON}" target="_blank" rel="noopener">NASA · ShadowCam 的真实月球图像</a><a href="${FROST}" target="_blank" rel="noopener">NASA / Diviner · 霜证据为什么需要独立观测</a></div>`;

function paintScope(c,g,site,alt,az){
 const lx=Math.sin(az*deg),ly=-Math.cos(az*deg), L=mapN;
 c.fillStyle='#081723';c.fillRect(0,0,L,L);
 c.font='12px monospace';c.fillStyle='#9cd3de';
 c.fillText('ILLUSTRATIVE HORIZON SECTION   /   NOT ELEVATION DATA',16,24);
 const trace=[],mx=416,my=355,span=.82,ex=(i)=>26+mx*i,ey=(height)=>my-1520*height;
 for(let i=0;i<=110;i++){const t=-.25+span*i/110;trace.push(at(g,site.x+lx*t,site.y+ly*t));}
 for(let j=0;j<6;j++){
  const y=95+j*55;c.strokeStyle='#2b4a5a';c.beginPath();c.moveTo(17,y);c.lineTo(452,y);c.stroke();
 }
 const start=.25/span,x0=ex(start),y0=ey(at(g,site.x,site.y));
 c.beginPath();c.moveTo(ex(0),L-33);
 trace.forEach((v,i)=>c.lineTo(ex(i/110),ey(v)));c.lineTo(ex(1),L-33);c.closePath();
 const gradient=c.createLinearGradient(0,130,0,440);gradient.addColorStop(0,'#6e98a8');gradient.addColorStop(1,'#142337');c.fillStyle=gradient;c.fill();
 c.beginPath();trace.forEach((val,i)=>i?c.lineTo(ex(i/110),ey(val)):c.moveTo(ex(0),ey(val)));c.strokeStyle='#bde3ed';c.lineWidth=2;c.stroke();
 const b=horizon(g,site.x,site.y,az);
 for(const [angle,color] of [[b,'#78c8d2'],[alt,'#ffd27d']]){
   c.beginPath();c.moveTo(x0,y0);c.lineTo(ex(.97),y0-1520*Math.tan(angle*deg)*span*(.97-start));
   c.strokeStyle=color;c.setLineDash(color==='#78c8d2'?[6,5]:[]);c.stroke();c.setLineDash([]);
 }
 c.fillStyle='#ffe4a5';c.beginPath();c.arc(x0,y0,4,0,Math.PI*2);c.fill();
 c.fillText('SUN RAY',25,53);c.fillStyle='#9de1e5';c.fillText('DASHED: TOP OF TERRAIN HORIZON',25,72);
 c.fillStyle='#bbd3de';c.fillText('SAMPLE          →          TOWARD SUN AZIMUTH',29,L-15);
}
function render({body,heading,eyebrow}){
 heading.textContent='Relay-I · 极区斜光与阴影';eyebrow.textContent='DYSON HORIZON / RELAY-I · 专题轨道测绘';
 body.innerHTML=sections;
 const $=s=>body.querySelector(s),$$=s=>Array.from(body.querySelectorAll(s));
 const can=$('canvas'),c=can.getContext('2d'),g=grid(),tmp=body.ownerDocument.createElement('canvas');
 tmp.width=tmp.height=gridN;
 const tc=tmp.getContext('2d'),im=tc.createImageData(gridN,gridN), pixels=[];
 for(let j=0;j<gridN;j++)for(let i=0;i<gridN;i++){
  const x=(i/(gridN-1)-.5)*2,y=(j/(gridN-1)-.5)*2;
  const z=at(g,x,y),salt=.82+16*(at(g,x-.016,y+.013)-z);
  const thresholds=directions.map(d=>horizon(g,x,y,d));
  pixels.push({z,salt,thresholds});
 }
 let mode='instant',site=SITE[0];
 const el=$('[data-rp-alt]'),azimuth=$('[data-rp-direction]');
 const maptone=(p,n,mode,alt,azIndex)=>{
  const base=limit((p.z+.12)*3.2), lit=p.thresholds[azIndex]<alt;
  if(mode==='instant'){
    const q=(lit?.68:.115)+limit(p.salt,.31,1.49)*(lit?.62:.17)+.20*base;
    return [65*q+6,108*q+7,134*q+11];
  }
  const k=p.thresholds.filter(t=>t<alt).length/24;
  if(k===0)return [15+base*26,73+base*34,84+base*43];
  return [48+155*k+25*base,77+83*k+12*base,109-43*k+16*base];
 };
 function draw(){
  const alt=+el.value,az=+azimuth.value, azIndex=az/15;
  if(mode==='section')paintScope(c,g,site,alt,az);
  else {
   for(let i=0;i<pixels.length;i++){
    const tone=maptone(pixels[i],i,mode,alt,azIndex),n=i*4;
    im.data[n]=tone[0];im.data[n+1]=tone[1];im.data[n+2]=tone[2];im.data[n+3]=255;
   }
   tc.putImageData(im,0,0);c.drawImage(tmp,0,0,mapN,mapN);
   c.strokeStyle='#a1e1e935';c.beginPath();
   for(let j=1;j<5;j++){const xy=mapN*j/5;c.moveTo(0,xy);c.lineTo(mapN,xy);c.moveTo(xy,0);c.lineTo(xy,mapN);}c.stroke();
   c.font='600 13px monospace';c.fillStyle='#e6f6eb';c.fillText('RELAY-I / POLAR GRID',12,22);
   for(let i=0;i<SITE.length;i++){
    const s=SITE[i],[x,y]=Q(s.x,s.y),sel=site===s;
    c.lineWidth=sel?2:1;c.strokeStyle=sel?'#ffdeb0':'#9adbe9';c.beginPath();c.arc(x,y,sel?12:8,0,2*Math.PI);c.stroke();
    c.fillStyle=sel?'#ffe3b4':'#c6edf1';c.fillText('ABC'[i],x+13,y-10);
   }
   const a=az*deg, dx=Math.sin(a),dy=-Math.cos(a),x=414,y=416; 
   c.strokeStyle='#ffe0a1';c.beginPath();c.moveTo(x-20*dx,y-20*dy);c.lineTo(x+26*dx,y+26*dy);
   c.lineTo(x+18*dx+6*dy,y+18*dy-6*dx);c.moveTo(x+26*dx,y+26*dy);c.lineTo(x+18*dx-6*dy,y+18*dy+6*dx);c.stroke();
   c.fillText('SUN',395,458);
  }
  const point=summarize(g,site.x,site.y,alt,az);
  $('[data-rp-alt-text]').textContent=alt+'°';
  $('[data-rp-direction-text]').textContent=az+'°';
  $('[data-rp-result]').textContent=site.name+' / '+(point.direct?'此刻见日':'此刻遮挡');
  $('[data-rp-detail]').textContent='地平仰角 '+point.limitDeg.toFixed(1)+'° · 见日 '+point.hits+'/24 方位';
  $('[data-rp-legend]').textContent=MODES[mode]+' · '+({instant:'亮部可见直射，暗部示意遮挡',coverage:'青色 0 / 24；暖色见日方位多',section:'金线 = 假设入射方向；青虚线 = 地形最高遮挡'}[mode]);
  $('[data-rp-explainer]').textContent=({instant:'相同太阳高度，拖动方位，可见坑壁与高脊的阴影位置移动。',coverage:'有些位置只在当前方位黑暗；青色表示这个高度下 24 个采样方位全被挡，不等于永远不见光。',section:'太阳仰角高于该方位地平仰角才见直射；稍改高度可看到金线越过坑缘。'})[mode];
  for(const b of $$('[data-rp-mode]'))b.setAttribute('aria-pressed',String(b.dataset.rpMode===mode));
  for(const b of $$('[data-rp-site]'))b.setAttribute('aria-pressed',String(b.dataset.rpSite===site.id));
 }
 for(const b of $$('[data-rp-mode]'))b.addEventListener('click',()=>{mode=b.dataset.rpMode;draw();});
 for(const b of $$('[data-rp-site]'))b.addEventListener('click',()=>{site=SITE.find(x=>x.id===b.dataset.rpSite);draw();});
 el.addEventListener('input',draw);azimuth.addEventListener('input',draw);draw();
}
export const syncRelayPolar=createObservationShell({id:ID,label:'观察 · Relay-I 极区斜光',matches:(s,b)=>s===SYSTEM&&b===ID,render});
