const CHORS_PATERA_CREDIT='Mura et al. (2024), Fig. 5 B/C · Juno/JIRAM (NASA/ASI)';
const CHORS_PATERA_LICENSE='https://creativecommons.org/licenses/by/4.0/';
const CHORS_PATERA_SOURCE='https://doi.org/10.1038/s43247-024-01486-5';

const NASA='https://science.nasa.gov/photojournal/juno-captures-lava-lake-chors-patera-on-io/';
const IO='https://science.nasa.gov/jupiter/jupiter-moons/io/facts/';
const LOKI='https://doi.org/10.1038/nature22339';
const mounts=new WeakMap(), W=288, H=164, T_REFERENCE=1450;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const lerp=(a,b,x)=>a+(b-a)*x;
const step=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function isCarinaLavaOrbit(system,id){return system==='carina'&&id==='carina-b';}

// Narrow-band blackbody sample normalized to the same wavelength at 1450 K.
// No absolute radiance calibration, atmosphere, reflected light, or emissivity fit.
export function lavaRelativeRadiance(temperature,wavelength){
  if(!(temperature>0&&wavelength>0))return 0;
  const x=14387.76877/wavelength;
  return Math.expm1(x/T_REFERENCE)/Math.expm1(x/temperature);
}
export function lavaCoolingAge(age,floor=655,opening=1350){
  return floor+(opening-floor)/Math.pow(1+5.4*clamp(age,0,1),1.15);
}
export function lavaBin(values,width,height,size){
  if(size<=1)return values;
  const out=new Float32Array(values.length);
  for(let y=0;y<height;y+=size)for(let x=0;x<width;x+=size){
    const endX=Math.min(width,x+size),endY=Math.min(height,y+size);
    let sum=0;
    for(let j=y;j<endY;j++)for(let i=x;i<endX;i++)sum+=values[j*width+i];
    const mean=sum/((endX-x)*(endY-y));
    for(let j=y;j<endY;j++)out.fill(mean,j*width+x,j*width+endX);
  }
  return out;
}

function hash(x,y){
  let n=Math.imul(x,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=step(0,1,x-i),v=step(0,1,y-j);
  return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v);
}
function rough(x,y){
  return .48*noise(x*7+17,y*8+11)+.26*noise(x*19+81,y*21-23)+.16*noise(x*44+7,y*53+12)+.10*noise(x*113+3,y*128+4);
}
function plate(x,y){
  let m=100,n=100;
  const a=Math.floor(x),b=Math.floor(y);
  for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
    const dx=x-(i+.14+.72*hash(i-39,j+11)),dy=y-(j+.14+.72*hash(i+19,j-70));
    const d=dx*dx+dy*dy;
    if(d<m){n=m;m=d;}else if(d<n)n=d;
  }
  return n-m;
}
function terrainMap(){
  const count=W*H, h=new Float32Array(count), dark=new Float32Array(count), rim=new Float32Array(count),
    lake=new Float32Array(count), crust=new Float32Array(count), crack=new Float32Array(count),
    renewal=new Float32Array(count), grain=new Float32Array(count);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=j*W+i,x=i/(W-1),y=j/(H-1),g=rough(x,y);
    const u=(x-.55+.13*(y-.48))/.303,v=(y-.50-.14*(x-.55))/.329;
    const ang=Math.atan2(v,u);
    const d=Math.hypot(u,v)-.092*Math.sin(3*ang+1)-.048*Math.sin(7*ang-1)-.032*Math.sin(13*ang)+.068*(g-.50);
    const floor=1-step(.979,1.018,d);
    const brink=floor*(1-step(.006,.041,Math.abs(d-.953)));
    const roughBed=plate((x+.12*g)*29,(y+.13*g)*20);
    const stutter=.43+.57*noise(x*65+3,y*71+1), line=(1-step(.012,.065,roughBed))*stutter;
    const cap=Math.exp(-.5*((x-.29)*3.8)**2-.5*((y-.37)*3.3)**2);
    const feeder=Math.abs(y-.49-.074*Math.sin(x*16+.7)-.22*(x-.36)+.09*(g-.45));
    const twig=1-step(.006,.034,feeder);
    dark[k]=clamp(.47+.30*g+.14*cap-.20*twig-.14*floor,0,1);
    rim[k]=brink*(.86+.14*stutter);
    lake[k]=floor;
    crust[k]=1-step(.77,1.06,d);
    grain[k]=g;
    crack[k]=floor*line;
    renewal[k]=clamp(.56+.32*Math.cos(ang*1.03+1.6)+.20*d+.20*(g-.52),0,1);
    h[k]=.096*g+(1-floor)*(.14+.08*cap)+.071*Math.exp(-Math.pow((d-1.059)*13,2))+.013*line*floor;
  }
  return {h,dark,rim,lake,crust,crack,renewal,grain};
}
function temperatures(map,phase){
  const result=new Float32Array(W*H);
  for(let i=0;i<result.length;i++){
    // Phase is a chosen local cooling state, not a period, speed or chronology.
    const age=clamp(.07+phase*.88-.16*map.renewal[i],0,1);
    const bed=lavaCoolingAge(age,650+46*map.grain[i],1290);
    const looseCracks=map.crack[i]*(1-age)*.22;
    const hot=1280+145*map.grain[i];
    const inside=lerp(bed,hot,clamp(map.rim[i]+looseCracks,0,1));
    result[i]=lerp(580+95*map.grain[i],inside,map.lake[i]);
  }
  return result;
}
const paletteL=[[8,12,31],[36,28,76],[119,43,104],[215,73,71],[255,161,88],[255,247,204]];
const paletteM=[[8,15,27],[17,40,63],[33,84,106],[62,146,142],[175,205,124],[244,243,190]];
function heatColor(palette,x){
  const s=(palette.length-1)*clamp(x,0,1),i=Math.min(palette.length-2,Math.floor(s)),f=s-i;
  return [lerp(palette[i][0],palette[i+1][0],f),lerp(palette[i][1],palette[i+1][1],f),lerp(palette[i][2],palette[i+1][2],f)];
}
function buildFrame(back,map,T,wavelength,size){
  const ctx=back.getContext('2d');
  const image=ctx.createImageData(W,H), rasterSamples=Float32Array.from(T,t=>lavaRelativeRadiance(t,wavelength));
  const grid=lavaBin(rasterSamples,W,H,size);
  const palette=wavelength===3.5?paletteL:paletteM;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=j*W+i,n=k*4;
    let color;
    if(wavelength){
      const t=.91*Math.pow(grid[k],.55);
      color=heatColor(palette,t);
    }else{
      const dx=map.h[k]-map.h[j*W+Math.max(0,i-1)],dy=map.h[k]-map.h[Math.max(0,j-1)*W+i];
      const light=clamp(.59+6.7*dx-7.5*dy,.33,1.22),g=map.grain[k],d=map.dark[k];
      const ember=step(1000,1420,T[k])*(.28+.72*map.lake[k]);
      const crust=map.crust[k]*(.08+.26*map.crack[k]);
      color=[(23+93*d+26*g-40*crust)*light+218*ember,
        (20+64*d+19*g-30*crust)*light+103*ember,
        (25+49*d+14*g-17*crust)*light+35*ember];
    }
    image.data[n]=color[0];image.data[n+1]=color[1];image.data[n+2]=color[2];image.data[n+3]=255;
  }
  ctx.putImageData(image,0,0);
  return grid;
}
function getProfile(values,row){
  const j=Math.round(row*(H-1));
  return values.subarray(j*W,(j+1)*W);
}
function drawMap(canvas,back,mode,row,coarse){
  const ctx=canvas.getContext('2d'),{width,height}=canvas;
  ctx.imageSmoothingEnabled=!coarse;ctx.drawImage(back,0,0,width,height);
  const y=row*(height-1);
  ctx.strokeStyle='#ffe6a7';ctx.lineWidth=1.2;ctx.setLineDash([5,5]);
  ctx.beginPath();ctx.moveTo(13,y);ctx.lineTo(width-13,y);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#06101bde';ctx.fillRect(12,height-40,width-24,28);
  ctx.font='14px system-ui';ctx.fillStyle='#fae6c5';
  ctx.fillText(mode==='surface'?'程序地形 · 塌陷湖缘、裂片状冷壳':
    `模拟红外 · ${mode==='short'?'3.5':'4.8'} µm · ${coarse?'像元内平均':'细采样'} · 非实测热图`,22,height-21);
}
function drawGraph(canvas,profile,coarse){
  const ctx=canvas.getContext('2d'),{width:w,height:h}=canvas;
  ctx.fillStyle='#0a1524';ctx.fillRect(0,0,w,h);
  const left=37, xMax=w-18, top=15, yMax=h-21;
  ctx.font='12px system-ui';ctx.lineWidth=1;
  for(const n of [0,.5,1]){
    const y=lerp(yMax,top,n);
    ctx.fillStyle='#aebed8';ctx.fillText(n.toFixed(1),8,y+4);
    ctx.strokeStyle='#314158';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(xMax,y);ctx.stroke();
  }
  ctx.fillStyle='#aebed8';ctx.fillText('剖面位置',xMax-50,h-5);
  ctx.strokeStyle='#ffc18a';ctx.lineWidth=2;ctx.beginPath();
  for(let i=0;i<profile.length;i++){
    const x=lerp(left,xMax,i/(profile.length-1)),y=lerp(yMax,top,clamp(profile[i],0,1));
    if(i===0)ctx.moveTo(x,y);else if(coarse){
      const last=lerp(yMax,top,clamp(profile[i-1],0,1));ctx.lineTo(x,last);ctx.lineTo(x,y);
    }else ctx.lineTo(x,y);
  }
  ctx.stroke();
}

const CSS_ID='carina-lava-observatory-css';
const CSS=`
.carina-lava-launch {box-sizing:border-box;border:1px solid #947d69;border-radius:.52rem;background:#241e29;color:#fff1df;min-height:40px;max-width:min(100%,18rem);font:600 .88rem system-ui;padding:.42rem .72rem;cursor:pointer}
.carina-lava-launch:hover,.carina-lava-launch:focus-visible {border-color:#ffb97e}
.carina-lava-launch--atlas {position:fixed;right:clamp(.5rem,2.7vw,2.4rem);bottom:clamp(9.35rem,19vh,12.6rem);z-index:1050}
.carina-lava-panel {position:fixed;box-sizing:border-box;inset:0;margin:auto;width:min(755px,calc(100% - 20px));max-width:calc(100% - 20px);max-height:calc(100% - 20px);overflow:auto;overscroll-behavior:contain;border:1px solid #867983;border-radius:1rem;background:linear-gradient(144deg,#271f2d,#141a2b 69%);color:#f7eff5;padding:1rem;box-shadow:0 .9rem 4rem #000b;font:15px/1.42 system-ui;color-scheme:dark}
.carina-lava-panel::backdrop {background:#080712d7}
.carina-lava-panel * {box-sizing:border-box;min-width:0}
.carina-lava-panel [hidden] {display:none!important}
.carina-lava-panel header {display:flex;align-items:start;justify-content:space-between;gap:1rem;margin-bottom:.62rem}
.carina-lava-panel h2 {margin:.1rem 0;font-size:clamp(1.13rem,4.1vw,1.68rem);line-height:1.24}
.carina-lava-eyebrow,.carina-lava-panel output {color:#ffd2a5;font-size:.81rem}
.carina-lava-panel nav {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.4rem;margin-bottom:.52rem}
.carina-lava-panel button {min-height:40px;border:1px solid #887c8d;border-radius:.48rem;background:#181e30;color:#f7eff5;padding:.35rem .56rem;font:inherit;font-size:.84rem;cursor:pointer}
.carina-lava-panel button[aria-pressed=true] {border-color:#ffba8d;color:#ffdcc3;background:#392c39}
.carina-lava-panel :focus-visible {outline:2px solid #ffce95;outline-offset:2px}
.carina-lava-panel canvas,.carina-lava-panel img {display:block;width:100%;height:auto;background:#101826;border:1px solid #75687c;border-radius:.65rem}
.carina-lava-panel .carina-lava-graph {margin-top:.39rem}
.carina-lava-panel img {width:min(100%,620px);margin:0 auto .48rem}
.carina-lava-panel .carina-lava-controls {display:grid;grid-template-columns:1fr 1fr auto;gap:.5rem;align-items:center;margin:.38rem 0}
.carina-lava-panel label {display:grid;grid-template-columns:auto minmax(45px,1fr);align-items:center;gap:.38rem;color:#d8cfdd;font-size:.8rem}
.carina-lava-panel input {width:100%;height:27px;accent-color:#ffba88;margin:0;touch-action:pan-y}
.carina-lava-panel p {margin:.34rem 0;color:#e3dce8;font-size:.86rem}
.carina-lava-panel a {color:#c4ddfb;overflow-wrap:anywhere;text-underline-offset:.12em}
.carina-lava-panel footer {border-top:1px solid #637c8b99;margin-top:.56rem;padding-top:.38rem;color:#c3b7cc;font-size:.78rem}
@media(max-width:480px){.carina-lava-panel {padding:.62rem}.carina-lava-panel nav {grid-template-columns:repeat(2,minmax(0,1fr))}.carina-lava-panel .carina-lava-controls {grid-template-columns:1fr 1fr}.carina-lava-panel .carina-lava-controls button {grid-column:1 / -1}}
`;
function style(doc){
  if(doc.getElementById(CSS_ID))return;
  const el=doc.createElement('style');el.id=CSS_ID;el.textContent=CSS;doc.head.append(el);
}
const modes=[['surface','虚构地形'],['short','3.5 µm 热像'],['long','4.8 µm 热像'],['io','木卫一实测对照']];
function openPanel(slot,reset){
  const {button}=slot,doc=button.ownerDocument,win=doc.defaultView;
  style(doc);reset?.();
  const dialog=doc.createElement('dialog');dialog.className='carina-lava-panel';
  dialog.setAttribute('aria-label','船底座 b 熔岩湖热扫描');
  dialog.innerHTML=`
    <header><div><div class="carina-lava-eyebrow">ATLAS 虚构行星 · 局部熔岩湖推演</div><h2>船底座 b · 热边和冷壳</h2></div><button type="button" data-carina-lava-close autofocus>关闭</button></header>
    <nav aria-label="熔岩湖观测方式"></nav>
    <section data-lake-model>
      <canvas width="576" height="328" class="carina-lava-map" role="img"></canvas>
      <canvas width="576" height="78" class="carina-lava-graph" role="img" aria-label="沿虚线的归一化辐亮度剖面"></canvas>
      <div class="carina-lava-controls">
        <label>横切位置 <input type="range" min="12" max="85" value="52" data-carina-lava-scan></label>
        <label>冷却阶段 <input type="range" min="0" max="100" value="63" data-carina-lava-age></label>
        <button type="button" data-carina-lava-bin aria-pressed="false">粗像元平均</button>
      </div>
      <output data-carina-lava-readout aria-live="polite"></output>
      <p>日照阴影仅为示意。红外图取两个中心波长的黑体抽样，亮度以各波长下 1,450 K 黑体值归一化。按面积平均的像元会掩掉窄热边，不能把亮度当作真实温度。阶段不是实际天数，也不是已证实的循环。</p>
    </section>
    <section data-lake-reference hidden>
      <img alt="木卫一 Chors Patera JIRAM M 波段两次真实辐亮度观测，右侧较薄的亮环围绕内部冷壳">
      <p><a href="${CHORS_PATERA_SOURCE}" target="_blank" rel="noopener noreferrer">${CHORS_PATERA_CREDIT}</a> · <a href="${CHORS_PATERA_LICENSE}" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 裁切与缩放</p>
      <p>木卫一 Chors Patera，Juno/JIRAM 测得 4.5–5.0 µm 波段辐亮度（假色，原图保留色标）。B：2023 年 5 月 16 日，约 10 km/像元；C：同年 10 月 15 日，约 3 km/像元。日期、视角也不同，不能将差异全归于分辨率。</p>
      <p>这里对照的是木卫一窄热边、低亮度湖心的观测，不是船底座 b 的影像，也不说明这颗虚构行星由木卫一式潮汐加热或有相同大气。新旧壳温度与机制不是实测结论。</p>
    </section>
    <footer><a href="${NASA}" target="_blank" rel="noopener noreferrer">NASA · Chors 红外观测</a> · <a href="${CHORS_PATERA_SOURCE}" target="_blank" rel="noopener noreferrer">JIRAM 原论文</a> · <a href="${IO}" target="_blank" rel="noopener noreferrer">木卫一潮汐供热</a> · <a href="${LOKI}" target="_blank" rel="noopener noreferrer">另一处：Loki 重铺研究</a></footer>
  `;
  const $=selector=>dialog.querySelector(selector);
  let mode='surface',coarse=false,frame=0,priorSignature='',map=null,grid=null;
  const raster=doc.createElement('canvas');raster.width=W;raster.height=H;
  const detectorButton=$('[data-carina-lava-bin]'), scan=$('[data-carina-lava-scan]'), age=$('[data-carina-lava-age]');
  const buttons=modes.map(([id,label])=>{
    const el=doc.createElement('button');el.type='button';el.dataset.carinaLavaMode=id;el.textContent=label;
    el.addEventListener('click',()=>{mode=id;refresh();});$('nav').append(el);return el;
  });
  function paint(){
    frame=0;
    if(!map)map=terrainMap();
    const p=Number(age.value)/100,row=Number(scan.value)/100;
    const wave=mode==='short'?3.5:mode==='long'?4.8:0;
    const signature=JSON.stringify([mode,p,coarse]);
    if(priorSignature!==signature){
      const T=temperatures(map,p);
      grid=buildFrame(raster,map,T,wave,wave&&coarse?18:1);
      priorSignature=signature;
    }
    const canvas=$('.carina-lava-map');
    drawMap(canvas,raster,mode,row,Boolean(wave&&coarse));
    canvas.setAttribute('aria-label',`程序绘制的熔岩湖 · ${wave?wave.toFixed(1)+' 微米模拟':'岩壳地形示意'} · 剖面高度 ${scan.value}%`);
    const profile=wave?getProfile(grid,row):null;
    if(profile)drawGraph($('.carina-lava-graph'),profile,coarse);
    $('[data-carina-lava-readout]').textContent=`横切 ${scan.value}% · 模型冷却阶段 ${age.value}%`+
      (profile?` · 剖面峰值 ${Math.max(...profile).toFixed(2)} Bλ(1450 K)`+(coarse?' · 18×18 样点/像元':' · 细采样'):'');
  }
  function refresh(){
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.carinaLavaMode===mode));
    $('[data-lake-model]').hidden=mode==='io';$('[data-lake-reference]').hidden=mode!=='io';
    $('.carina-lava-graph').hidden=detectorButton.hidden=mode==='surface';
    detectorButton.setAttribute('aria-pressed',String(coarse));
    if(frame){win.cancelAnimationFrame(frame);frame=0;}
    if(mode==='io'){
      const image=$('img');if(!image.hasAttribute('src'))import('./carina-lava-observation-image.js').then(({CHORS_PATERA_JPEG})=>{if(image.isConnected&&!image.hasAttribute('src'))image.src=CHORS_PATERA_JPEG;}).catch(()=>{});
      return;
    }
    frame=win.requestAnimationFrame(paint);
  }
  scan.addEventListener('input',refresh);age.addEventListener('input',refresh);
  detectorButton.addEventListener('click',()=>{coarse=!coarse;refresh();});
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  $('[data-carina-lava-close]').addEventListener('click',()=>dialog.close());
  const observer=win.MutationObserver? new win.MutationObserver(()=>{
    if(!button.isConnected&&dialog.open)dialog.close();
  }):null;
  dialog.addEventListener('close',()=>{
    if(frame)win.cancelAnimationFrame(frame);
    observer?.disconnect();dialog.remove();slot.dialog=null;
    if(button.isConnected)button.focus({preventScroll:true});
  },{once:true});
  doc.body.append(dialog);slot.dialog=dialog;dialog.showModal();refresh();
  if(button.parentNode)observer?.observe(button.parentNode,{childList:true});
}
function make(doc,id,reset,atlas=false){
  const button=doc.createElement('button');
  button.type='button';button.className='carina-lava-launch'+(atlas?' carina-lava-launch--atlas':'');
  button.textContent='熔岩湖热扫描';button.dataset.carinaLavaObservation=id;
  button.setAttribute('aria-haspopup','dialog');const slot={button,dialog:null};
  button.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation();});
  button.addEventListener('click',()=>{if(!slot.dialog)openPanel(slot,reset);});
  return slot;
}
export function createCarinaLavaObservation(id,reset,doc=globalThis.document){
  if(id!=='car-lava'||!doc)return null;
  style(doc);return make(doc,id,reset).button;
}
export function syncCarinaLavaObservation(app,system,id,reset){
  if(!app)return;
  const slot=mounts.get(app),selected=isCarinaLavaOrbit(system,id);
  if(slot&&selected)return;
  if(slot){slot.dialog?.close();slot.button.remove();mounts.delete(app);}
  if(!selected)return;
  const doc=app.ownerDocument;style(doc);
  const next=make(doc,id,reset,true);app.append(next.button);mounts.set(app,next);
}
