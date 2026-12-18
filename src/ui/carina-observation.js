const MYSTIC_MOUNTAIN_IMAGE_CREDIT = 'NASA, ESA, M. Livio and the Hubble 20th Anniversary Team (STScI)';
const MYSTIC_MOUNTAIN_IMAGE_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
const MYSTIC_MOUNTAIN_IMAGE_SOURCE = 'https://esahubble.org/images/heic1007b/';

export const CARINA_DESIGN_K = 21500;
export const CARINA_CONTROL_K = 5800;
const HYDROGEN_EV = 13.5984346, KB_EV_K = 8.617333262e-5;
const DEFAULT_TAU = 2.8;
const mounts = new WeakMap();
const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
const lerp = (a,b,t) => a+(b-a)*t;
const ease = x => x*x*(3-2*x);

export function carinaPhotonFraction(temperatureK) {
  if (!Number.isFinite(temperatureK) || temperatureK <= 0) return 0;
  // Number weighting (not energy): ∫[a,∞) x²/(exp(x)-1) dx / (2 ζ(3)).
  // Expansion is exponentially convergent at both toy temperatures.
  const a=HYDROGEN_EV/(KB_EV_K*temperatureK);
  if (a>740) return 0;
  let sum=0;
  for (let n=1;n<=256;n++) {
    const term=Math.exp(-n*a)*(a*a/n+2*a/(n*n)+2/(n*n*n));
    sum+=term;
    if (term<1e-14) break;
  }
  return clamp(sum/2.4041138063191885,0,1);
}
export function carinaTransmission(tau,column=1) {
  return Math.exp(-clamp(tau,0,6)*clamp(column,0,1));
}
export function isCarinaOrbit(systemId,bodyId) {
  return systemId==='carina' && bodyId==='carina-star';
}

const referenceFraction = carinaPhotonFraction(CARINA_DESIGN_K);
function hash(x,y) {
  let n=Math.imul(x,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y) {
  const a=Math.floor(x),b=Math.floor(y),u=ease(x-a),v=ease(y-b);
  return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),v);
}
function relief(x,y) {
  return .48*noise(x*5.7+11,y*6.0+17)+.27*noise(x*13.1+3,y*16+3)
    +.16*noise(x*31+17,y*37+12)+.09*noise(x*69.9-5,y*83+13);
}
const clumps=[
  [.454,.83,.127,.28,-.23,1.05], [.522,.65,.072,.208,.20,1.04],
  [.441,.482,.066,.164,-.19,.89], [.405,.30,.052,.102,-.16,1.01],
  [.395,.204,.033,.060,.24,1.09], [.579,.51,.054,.142,.32,.93],
  [.603,.386,.035,.092,.24,.75], [.617,.309,.024,.055,.40,.80],
  [.353,.766,.112,.147,.41,.75], [.496,.95,.183,.135,.18,.95],
];
function densityAt(x,y,rough) {
  let max=0,sum=0;
  for (const [cx,cy,sx,sy,skew,amplitude] of clumps) {
    const v=(y-cy)/sy,u=(x-cx-(y-cy)*skew)/sx;
    const z=amplitude*Math.exp(-1.28*(u*u+v*v));
    max=Math.max(max,z); sum+=z;
  }
  return clamp((max+.06*sum+(rough-.52)*.95-.15)*1.1,0,1);
}
function makeField(w,h) {
  const density=new Float32Array(w*h), texture=new Float32Array(w*h),
    fromLeft=new Float32Array(w*h), fromRight=new Float32Array(w*h);
  let maximum=0;
  for(let j=0;j<h;j++) {
    let sum=0;
    for(let i=0;i<w;i++){
      const k=j*w+i,x=i/(w-1),y=j/(h-1),t=relief(x,y);
      texture[k]=t; density[k]=densityAt(x,y,t);
      fromLeft[k]=sum+density[k]*.5;sum+=density[k];
    }
    maximum=Math.max(maximum,sum);
    for(let i=0;i<w;i++){
      const k=j*w+i; fromRight[k]=sum-fromLeft[k];
    }
  }
  for(let k=0;k<density.length;k++){fromLeft[k]/=maximum;fromRight[k]/=maximum;}
  return {density,texture,fromLeft,fromRight};
}
function strokeArrow(ctx,x,y,dx) {
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y);
  ctx.lineTo(x+dx-Math.sign(dx)*7,y-3);ctx.moveTo(x+dx,y);
  ctx.lineTo(x+dx-Math.sign(dx)*7,y+3);ctx.stroke();
}
function paint(canvas,field,{tau,temperature,reverse,transport}) {
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const {width:w,height:h}=canvas;
  const pixels=ctx.createImageData(w,h);
  const col=reverse?field.fromRight:field.fromLeft, incoming=carinaPhotonFraction(temperature)/referenceFraction;
  const hot=temperature===CARINA_DESIGN_K, starX=reverse?.849:.151;
  for(let j=0;j<h;j++){
    const y=j/(h-1);
    for(let i=0;i<w;i++){
      const x=i/(w-1),k=j*w+i,n=4*k,d=field.density[k],rough=field.texture[k];
      const lit=Math.exp(-tau*col[k]), shadow=1-lit;
      if(transport){
        const frac=lit*incoming;
        const veil=(1-frac)*.22,highlight=(.16+.84*frac);
        pixels.data[n]=8+150*highlight+37*d;
        pixels.data[n+1]=17+168*highlight-14*shadow+19*d;
        pixels.data[n+2]=38+188*highlight+22*veil;
      }else{
        const sx=(x-starX)*1.55, sy=y-.276;
        const r=Math.hypot(sx,sy);
        const glare=Math.exp(-r*14)*(1+.24*(rough-.5));
        const core=1-ease(clamp((r-.020)/.018,0,1));
        const spike=.12*Math.exp(-r*9)*(Math.exp(-Math.abs(sx)*540)+Math.exp(-Math.abs(sy)*455));
        const dust=clamp(d*(.66+.57*rough),0,1);
        // A thin excited skin is brightest where incoming photons are still
        // plentiful but material is present. It is not a calibrated line map.
        const skin=clamp(3.1*incoming*Math.exp(-tau*col[k]*3.9)*dust*(1-Math.exp(-tau*.53)),0,1);
        const thread=(.40+rough)*Math.exp(-Math.pow((d-.28)*5.4,2));
        const shell=skin*(.80+.25*thread);
        const mist=(.3+rough*.74)*Math.exp(-Math.pow((y-.47+(x-.48)*.24)*3.3,2))*(1-.78*d);
        const blues=hot?[120,161,238]:[208,174,126];
        const edge=hot?[222,128,93]:[136,115,92];
        const background=[8+17*mist,13+21*mist,27+38*mist];
        const albedo=[57,47,58];
        const src=core*.88+glare*.66+spike;
        for(let c=0;c<3;c++) pixels.data[n+c]=background[c]*(1-.64*d)*(1-.43*shadow)
            +albedo[c]*Math.pow(dust,1.6)*(.27+.65*lit)+edge[c]*shell
            +blues[c]*src+core*55;
      }
      pixels.data[n+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  if(transport) {
    ctx.fillStyle='#081423e8';ctx.fillRect(12,h-51,w-24,39);
    ctx.strokeStyle='#fff6d6';ctx.lineWidth=1.2;
    const y0=Math.round(h*.585);
    ctx.setLineDash([5,5]);ctx.beginPath();ctx.moveTo(16,y0);ctx.lineTo(w-16,y0);ctx.stroke();ctx.setLineDash([]);
    for(const y of [h*.45,h*.58,h*.70]) strokeArrow(ctx,reverse?w-35:35,y,reverse?-39:39);
    ctx.font='16px system-ui';ctx.fillStyle='#fae8bf';ctx.fillText('同一剖面 · 浅亮处余下更多电离光子',22,h-25);
  }else{
    for(let i=0;i<97;i++){
      const x=hash(i,83)*w,y=hash(i,113)*h,k=Math.min(w*h-1,Math.floor(y)*w+Math.floor(x));
      if(field.density[k]>.16)continue;
      const alpha=(.11+hash(i,137)*.55)*Math.exp(-tau*col[k]/4.5);
      ctx.fillStyle='rgba(203,228,255,'+alpha.toFixed(3)+')';
      const size=.35+1.06*hash(i,195)**3;ctx.fillRect(x,y,size,size);
    }
    ctx.fillStyle='#081423de';ctx.fillRect(12,h-43,w-24,31);
    ctx.font='16px system-ui';ctx.fillStyle='#fae8bf';
    ctx.fillText('程序绘制 · 入射照明、受光边缘、背光阴影',21,h-23);
    ctx.strokeStyle='#ffdda1';ctx.lineWidth=1.2;
    strokeArrow(ctx,w*starX,h*.43,reverse?-39:39);
  }
}

const CSS_ID='carina-observation-css';
const CSS=`
.carina-launch {box-sizing:border-box;min-height:40px;max-width:min(100%,18rem);border:1px solid #789bbb;border-radius:.52rem;background:#112638;color:#eef7ff;font:600 .9rem system-ui;padding:.47rem .76rem;cursor:pointer;text-align:center}
.carina-launch:hover,.carina-launch:focus-visible {border-color:#ffd196;color:#ffddaa}
.carina-launch--atlas {position:fixed;right:clamp(.5rem,2.7vw,2.4rem);bottom:clamp(9.35rem,19vh,12.6rem);z-index:1050}
.carina-panel {position:fixed;box-sizing:border-box;inset:0;margin:auto;width:min(720px,calc(100% - 20px));max-width:calc(100% - 20px);max-height:calc(100% - 20px);overflow:auto;overscroll-behavior:contain;border:1px solid #789bbb;border-radius:1rem;background:linear-gradient(141deg,#14293e,#101a2a 74%);color:#edf5ff;padding:1rem;box-shadow:0 .9rem 4rem #000b;font:15px/1.46 system-ui;color-scheme:dark}
.carina-panel::backdrop {background:#020710cb}
.carina-panel * {box-sizing:border-box;min-width:0}
.carina-panel [hidden] {display:none!important}
.carina-panel header {display:flex;align-items:flex-start;gap:1rem;justify-content:space-between;margin-bottom:.66rem}
.carina-panel h2 {margin:.08rem 0;font-size:clamp(1.16rem,4.1vw,1.66rem);line-height:1.25}
.carina-panel .carina-overline,.carina-panel output {color:#ffdc9f;font-size:.82rem}
.carina-panel nav,.carina-panel .carina-controls,.carina-panel .carina-presets {display:flex;align-items:center;flex-wrap:wrap;gap:.4rem}
.carina-panel button {min-height:40px;border:1px solid #7797b4;border-radius:.49rem;background:#0e1c2d;color:#edf5ff;padding:.35rem .66rem;font:inherit;font-size:.87rem;cursor:pointer}
.carina-panel nav button {flex:1 1 auto}
.carina-panel button[aria-pressed=true] {border-color:#ffce88;color:#ffe4ae;background:#273b4d}
.carina-panel :focus-visible {outline:2px solid #fbd58d;outline-offset:2px}
.carina-panel canvas,.carina-panel .carina-images {display:block;width:100%;margin:.66rem auto .46rem;border:1px solid #516d86;border-radius:.7rem;background:#060e20}
.carina-panel .carina-controls label {flex:1 1 11rem;display:grid;grid-template-columns:auto minmax(68px,1fr);align-items:center;gap:.38rem;color:#c7d7e7;font-size:.82rem}
.carina-panel input[type=range] {width:100%;height:27px;accent-color:#ffc870;margin:0;touch-action:pan-y}
.carina-panel output {display:block;margin:.46rem 0 .16rem}
.carina-panel p,.carina-panel ul {margin:.37rem 0;color:#d1dfec;font-size:.87rem}
.carina-panel a {color:#a9d9f7;text-underline-offset:.12em;overflow-wrap:anywhere}
.carina-panel footer {border-top:1px solid #637c8b99;margin-top:.57rem;padding-top:.44rem;color:#a9bdcf;font-size:.83rem}
.carina-panel .carina-images {width:min(100%,370px);aspect-ratio:472/647;max-width:min(370px,calc(53vh * 472 / 647));position:relative;overflow:hidden;margin-top:.55rem;isolation:isolate}
.carina-panel .carina-images img {inset:0;position:absolute;width:100%;height:100%;object-fit:cover}
.carina-panel .carina-visible {clip-path:inset(0 calc(100% - var(--carina-split,50%)) 0 0)}
.carina-panel .carina-seam {position:absolute;inset:0 auto 0 var(--carina-split,50%);width:2px;background:#ffe1a4;box-shadow:0 0 6px #020608;pointer-events:none}
.carina-panel .carina-image-tag {position:absolute;top:6px;padding:.15rem .34rem;color:#fff4d4;background:#080e1ce5;border-radius:.3rem;font-size:.68rem}
.carina-panel .carina-image-tag:first-of-type {left:6px}.carina-panel .carina-image-tag:last-of-type {right:6px}
.carina-panel .carina-credit {font-size:.78rem;margin:.38rem 0}
.carina-panel .carina-id-list {display:grid;gap:.38rem;padding:0;list-style:none}
.carina-panel .carina-id-list li {padding:.5rem .65rem;background:#102238;border:1px solid #45637d;border-radius:.42rem}
@media(max-width:460px){.carina-panel {padding:.66rem}.carina-panel nav button,.carina-panel .carina-controls button {font-size:.81rem}.carina-panel header {gap:.6rem}.carina-panel .carina-images {max-width:calc(46vh * 472 / 647)}}
`;

function addStyle(doc){
  if(doc.getElementById(CSS_ID))return;
  const stylesheet=doc.createElement('style');stylesheet.id=CSS_ID;stylesheet.textContent=CSS;doc.head.append(stylesheet);
}
const modes=[['model','照明与阴影模型'],['hubble','Hubble 双波段实拍'],['identity','四个名称怎么区分']];
const NIST='https://physics.nist.gov/cgi-bin/ASD/ie.pl?at_num_out=on&el_name_out=on&shells_out=on&spectra=H-Og+i&units=1';
const NSTAR='https://arxiv.org/abs/astro-ph/0611891';
const HST='https://science.nasa.gov/asset/hubble/comparison-views-of-mystic-mountain/';
const ETA='https://science.nasa.gov/svs/eta-carinaes-homunculus-nebula-now-in-3d/';
const M16='https://science.nasa.gov/asset/hubble/eagle-nebula-pillars-of-creation/';
const NGC3324='https://science.nasa.gov/asset/webb/cosmic-cliffs-in-the-carina-nebula-nircam-image/';

function bindPanel(slot,reset) {
  const {button}=slot,doc=button.ownerDocument,win=doc.defaultView;
  addStyle(doc);reset?.();
  const panel=doc.createElement('dialog');panel.className='carina-panel';
  panel.setAttribute('aria-label','船底座主星：光怎样穿过尘柱');
  panel.innerHTML=`
    <header><div><div class="carina-overline">ATLAS 虚构主星 · 设定 B2 IV 蓝白亚巨星</div><h2>船底座主星 · 光怎样穿过尘柱</h2></div><button type="button" data-carina-close autofocus>关闭</button></header>
    <nav aria-label="船底座观测模式"></nav>
    <section data-carina-section="model">
      <canvas width="616" height="336" role="img" aria-label="入射光照亮尘柱边沿并在另一侧留下阴影的程序切面"></canvas>
      <div class="carina-controls">
        <label>光学深度 τ <input type="range" min="0" max="6" step=".1" value="2.8" data-carina-tau></label>
        <button type="button" data-carina-temperature aria-pressed="false">低温对照</button>
        <button type="button" data-carina-direction aria-pressed="false">调换入射侧</button>
        <button type="button" data-carina-transport aria-pressed="false">光子透过图</button>
      </div>
      <output data-carina-readout aria-live="polite"></output>
      <p>氢电离需要至少 13.6 eV（约 91.2 nm 或更短）。同样总光子数下，比一比热星和低温对照。明边与阴影是灰色吸收剖面示意；黑体并不是早 B 型恒星的实测光谱。</p>
    </section>
    <section data-carina-section="hubble" hidden>
      <div class="carina-images" aria-label="Hubble 对真实 Mystic Mountain 尘柱的可见光与近红外假色对照">
        <img class="carina-infrared" alt="Hubble 近红外实拍：尘柱内外更多的恒星显现">
        <img class="carina-visible" alt="Hubble 可见光实拍：致密尘柱的轮廓和受光边缘">
        <i class="carina-seam" aria-hidden="true"></i>
        <span class="carina-image-tag" data-carina-visible-tag>可见光</span><span class="carina-image-tag" data-carina-ir-tag>近红外</span>
      </div>
      <div class="carina-controls">
        <label>拖动分界 <input type="range" min="0" max="100" value="50" data-carina-wipe></label>
        <div class="carina-presets" aria-label="选择波段"><button type="button" data-carina-split="100">可见光</button><button type="button" data-carina-split="50">并看</button><button type="button" data-carina-split="0">近红外</button></div>
      </div>
      <p class="carina-credit"><a href="${MYSTIC_MOUNTAIN_IMAGE_SOURCE}" target="_blank" rel="noopener noreferrer">${MYSTIC_MOUNTAIN_IMAGE_CREDIT}</a> · <a href="${MYSTIC_MOUNTAIN_IMAGE_LICENSE}" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · 裁切与缩放</p>
      <p>真实 Mystic Mountain，位于船底座星云，距地球约 7,500 光年。Hubble/WFC3 假色：可见光 502/657/673 nm，近红外 1.26/1.28/1.64 μm；不是上方虚构恒星拍到的场景。切换寻找红外下显露的背景星与星柱内恒星。</p>
    </section>
    <section data-carina-section="identity" hidden>
      <ul class="carina-id-list">
        <li><strong>船底座主星（ATLAS）</strong>：虚构 B2 IV 亚巨星及行星系，两入口是同一设定；不是海山二。</li>
        <li><strong>海山二（η Carinae）</strong>：真实大质量双星；19 世纪大爆发喷出的气体和尘埃形成它自己的双叶小人星云，不是整片船底座星云。</li>
        <li><strong>Mystic Mountain</strong>：船底座星云中的真实孕星尘柱；<a href="${NGC3324}" target="_blank" rel="noopener noreferrer">Webb 的 Cosmic Cliffs</a> 拍摄的是同一复杂区内另一个目标 NGC 3324 的边缘。</li>
        <li><strong>创生之柱（Pillars of Creation）</strong>：是鹰状星云 M16 的另一个观测目标，不在船底座星云。</li>
      </ul>
    </section>
    <footer><a href="${HST}" target="_blank" rel="noopener noreferrer">Hubble 波段与观测原档</a> · <a href="${ETA}" target="_blank" rel="noopener noreferrer">海山二与小人星云</a> · <a href="${M16}" target="_blank" rel="noopener noreferrer">M16 创生之柱</a> · <a href="${NIST}" target="_blank" rel="noopener noreferrer">氢电离能</a> · <a href="${NSTAR}" target="_blank" rel="noopener noreferrer">真实早 B 型恒星大气模型</a></footer>
  `;
  const $=sel=>panel.querySelector(sel);
  const canvas=$('canvas'), range=$('[data-carina-tau]'), wipe=$('[data-carina-wipe]'), imageFrame=$('.carina-images');
  const reverseButton=$('[data-carina-direction]'), tempButton=$('[data-carina-temperature]'), transportButton=$('[data-carina-transport]');
  const visiblePhoto=$('.carina-visible'), irPhoto=$('.carina-infrared');
  let mode='model',temperature=CARINA_DESIGN_K,reverse=false,transport=false,field=null,frame=0;
  const buttons=modes.map(([id,title])=>{
    const b=doc.createElement('button');b.type='button';b.dataset.carinaMode=id;b.textContent=title;
    b.addEventListener('click',()=>{mode=id;update();});
    $('nav').append(b);return b;
  });
  function updateSplit(){
    const v=Number(wipe.value);
    imageFrame.style.setProperty('--carina-split',v+'%');
    $('[data-carina-visible-tag]').hidden=v<18;
    $('[data-carina-ir-tag]').hidden=v>82;
    $('.carina-seam').hidden=(v===0||v===100);
    wipe.setAttribute('aria-valuetext',v===100?'全可见光':v===0?'全近红外':('左幅 '+v+'% 可见光，右幅近红外'));
    for(const b of panel.querySelectorAll('[data-carina-split]'))b.setAttribute('aria-pressed',String(v===Number(b.dataset.carinaSplit)));
  }
  function update(){
    for(const b of buttons)b.setAttribute('aria-pressed',String(mode===b.dataset.carinaMode));
    for(const s of panel.querySelectorAll('[data-carina-section]'))s.hidden=s.dataset.carinaSection!==mode;
    if(frame){win.cancelAnimationFrame(frame);frame=0;}
    if(mode==='hubble'){
      if(!visiblePhoto.hasAttribute('src')||!irPhoto.hasAttribute('src')){
        import('./carina-observation-images.js').then(({MYSTIC_MOUNTAIN_VISIBLE_JPEG,MYSTIC_MOUNTAIN_INFRARED_JPEG})=>{
          if(visiblePhoto.isConnected&&!visiblePhoto.hasAttribute('src'))visiblePhoto.src=MYSTIC_MOUNTAIN_VISIBLE_JPEG;
          if(irPhoto.isConnected&&!irPhoto.hasAttribute('src'))irPhoto.src=MYSTIC_MOUNTAIN_INFRARED_JPEG;
        }).catch(()=>{});
      }
      updateSplit();
    }
    if(mode!=='model')return;
    const tau=Number(range.value);
    const pct=100*carinaPhotonFraction(temperature);
    $('[data-carina-readout]').textContent=temperature.toLocaleString('en-US')+' K · 入射光子中电离份额 '
      +(pct<.01?pct.toPrecision(2):pct.toFixed(2))+'% · 最厚路径穿透 '+(100*carinaTransmission(tau)).toFixed(1)+'%';
    range.setAttribute('aria-valuetext','光学深度 '+tau.toFixed(1));
    reverseButton.setAttribute('aria-pressed',String(reverse));
    tempButton.setAttribute('aria-pressed',String(temperature===CARINA_CONTROL_K));
    transportButton.setAttribute('aria-pressed',String(transport));
    canvas.setAttribute('aria-label',(transport?'电离光子透过率假色图':'尘柱亮边与背光阴影程序绘制')+'；光从'+(reverse?'右侧':'左侧')+'进入；光学深度 '+tau.toFixed(1));
    frame=win.requestAnimationFrame(()=>{
      frame=0;if(!field)field=makeField(canvas.width,canvas.height);
      paint(canvas,field,{tau,temperature,reverse,transport});
    });
  }
  range.addEventListener('input',update);wipe.addEventListener('input',updateSplit);
  reverseButton.addEventListener('click',()=>{reverse=!reverse;update();});
  tempButton.addEventListener('click',()=>{temperature=temperature===CARINA_DESIGN_K?CARINA_CONTROL_K:CARINA_DESIGN_K;update();});
  transportButton.addEventListener('click',()=>{transport=!transport;update();});
  for(const b of panel.querySelectorAll('[data-carina-split]'))b.addEventListener('click',()=>{wipe.value=b.dataset.carinaSplit;updateSplit();});
  panel.addEventListener('keydown',event=>event.stopPropagation());
  $('[data-carina-close]').addEventListener('click',()=>panel.close());
  const observer=win.MutationObserver?new win.MutationObserver(()=>{
    if(!button.isConnected&&panel.open)panel.close();
  }):null;
  panel.addEventListener('close',()=>{
    if(frame)win.cancelAnimationFrame(frame);
    observer?.disconnect();panel.remove();slot.panel=null;
    if(button.isConnected)button.focus({preventScroll:true});
  },{once:true});
  doc.body.append(panel);slot.panel=panel;panel.showModal();update();
  if(button.parentNode)observer?.observe(button.parentNode,{childList:true});
}
function makeButton(doc,bodyId,reset,atlas) {
  const button=doc.createElement('button');button.type='button';
  button.className='carina-launch'+(atlas?' carina-launch--atlas':'');
  button.dataset.carinaObservation=bodyId;button.textContent='蓝星与尘柱观测';
  button.setAttribute('aria-haspopup','dialog');
  const slot={button,panel:null};
  button.addEventListener('keydown',event=>{if(event.code==='Enter'||event.code==='Space')event.stopPropagation();});
  button.addEventListener('click',()=>{if(!slot.panel)bindPanel(slot,reset);});
  return slot;
}
export function createCarinaObservation(bodyId,reset,doc=globalThis.document) {
  if(bodyId!=='car-star'||!doc)return null;
  addStyle(doc);return makeButton(doc,bodyId,reset,false).button;
}
export function syncCarinaObservation(app,systemId,bodyId,reset) {
  if(!app)return;
  const existing=mounts.get(app),selected=isCarinaOrbit(systemId,bodyId);
  if(selected&&existing)return;
  if(existing){
    existing.panel?.close();existing.button.remove();mounts.delete(app);
  }
  if(!selected)return;
  const doc=app.ownerDocument;
  addStyle(doc);const slot=makeButton(doc,bodyId,reset,true);app.append(slot.button);mounts.set(app,slot);
}
