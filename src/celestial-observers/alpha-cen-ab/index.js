const GALILEO_CREDIT='NASA/JPL-Caltech';
const GALILEO_POLICY='https://www.jpl.nasa.gov/jpl-image-use-policy/';
const GALILEO_SOURCE='https://www.jpl.nasa.gov/images/pia01114-using-methane-absorption-to-probe-jupiters-atmosphere/';

const ID='alpha-cen-ab', SYSTEM='alpha-centauri';
const NASA='https://science.nasa.gov/asset/hubble/jupiters-great-red-spot/';
const PAPER='https://doi.org/10.3847/1538-4365/ab775f';
const WIDTH=548, HEIGHT=316, CX=274, CY=156, R=168, POLAR=.90;
const PI=Math.PI, TAU=2*PI, RAD=PI/180;
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
const mix=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
const wrap=a=>a-TAU*Math.floor((a+PI)/TAU);
const slots=new WeakMap();

export const cloudProbes=Object.freeze({
  gap:Object.freeze({label:'北赤道云隙',lon:-24,lat:11}),
  bank:Object.freeze({label:'北部高云',lon:45,lat:18}),
  storm:Object.freeze({label:'南部涡心',lon:29,lat:-24}),
});
export function isAlphaCenOuterOrbit(system,id){return system===SYSTEM&&id===ID;}
function hash(x,y) {
  const a=Math.imul(x,374761393)+Math.imul(y,668265263),b=Math.imul(a^(a>>>13),1274126177);
  return ((b^(b>>>16))>>>0)/4294967295;
}
function noise(lon,lat,n,m,seed) {
  const x=(lon/TAU+.5)*n, y=(lat/PI+.5)*m;
  const a=Math.floor(x),b=Math.floor(y),u=sstep(0,1,x-a),v=sstep(0,1,y-b);
  const ai=((a%n)+n)%n,bi=(ai+1)%n;
  return mix(mix(hash(ai+seed,b),hash(bi+seed,b),u),mix(hash(ai+seed,b+1),hash(bi+seed,b+1),u),v);
}
const swirls=[[29,-24,22,9,3.5,1],[-81,28,18,9,-3.1,.76],[123,-37,16,8,2.9,.66],[-147,-14,18,8,-2.9,.74]];
function distort(lon,lat) {
  let x=lon,y=lat,eye=0,curl=0;
  for(const [lonDeg,latDeg,w,h,strength,ampl] of swirls) {
    const a=wrap(x-lonDeg*RAD)/(w*RAD),b=(y-latDeg*RAD)/(h*RAD);
    const r=a*a+b*b;
    if(r>10)continue;
    const t=strength*Math.exp(-r*.56);
    x+=(a*(Math.cos(t)-1)-b*Math.sin(t))*w*RAD;
    y+=(a*Math.sin(t)+b*(Math.cos(t)-1))*h*RAD;
    const filament=.5+.5*Math.sin(13*Math.sqrt(r)+2.0*Math.atan2(b,a)-2.2*t);
    eye=Math.max(eye,ampl*Math.exp(-r*1.65));
    curl+=ampl*(filament-.52)*Math.exp(-r*.72);
  }
  return {x,y,eye,curl};
}
function blob(lon,lat,lx,ly,wx,wy) {
  return Math.exp(-.5*(wrap(lon-lx*RAD)/(wx*RAD))**2-.5*((lat-ly*RAD)/(wy*RAD))**2);
}
export function alphaCloudField(lonDegrees,latDegrees) {
  const lon=lonDegrees*RAD,lat=latDegrees*RAD;
  const d=distort(lon,lat);
  const b=noise(d.x,d.y,24,37,11), n=noise(d.x,d.y,71,131,37), p=noise(d.x,d.y,142,211,56);
  const warped=d.y+.043*(b-.5)+.021*(n-.5)+.004*Math.sin(d.x*14);
  const ribbon=.51*Math.cos(warped*19.4+.31*Math.sin(d.x*7))+.31*Math.cos(warped*30.3+.47*Math.cos(d.x*5))+
    .18*Math.cos(warped*66+1.14*Math.sin(d.x*12));
  const bank=blob(lon,lat,45,18,14,7);
  const gap=clamp(blob(lon,lat,-24,11,8,3.3)*.98+blob(lon,lat,-40,10,11,2.4)*.33+
    blob(lon,lat,63,-8,12,3.7)*.79+blob(lon,lat,102,12,8,4)*.81+
    blob(lon,lat,-74,-16,8,3.2)*.68+blob(lon,lat,-131,1,10,3.6)*.69,0,1);
  const gapFilaments=clamp(gap*(.94+.16*n+.13*d.curl),0,1);
  const tau=clamp((1.5+.69*ribbon+.63*(b-.5)+.56*(n-.5)+.23*(p-.5)+.86*bank+
    .78*d.eye+.66*d.curl)*(1-.96*gapFilaments)+.045,.04,3.6);
  const high=clamp(.35+.24*ribbon+.26*(b-.5)+.14*(n-.5)+.57*bank+.31*d.eye-
    .33*gapFilaments+.13*d.curl,0,1);
  const pigment=clamp(.54-.25*ribbon-.31*(n-.5)-.16*(p-.5)+.38*d.eye+.19*d.curl,0,1);
  return {tau,high,pigment,weather:clamp(.56*b+.29*n+.15*p+.22*d.curl,0,1)};
}
const B_CLOUD=Math.expm1(14387.77/(4.7*225))/Math.expm1(14387.77/(4.7*165));
export function alphaCloudSpectrum(field,opticalScale=1,emissionCosine=1) {
  const mu=clamp(emissionCosine,.14,1),tau=field.tau*clamp(opticalScale,.35,2.2);
  const cover=-Math.expm1(-1.06*tau/mu);
  const escape=Math.exp(-tau/mu);
  // Toy formal solution with a constant-temperature cloud over a warm source.
  const thermal=escape+(1-escape)*B_CLOUD;
  const visible=.115+.885*cover;
  // Two illustrative reflecting heights in a strong methane band; no spectra fit.
  const methane=(.18+.80*field.high)*Math.exp(-.24/mu)+
    (.82-.80*field.high)*cover*Math.exp(-2.65/mu);
  return {visible,methane,thermal,escape,tau};
}
const C_METH=[[18,20,46],[49,43,88],[85,91,143],[138,163,201],[229,229,249]];
const C_HEAT=[[17,12,29],[72,33,52],[151,49,50],[244,117,49],[255,229,163],[255,253,224]];
function color(stops,t) {
  const v=clamp(t,0,1)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(v)),u=v-i;
  return stops[i].map((a,c)=>mix(a,stops[i+1][c],u));
}
function disk(lat,lon) {
  const cosine=Math.cos(lat),z=cosine*Math.cos(lon);
  return z>=0?{x:CX+R*cosine*Math.sin(lon),y:CY-R*POLAR*Math.sin(lat),z}:null;
}
export function centerToGeo(x,y,meridian) {
  const u=(x-CX)/R,v=(CY-y)/(R*POLAR);
  const z=Math.sqrt(Math.max(0,1-u*u-v*v));
  if(u*u+v*v>1+1e-8)return null;
  return {lon:wrap(meridian*RAD+Math.atan2(u,z))/RAD,lat:Math.asin(clamp(v,-1,1))/RAD,mu:z};
}
function makeObservationGeometry(meridian) {
  const N=WIDTH*HEIGHT, tau=new Float32Array(N), high=new Float32Array(N), pigment=new Float32Array(N),
    weather=new Float32Array(N), mu=new Float32Array(N), coverage=new Float32Array(N);
  for(let y=4;y<HEIGHT-4;y++)for(let x=104;x<WIDTH-103;x++){
    const k=y*WIDTH+x,ux=(x+.5-CX)/R,uy=(CY-y-.5)/(R*POLAR);
    coverage[k]=clamp((1-Math.hypot(ux,uy))*R+.5,0,1);
    if(coverage[k]===0)continue;
    const geo=centerToGeo(x+.5,y+.5,meridian)??{lon:meridian+Math.sign(ux)*90,lat:Math.asin(clamp(uy,-1,1))/RAD,mu:0};
    const f=alphaCloudField(geo.lon,geo.lat);
    tau[k]=f.tau;high[k]=f.high;pigment[k]=f.pigment;weather[k]=f.weather;mu[k]=geo.mu;
  }
  return {tau,high,pigment,weather,mu,coverage};
}
function paint(canvas,field,mode,thick,split,probe,meridian) {
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const img=ctx.createImageData(WIDTH,HEIGHT),edgeX=WIDTH*split/100;
  for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++) {
    const k=y*WIDTH+x,i=k*4,a=field.coverage[k];
    const v=(y-CY)/HEIGHT,background=[5+(1-v)*2,10+(1-v)*3,21+(1-v)*5];
    let px=background;
    if(a){
      const mu=field.mu[k], p=field.pigment[k], micro=field.weather[k];
      const S=alphaCloudSpectrum({tau:field.tau[k],high:field.high[k]},thick,mu);
      const local=mode==='compare'?(x<edgeX?'visible':'thermal'):mode;
      if(local==='methane'){
        px=color(C_METH,clamp(S.methane*1.42+.07*micro,0,1));
      }else if(local==='thermal'){
        px=color(C_HEAT,.99*Math.pow(S.thermal,.55));
      }else{
        const bright=S.visible*(.71+.29*Math.sqrt(mu))*(.84+.18*micro);
        const arc=.972+.028*(1-mu);
        px=[mix(255,162,p)*bright*arc,mix(238,91,p)*bright,mix(202,67,p)*bright];
      }
      const limb=.075*Math.pow(1-mu,3);
      px=[mix(px[0],216,limb),mix(px[1],171,limb),mix(px[2],117,limb)];
    }
    img.data[i]=mix(background[0],px[0],a);
    img.data[i+1]=mix(background[1],px[1],a);
    img.data[i+2]=mix(background[2],px[2],a);img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  if(mode==='compare'&&split>0&&split<100){
    ctx.strokeStyle='#ffe0a2';ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(edgeX,10);ctx.lineTo(edgeX,HEIGHT-12);ctx.stroke();
    ctx.fillStyle='#f5ddac';ctx.font='12px system-ui';
    ctx.fillText('可见反射',13,22);ctx.fillText('4.7 μm 热窗',WIDTH-84,22);
  }
  const p=disk(probe.lat*RAD,wrap((probe.lon-meridian)*RAD));
  if(p){
    ctx.strokeStyle='#79e5ff';ctx.lineWidth=1.15;ctx.setLineDash([4,3]);
    ctx.beginPath();ctx.arc(p.x,p.y,9,0,TAU);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(p.x-13,p.y);ctx.lineTo(p.x-5,p.y);
    ctx.moveTo(p.x+5,p.y);ctx.lineTo(p.x+13,p.y);ctx.stroke();
  }
  ctx.fillStyle='#abc5e3';ctx.font='11px system-ui';
  ctx.fillText('北 ↑',15,HEIGHT-14);ctx.fillText('程序云场',WIDTH-67,HEIGHT-14);
}

const css=`
.acen-observe {position:fixed;right:clamp(.5rem,2.7vw,2.4rem);bottom:clamp(9.35rem,19vh,12.6rem);z-index:1050;box-sizing:border-box;min-height:40px;max-width:14rem;border:1px solid #98abd0;border-radius:.57rem;background:#17223a;color:#f3f5ff;padding:.42rem .7rem;font:600 .89rem system-ui;cursor:pointer}
.acen-panel {box-sizing:border-box;position:fixed;inset:0;margin:auto;width:min(775px,calc(100% - 20px));max-width:calc(100% - 20px);max-height:calc(100% - 20px);overflow:auto;overscroll-behavior:contain;border:1px solid #677b9c;border-radius:1rem;background:linear-gradient(130deg,#1c263e,#101829 78%);color:#eef4ff;padding:1rem;box-shadow:0 .9rem 4rem #000b;font:15px/1.47 system-ui;color-scheme:dark}
.acen-panel::backdrop {background:#060914de}
.acen-panel * {box-sizing:border-box;min-width:0}
.acen-panel [hidden] {display:none!important}
.acen-panel header {display:flex;justify-content:space-between;align-items:flex-start;gap:.7rem;margin-bottom:.57rem}
.acen-panel h2 {margin:.03rem 0;font-size:clamp(1.12rem,4vw,1.68rem);line-height:1.25}
.acen-panel .acen-kicker,.acen-panel output {font-size:.82rem;color:#ffdda8}
.acen-panel nav,.acen-panel .acen-probes {display:flex;flex-wrap:wrap;gap:.34rem}
.acen-panel button {min-height:40px;border:1px solid #657c98;border-radius:.51rem;background:#151e32;color:#eff5ff;padding:.33rem .54rem;font:inherit;font-size:.83rem;cursor:pointer}
.acen-panel nav button {flex:1 1 auto}
.acen-panel button[aria-pressed=true] {border-color:#ffd494;color:#ffe3b8;background:#2e3547}
.acen-panel :focus-visible,.acen-observe:focus-visible {outline:2px solid #ffdb9c;outline-offset:2px}
.acen-panel canvas,.acen-panel .acen-photo {display:block;width:min(100%,620px);height:auto;background:#080f1d;border:1px solid #526d8b;border-radius:.67rem;margin:.51rem auto;cursor:crosshair;touch-action:pan-y}
.acen-panel .acen-photo {width:100%;cursor:auto}
.acen-panel .acen-ranges {display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:.36rem .58rem;margin-bottom:.36rem}
.acen-panel label {display:grid;grid-template-columns:auto minmax(50px,1fr);align-items:center;gap:.31rem;color:#cedbee;font-size:.82rem}
.acen-panel input {width:100%;height:26px;accent-color:#ffca83;margin:0;touch-action:pan-y}
.acen-panel p {margin:.36rem 0;color:#dae4f3;font-size:.86rem}
.acen-panel a {color:#b3d7ff;overflow-wrap:anywhere;text-underline-offset:.13em}
.acen-panel footer {border-top:1px solid #637c8b99;margin-top:.51rem;padding-top:.43rem;color:#b8cadd;font-size:.77rem}
.acen-panel .acen-ref-key {display:grid;grid-template-columns:1fr 1fr;gap:.6rem;color:#e5eefa;font-size:.8rem;text-align:center}
.acen-panel .acen-readout {display:block;margin:.36rem 0}
@media(max-width:480px){.acen-panel {padding:.63rem}.acen-panel nav button {flex:1 1 30%;font-size:.78rem}.acen-panel .acen-ranges {gap:.27rem}.acen-panel .acen-probes button {font-size:.76rem}}
`;
const modes=[['visible','可见反射'],['methane','886 nm 甲烷'],['thermal','4.7 μm 热窗'],['compare','同位对照'],['actual','木星实拍']];
function mountStyle(doc) {
  if(doc.getElementById('acen-cloud-window-css'))return;
  const s=doc.createElement('style');s.id='acen-cloud-window-css';s.textContent=css;doc.head.append(s);
}
function openPanel(slot,reset) {
  const {button}=slot,doc=button.ownerDocument,win=doc.defaultView;
  reset?.();
  const dialog=doc.createElement('dialog');
  dialog.className='acen-panel';dialog.setAttribute('aria-label','Cen 虚构气巨星的云层透视');
  dialog.innerHTML=`
    <header><div><div class="acen-kicker">ATLAS 虚构气巨星 · 并非真实的半人马座 A/B 恒星</div><h2>Cen 外轨气巨星 · 云隙与深层热窗</h2></div><button type="button" data-acen-close autofocus>关闭</button></header>
    <nav aria-label="观测波段"></nav>
    <section data-acen-model>
      <canvas width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="虚构气巨星程序云图，可点选位置取样"></canvas>
      <div class="acen-ranges"><label>中央经线 <input data-acen-meridian type="range" min="-120" max="120" value="0"></label>
        <label>整体云厚 <input data-acen-opacity type="range" min="35" max="220" value="100"></label>
        <label data-acen-split-wrap hidden>对照分界 <input data-acen-split type="range" min="15" max="85" value="48"></label></div>
      <div class="acen-probes" aria-label="取样位置"></div>
      <output class="acen-readout" data-acen-readout aria-live="polite"></output>
      <p data-acen-notice></p>
      <p>只有模型相对信号，不是实测气温、甲烷含量或云层高度；云画面与星体均为设定。</p>
    </section>
    <section data-acen-reference hidden>
      <img class="acen-photo" alt="伽利略号 SSI 实测木星近红外：左 732 纳米仍可见多层细节，右 886 纳米的深云反光被甲烷压低">
      <div class="acen-ref-key"><span>732 nm · 中度甲烷吸收</span><span>886 nm · 强甲烷吸收</span></div>
      <p><a href="${GALILEO_SOURCE}" target="_blank" rel="noopener noreferrer">${GALILEO_CREDIT} · Galileo SSI PIA01114</a> · <a href="${GALILEO_POLICY}" target="_blank" rel="noopener noreferrer">JPL 使用政策</a> · 裁切缩放并排</p>
      <p>真实木星，1996 年 11 月 5 日。同一区域的近红外反射拼图中，886 nm 的深云反光受到更强抑制。另有 2018 年 Hubble／Gemini 在大红斑发现可见光暗带与 4.7 μm 红外亮区相应；不是本图的第三波段，也不是这颗虚构巨星。</p>
    </section>
    <footer><a href="${NASA}" target="_blank" rel="noopener noreferrer">NASA · 木星大红斑可见/热红外</a> · <a href="${PAPER}" target="_blank" rel="noopener noreferrer">Wong 等原始研究</a> · <a href="${GALILEO_SOURCE}" target="_blank" rel="noopener noreferrer">伽利略号甲烷波段实测</a></footer>
  `;
  const $=s=>dialog.querySelector(s);
  const canvas=$('canvas'),center=$('[data-acen-meridian]'),opacity=$('[data-acen-opacity]'),split=$('[data-acen-split]');
  let pending=0,mode='visible',target='gap',probe=cloudProbes.gap,field=null,last=null;
  const modeButtons=modes.map(([id,name])=>{
    const b=doc.createElement('button');b.type='button';b.dataset.acenMode=id;b.textContent=name;
    b.addEventListener('click',()=>{mode=id;refresh();});$('nav').append(b);return b;
  });
  const probeButtons=Object.entries(cloudProbes).map(([id,p])=>{
    const b=doc.createElement('button');b.type='button';b.dataset.acenProbe=id;b.textContent=p.label;
    b.addEventListener('click',()=>{target=id;probe=p;refresh();});$('.acen-probes').append(b);return b;
  });
  const info={
    visible:'可见光看反射：密云把更多星光散回，缺云处可能偏暗。同一暗区不等于低温。',
    methane:'886 nm 看较高反光层：越深，星光往返所穿过的甲烷越多。亮是相对高云信息，不是甲烷定量图。',
    thermal:'4.7 μm 看向深层：厚而冷的云挡住深处热辐射，薄云窗相对亮；不是表面发光或气温读数。',
    compare:'拖动分界，同一时刻和投影左看可见反射、右看深层热窗。找同一云隙的明暗反转。',
  };
  function render(){
    pending=0;
    const m=Number(center.value),s=Number(opacity.value)/100;
    if(last!==m){field=makeObservationGeometry(m);last=m;}
    paint(canvas,field,mode,s,Number(split.value),probe,m);
    const q=alphaCloudSpectrum(alphaCloudField(probe.lon,probe.lat),s);
    const onDisk=Boolean(disk(probe.lat*RAD,wrap((probe.lon-m)*RAD)));
    const suffix=onDisk?'':' · 取样点位于当前背面';
    $('[data-acen-readout]').textContent=`${probe.label} · 反射 ${(q.visible*100).toFixed(0)}% · 甲烷带 ${(q.methane*100).toFixed(0)}% · 热窗 ${(q.thermal*100).toFixed(0)}%${suffix}`;
    canvas.setAttribute('aria-label',`程序云图 · ${modeButtons.find(b=>b.dataset.acenMode===mode)?.textContent} · 中央经线 ${m}°`);
  }
  function refresh(){
    for(const b of modeButtons)b.setAttribute('aria-pressed',String(b.dataset.acenMode===mode));
    for(const b of probeButtons)b.setAttribute('aria-pressed',String(b.dataset.acenProbe===target));
    $('[data-acen-reference]').hidden=mode!=='actual';$('[data-acen-model]').hidden=mode==='actual';
    $('[data-acen-split-wrap]').hidden=mode!=='compare';
    if(pending){win.cancelAnimationFrame(pending);pending=0;}
    if(mode==='actual'){
      const img=$('.acen-photo');if(!img.hasAttribute('src'))import('./galileo-jupiter.js').then(({GALILEO_JPEG})=>{if(img.isConnected&&!img.hasAttribute('src'))img.src=GALILEO_JPEG;}).catch(()=>{});
      return;
    }
    $('[data-acen-notice]').textContent=info[mode]+' 取样读数以垂直视线计算。';
    center.setAttribute('aria-valuetext','中央经线 '+center.value+' 度');
    opacity.setAttribute('aria-valuetext','模型云厚 '+opacity.value+'%');
    split.setAttribute('aria-valuetext','左侧可见反射 '+split.value+'%');
    pending=win.requestAnimationFrame(render);
  }
  for(const input of [center,opacity,split])input.addEventListener('input',refresh);
  canvas.addEventListener('click',e=>{
    const r=canvas.getBoundingClientRect(),geo=centerToGeo((e.clientX-r.left)*WIDTH/r.width,(e.clientY-r.top)*HEIGHT/r.height,Number(center.value));
    if(!geo)return;
    target='free';probe={...geo,label:'自由取样 '+geo.lat.toFixed(0)+'° / '+geo.lon.toFixed(0)+'°'};refresh();
  });
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  $('[data-acen-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    if(pending)win.cancelAnimationFrame(pending);
    dialog.remove();slot.dialog=null;
    if(button.isConnected)button.focus({preventScroll:true});
  },{once:true});
  doc.body.append(dialog);slot.dialog=dialog;dialog.showModal();refresh();
}
export function syncAlphaCenOuterObservation(app,system,id,resetInput) {
  if(!app)return;
  const selected=isAlphaCenOuterOrbit(system,id),slot=slots.get(app);
  if(slot&&selected)return;
  if(slot){slot.dialog?.close();slot.button.remove();slots.delete(app);}
  if(!selected)return;
  const doc=app.ownerDocument;mountStyle(doc);
  const button=doc.createElement('button');button.type='button';button.className='acen-observe';
  button.dataset.acenObservation=ID;button.textContent='云隙与深层热窗';button.setAttribute('aria-haspopup','dialog');
  const entry={button,dialog:null};
  button.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')e.stopPropagation();});
  button.addEventListener('click',()=>{if(!entry.dialog)openPanel(entry,resetInput);});
  app.append(button);slots.set(app,entry);
}
