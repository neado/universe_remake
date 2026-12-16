import { createObservationShell } from '../_shared/shell.js';
const D=Math.PI/180, W=330, H=217;
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const craters = [
  [-.18,.07,.39,.115,.075,.1], [.58,-.26,.20,.07,.052,1.5], [-.72,-.43,.13,.08,.036,3],
  [.45,.34,.22,.085,.044,4], [-.62,.37,.15,.045,.023,1], [.05,-.52,.16,.065,.034,3.5],
  [.76,.48,.11,.04,.020,2.8], [-.32,-.58,.095,.031,.022,5], [-.30,.52,.073,.033,.012,2],
];
export function heightAt(x,y) {
  let h=.025*Math.sin(4*x+1.7*y)+.014*Math.cos(9*y-2*x)+.008*Math.sin(19*x+23*y)+.004*Math.cos(57*y+7*x);
  for (const [cx,cy,r,depth,rim,p] of craters) {
    const a=Math.atan2(y-cy,x-cx), d=Math.hypot(x-cx,y-cy)/(r*(1+.045*Math.cos(5*a+p)+.03*Math.cos(9*a-p)));
    h+=rim*Math.exp(-((d-.94)**2)/.026)-depth*Math.max(0,1-d*d)**1.12;
    if(r>.30)h+=.075*Math.exp(-((x-cx+.04)**2+1.6*(y-cy-.04)**2)/.008);
  }
  return h;
}
// Do not initialize a terrain lab while the player is elsewhere.
let pixels;
const terrainPixels=()=>pixels??=Array.from({length:W*H},(_,i)=>{
  const x=((i%W)+.5-W/2)/147,y=(H/2-((i/W|0)+.5))/147;
  const h=heightAt(x,y),dx=(heightAt(x+.004,y)-heightAt(x-.004,y))/.008,dy=(heightAt(x,y+.004)-heightAt(x,y-.004))/.008;
  const grains=.044*Math.sin(x*239+y*157)+.023*Math.cos(x*408-y*193);
  return [x,y,h,dx,dy,.46+.11*Math.sin(x*6+y*4)*Math.cos(y*10)+.083*Math.cos(x*19-y*16)+grains];
});
// Rays sample an immutable, non-aliased height grid rather than evaluating
// every crater for every ray step on each input event.
let grid;
const gridSize=431, spacing=.008, edge=(gridSize-1)*spacing/2;
function elevationGrid() {
  return grid??=(Float32Array.from({length:gridSize*gridSize},(_,i)=>heightAt((i%gridSize)*spacing-edge,Math.floor(i/gridSize)*spacing-edge)));
}
const shadowAt=(cached,x,y,h,c,s,m)=>{
  // The frame and all ray steps fit inside the precomputed grid.
  for(let d=.012;d<.55;d+=.015){
    const u=(x+d*c+edge)/spacing,v=(y+d*s+edge)/spacing,i=u|0,j=v|0, fx=u-i,fy=v-j;
    const k=j*gridSize+i,k2=k+gridSize;
    const z=(1-fy)*(cached[k]+fx*(cached[k+1]-cached[k]))+fy*(cached[k2]+fx*(cached[k2+1]-cached[k2]));
    if(z>h+m*d+.0013)return true;
  }
  return false;
};
export function map(mode,angle,azimuth){
  const a=angle*D,b=azimuth*D,c=Math.cos(b),s=Math.sin(b),m=Math.tan(a), col=new Uint8ClampedArray(W*H*4);
  const pix=terrainPixels(),cached=mode==='albedo'?null:elevationGrid();
  let shadow=0,lit=0;
  for(let i=0;i<pix.length;i++){
    const [x,y,h,dx,dy,al]=pix[i], normal=Math.max(0,(-dx*c*Math.cos(a)-dy*s*Math.cos(a)+Math.sin(a))/Math.hypot(1,dx,dy));
    const shade=cached!==null&&shadowAt(cached,x,y,h,c,s,m);
    shadow+=shade?1:0;
    lit+=shade?0:1;
    const l=clamp(mode==='albedo'?al:al*(shade?.13:.18+normal*1.25));
    const j=4*i;
    if(mode==='mask'){
      col[j]=shade?25:84+98*l;col[j+1]=shade?45:145+95*l;col[j+2]=shade?83:132+63*l;
    }else{
      col[j]=18+l*240;col[j+1]=17+l*206;col[j+2]=21+l*166;
      if(shade){col[j]-=4;col[j+2]+=11;}
    }
    col[j+3]=255;
  }
  return {col,shadow:shadow/(shadow+lit)};
}
const source='https://science.nasa.gov/photojournal/illumination-comparison-of-a-mare-crater/';
const modes={light:'直射日光',mask:'投影识别',albedo:'反照率对照'};
const make=(doc,tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e;};
export const syncAureliaObservation=createObservationShell({
 id:'edmunds-i',label:'Aurelia · 撞击坑光照实验',
 matches:(system,id)=>system==='gargantua'&&id==='edmunds-i',
 render({doc,dialog,body,heading,eyebrow}){
  eyebrow.textContent='埃德蒙兹 I / AURELIA · 虚构岩石卫星';
  heading.textContent='同一座坑，为什么忽明忽暗？';
  dialog.style.setProperty('--observation-accent','#ffc58a');
  dialog.style.setProperty('--observation-bg','#211e25');
  body.innerHTML=`<p>把光从侧面移到高处：坑缘、中央峰和坑底都不动，阴影却会退去。切到反照率，对比没有阴影时哪些斑纹仍在。</p>
   <div style="display:grid;gap:8px;grid-template-columns: minmax(0,1fr) minmax(0,.57fr);align-items:start">
     <figure style="margin:0;min-width:0"><canvas data-aurelia-map width="${W}" height="${H}" style="display:block;width:100%;border:1px solid #775c68;border-radius:10px;box-sizing:border-box" aria-label="虚构撞击坑群的俯瞰与阴影图" role="img"></canvas><figcaption>同一块示意地貌 · 北朝上 · 影线非地质边界</figcaption></figure>
     <figure style="margin:0;min-width:0"><svg data-aurelia-section viewBox="0 0 260 176" role="img" aria-label="东西地形剖面与光线" style="display:block;width:100%"></svg><figcaption>穿过大坑中央峰的剖面 · 高度夸张</figcaption></figure>
   </div>
   <div data-aurelia-modes style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0" role="group" aria-label="地貌观测模式"></div>
   <div style="display:grid;gap:8px;grid-template-columns:1fr 1fr">
     <label>太阳高度 <input aria-label="太阳高度" data-aurelia-elevation type="range" style="width:100%" min="6" max="72" value="9"></label>
     <label>入射方位 <input aria-label="入射方位" data-aurelia-azimuth type="range" style="width:100%" min="0" max="359" value="0"></label>
   </div>
   <output data-aurelia-readout aria-live="polite" style="display:block;margin-top:8px;color:#ffe1ac;font-weight:650"></output>
   <p data-aurelia-scope>真实参照：NASA LRO 用不同太阳高度拍摄同一月海撞击坑；低太阳突出高低起伏，高太阳更容易看到反照率差异。Aurelia 的地形、相对反照率、光角和阴影面积均是虚构模型，不是 NASA 测量、地质分类或可着陆判据。只建模单向光与简化遮挡，不垫入大气散射或热辐射。</p>`;
  const q=s=>body.querySelector(s);
  const src=make(doc,'a','NASA LRO · 同一月坑的照明对照');src.href=source;src.target='_blank';src.rel='noopener';q('[data-aurelia-scope]').after(src);
  let mode='light';const ctx=q('canvas').getContext('2d',{alpha:false}), elevation=q('[data-aurelia-elevation]'), azimuth=q('[data-aurelia-azimuth]');
  const update=()=>{
    const e=+elevation.value,a=+azimuth.value,{col,shadow}=map(mode,e,a);
    ctx.putImageData(new ImageData(col,W,H),0,0);
    const svg=q('svg'), sections=[];
    for(let i=0;i<=180;i++){const x=i/180*1.45-.88,y=heightAt(x,.07);sections.push(`${(21+i*1.21).toFixed(1)},${(99-y*245).toFixed(1)}`);}
    const sx=211-58*Math.cos(a*D),sy=76-48*Math.sin(e*D);
    svg.innerHTML=`<rect x="1" y="1" width="258" height="172" rx="12" fill="#101824" stroke="#6a5661"/><path d="M21 48H238M21 97H238M21 145H238" stroke="#424857" stroke-dasharray="4 5"/><polygon points="21,155 ${sections.join(' ')} 239,155" fill="#765346"/><polyline points="${sections.join(' ')}" fill="none" stroke="#efb794" stroke-width="2.5"/><circle cx="${sx}" cy="${sy}" r="8" fill="#ffd190"/><path d="M${sx} ${sy}L133 102" stroke="#ffd190" stroke-dasharray="5 4"/><text x="13" y="23" fill="#d0c5d0" font-size="13">剖面 · 光向投影示意</text><text x="15" y="164" fill="#d0c5d0" font-size="11">西</text><text x="231" y="164" fill="#d0c5d0" font-size="11">东</text>`;
    q('output').textContent=`太阳高度 ${e}° · 入射方位 ${a}°（东 0°、北 90°） · ${mode==='albedo'?'已关闭照明：只看模型反照率':`示意地块受遮挡 ${(shadow*100).toFixed(1)}%`}`;
    body.querySelectorAll('[data-aurelia-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.aureliaMode===mode)));
  };
  for(const [k,text] of Object.entries(modes)){
    const b=make(doc,'button',text);b.type='button';b.dataset.aureliaMode=k;q('[data-aurelia-modes]').append(b);
    b.addEventListener('click',()=>{mode=k;update()});
  }
  [elevation,azimuth].forEach(n=>n.addEventListener('input',update));
  return update;
 }
});
