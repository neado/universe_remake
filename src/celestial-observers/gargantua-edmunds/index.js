const THEMIS_CREDIT='NASA/JPL/Arizona State University';
const THEMIS_POLICY='https://www.jpl.nasa.gov/jpl-image-use-policy/';
const THEMIS_SOURCE='https://www.jpl.nasa.gov/images/pia06446-noctus-labyrinthus-by-day-and-night/';

const ID='gargantua-edmunds', SYSTEM='gargantua', W=604,H=314,GW=330,GH=171;
const RESEARCH='https://doi.org/10.1029/2020JE006713';
const ODYSSEY='https://science.nasa.gov/mission/odyssey/science-instruments/';
const L=4*.95*5.670374419e-8*286**3;
const D=Math.sqrt(Math.PI/86400), Q=151, MEAN=286;
const mounts=new WeakMap(), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
const PALETTE=[[24,20,57],[48,48,104],[46,91,147],[74,159,196],[176,197,164],[239,171,100],[250,96,67],[255,237,171]];
const INERTIA=[[60,33,52],[125,55,83],[196,110,91],[227,172,112],[246,234,176]];
const labels={
  terrain:'地貌示意',
  thermal:'模型热像',
  compare:'同地昼夜',
  inertia:'热惯量底图',
  mars:'火星实拍',
};
export const edmSites=Object.freeze({
  sand:Object.freeze({x:.24,y:.27,label:'沙丘洼地'}),
  rock:Object.freeze({x:.68,y:.25,label:'裸岩台地'}),
  fan:Object.freeze({x:.63,y:.72,label:'碎屑坡脚'}),
});
export function isEdmundsThermalOrbit(system,id){return system===SYSTEM&&id===ID;}
export function edmundsInertia(dust,drape=0) {
  // Effective inertia of an illustrative surface patch. No physical dust
  // thickness inversion and no linear mixture law inferred from observations.
  return mix(1530,115,Math.pow(clamp(dust+(1-dust)*clamp(drape,0,.94),0,1),.83));
}
export function edmundsResponse(inertia) {
  // One-dimensional half-space with a sinusoidal heat input and linearized
  // radiative loss. Complex surface impedance L + (1 + i) I sqrt(omega/2).
  const g=Math.max(0,inertia)*D,a=L+g,den=a*a+g*g;
  return {cos:Q*a/den,sin:Q*g/den,lagHours:Math.atan2(g,a)*12/Math.PI};
}
export function edmundsTemperature(hour,I,insolation=1) {
  const phase=(hour-12)*Math.PI/12,R=edmundsResponse(I);
  return MEAN+insolation*(R.cos*Math.cos(phase)+R.sin*Math.sin(phase));
}
function hash(x,y){
  let n=Math.imul(x,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
function fbm(x,y){
  return .47*noise(x*4.17+13,y*4.92+6)+.26*noise(x*12.9+41,y*15.7+63)+
    .16*noise(x*34.4+31,y*39.6+11)+.11*noise(x*88.2+9,y*92.1+34);
}
const blob=(x,y,cx,cy,wx,wy)=>Math.exp(-.5*((x-cx)/wx)**2-.5*((y-cy)/wy)**2);
export function edmundsPatch(x,y) {
  const f=fbm(x,y),g=fbm(x+.57,y-1.13);
  const channel=.516+.070*Math.sin(y*5.9+.5)+.035*Math.sin(y*12.1+1.6)+.048*(g-.5);
  const width=.040+.045*noise(29.6,y*6.42+12)+.022*Math.sin((y+.08)*9)**2;
  const main=Math.abs(x-channel);
  const branch=Math.abs(x-(channel+.46*(y-.51)-.045*Math.sin(y*8.1)));
  const confluence=smooth(.47,.68,y)*(1-smooth(.95,1.12,y))*(1-smooth(.038,.102,branch));
  const ravine=1-smooth(width*.70,width*1.21,main);
  const wall=Math.exp(-(((main-width)*39)**2));
  const bedrock=clamp(.44+.61*blob(x,y,.69,.24,.093,.16)+.24*blob(x,y,.33,.80,.15,.09)
    +.21*wall+.20*(f-.52),0,1);
  const dunes=.74*blob(x,y,.24,.27,.12,.18)+.53*blob(x,y,.82,.69,.14,.14);
  const wave=.5+.5*Math.sin(x*136+y*43+.9*Math.sin(y*23)+8.1*g);
  const grit=noise(x*154+7,y*131+6);
  const dust=clamp(1.03-bedrock+.66*dunes+.28*ravine+.11*wave*dunes+.10*(grit-.5),.04,.99);
  const stripe=Math.sin(306*(.164*f+.18*wall+.06*noise(x*10.3,y*9.7)+.096*y));
  const H=.23+.23*f-.24*ravine-.14*confluence+.144*bedrock+.032*wall*stripe+.014*wave*dunes+.013*(grit-.5);
  return {h:H,dust,rock:bedrock,dunes,detail:.60*f+.24*g+.16*grit,insolation:.94+.12*f};
}
function buildMap(){
  const N=GW*GH,h=new Float32Array(N),dust=new Float32Array(N),rock=new Float32Array(N),
    dunes=new Float32Array(N),detail=new Float32Array(N),insolation=new Float32Array(N);
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
    const k=j*GW+i,p=edmundsPatch(i/(GW-1),j/(GH-1));
    ({h:h[k],dust:dust[k],rock:rock[k],dunes:dunes[k],detail:detail[k],insolation:insolation[k]}=p);
  }
  return {h,dust,rock,dunes,detail,insolation};
}
function interp(stops,t){
  const s=(stops.length-1)*clamp(t,0,1),i=Math.min(stops.length-2,Math.floor(s)),u=s-i;
  return stops[i].map((a,k)=>mix(a,stops[i+1][k],u));
}
function rasterize(canvas,field,mode,hour,coat) {
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(GW,GH);
  const phi=(hour-12)*Math.PI/12,c=Math.cos(phi),s=Math.sin(phi);
  const day=Math.max(0,c),east=Math.sin(phi),south=.29;
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
    const k=j*GW+i,ic=k*4, dusty=field.dust[k],detail=field.detail[k];
    let rgb;
    const I=edmundsInertia(dusty,coat);
    if(mode==='thermal'){
      const rp=edmundsResponse(I);
      const t=MEAN+field.insolation[k]*(rp.cos*c+rp.sin*s);
      rgb=interp(PALETTE,(t-257)/60);
      // Bound texture to a faint survey grid-independent visual terrain cue.
      rgb=rgb.map(q=>q*(.93+.09*detail));
    }else if(mode==='inertia'){
      rgb=interp(INERTIA,(I-100)/1400).map(q=>q*(.80+.33*detail));
    }else{
      const xd=field.h[k]-field.h[j*GW+Math.max(0,i-1)],yd=field.h[k]-field.h[Math.max(0,j-1)*GW+i];
      const light=clamp(.67+17*xd*east-9*yd*south+.25*day,.31,1.11);
      const grit=.71+.43*detail, dustColor=.26+.70*dusty+.10*field.dunes[k];
      rgb=[mix(96,238,dustColor)*light*grit,mix(59,171,dustColor)*light*grit,mix(56,109,dustColor)*light*grit];
      if(day<.08)rgb=rgb.map((q,ch)=>mix([28,39,63][ch],q*(.55+day),.71));
    }
    image.data[ic]=rgb[0];image.data[ic+1]=rgb[1];image.data[ic+2]=rgb[2];image.data[ic+3]=255;
  }
  ctx.putImageData(image,0,0);
}
function clock(h){const m=Math.round(h*60);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function drawMap(canvas,raster,mode,hour,spot) {
  const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.drawImage(raster,0,0,W,H);
  ctx.fillStyle='#0b1221dc';ctx.fillRect(10,10,mode==='compare'?153:140,24);
  ctx.font='12px system-ui';ctx.fillStyle='#ffe5be';
  const first=mode==='compare'?'15:00 · 午后模型':mode==='inertia'?'浅亮 = 较高热惯量':mode==='thermal'?'模拟热像 · '+clock(hour):'程序地貌 · '+clock(hour);
  ctx.fillText(first,17,26);
  if(mode==='compare'){
    ctx.strokeStyle='#ffdeaa';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2,H);ctx.stroke();
    ctx.fillStyle='#0b1221ec';ctx.fillRect(W-148,10,138,24);ctx.fillStyle='#ffe5be';ctx.fillText(clock(hour)+' · 同一地块',W-140,26);
  }
  const px=mode==='compare'?spot.x*W/2:spot.x*W, sy=spot.y*H;
  const points=mode==='compare'?[px,px+W/2]:[px];
  for(const x of points){
    ctx.strokeStyle='#0d2030';ctx.lineWidth=3.0;
    ctx.beginPath();ctx.arc(x,sy,8,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#a7eefb';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.arc(x,sy,8,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(x-12,sy);ctx.lineTo(x-7,sy);ctx.moveTo(x+7,sy);ctx.lineTo(x+12,sy);ctx.stroke();
  }
  if(mode==='thermal'||mode==='compare'){
    const x0=W-188,y0=H-21;
    ctx.fillStyle='#081222e9';ctx.fillRect(x0-10,y0-10,184,28);
    for(let i=0;i<97;i++){
      const rgb=interp(PALETTE,i/96);ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.fillRect(x0+37+i,y0,1,6);
    }
    ctx.fillStyle='#f3e9dc';ctx.font='10px system-ui';
    ctx.fillText('257 K',x0,y0+7);ctx.fillText('317 K',x0+138,y0+7);
  }
}
function makeComparisonPair(raster,field,hour,coat){
  const cache=raster.ownerDocument.createElement('canvas');cache.width=GW;cache.height=GH;
  rasterize(cache,field,'thermal',15,coat);
  const ctx=raster.getContext('2d');
  ctx.drawImage(cache,0,0,GW/2,GH);
  rasterize(cache,field,'thermal',hour,coat);
  ctx.drawImage(cache,GW/2,0,GW/2,GH);
}
function drawChart(canvas,hour,coat){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const l=42,r=w-19,top=14,b=h-21, y=T=>mix(b,top,(T-258)/56);
  ctx.fillStyle='#0b1424';ctx.fillRect(0,0,w,h);
  ctx.font='11px system-ui';ctx.strokeStyle='#2f4160';ctx.fillStyle='#b6c7df';ctx.lineWidth=1;
  for(const t of [260,280,300]){
    ctx.beginPath();ctx.moveTo(l,y(t));ctx.lineTo(r,y(t));ctx.stroke();ctx.fillText(t+' K',4,y(t)+3);
  }
  for(const h0 of [0,6,12,18,24]){
    const x=mix(l,r,h0/24);ctx.fillText(String(h0).padStart(2,'0'),x-7,h-6);
  }
  for(const [key,color] of [['sand','#ffc486'],['rock','#80ddf2']]){
    const p=edmSites[key],spot=edmundsPatch(p.x,p.y),I=edmundsInertia(spot.dust,coat);
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
    for(let k=0;k<=144;k++){
      const x=mix(l,r,k/144),sy=y(edmundsTemperature(k/6,I,spot.insolation));
      if(k===0)ctx.moveTo(x,sy);else ctx.lineTo(x,sy);
    }
    ctx.stroke();
  }
  const x=mix(l,r,hour/24);
  ctx.strokeStyle='#ece7d3';ctx.lineWidth=1.15;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,b);ctx.stroke();ctx.setLineDash([]);
}

const CSS=`
.edm-launch {position:fixed;right:clamp(.5rem,2.7vw,2.4rem);bottom:clamp(9.35rem,19vh,12.6rem);z-index:1050;box-sizing:border-box;max-width:16rem;min-height:40px;border:1px solid #a89791;border-radius:.54rem;background:#241e27;color:#fff2e1;padding:.42rem .72rem;font:600 .89rem system-ui;cursor:pointer}
.edm-modal {position:fixed;inset:0;margin:auto;width:min(778px,calc(100% - 20px));max-width:calc(100% - 20px);max-height:calc(100% - 20px);overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:.98rem;border:1px solid #7c7a8c;border-radius:.98rem;background:linear-gradient(149deg,#271e2a,#121b2c 77%);color:#f0f4ff;box-shadow:0 1rem 4rem #000d;font:15px/1.43 system-ui;color-scheme:dark}
.edm-modal::backdrop {background:#060813de}
.edm-modal * {box-sizing:border-box;min-width:0}
.edm-modal [hidden] {display:none!important}
.edm-modal header {display:flex;justify-content:space-between;align-items:flex-start;gap:.66rem;margin-bottom:.56rem}
.edm-modal h2 {margin:.08rem 0;font:700 clamp(1.12rem,4.3vw,1.65rem)/1.24 system-ui}
.edm-modal .edm-kicker,.edm-modal output {color:#ffd2a4;font-size:.82rem}
.edm-modal nav,.edm-modal .edm-controls,.edm-modal .edm-presets {display:flex;align-items:center;flex-wrap:wrap;gap:.34rem}
.edm-modal button {min-height:40px;border:1px solid #7d8499;border-radius:.49rem;background:#171d31;color:#f3f3ff;padding:.31rem .56rem;font:inherit;font-size:.83rem;cursor:pointer}
.edm-modal button[aria-pressed=true] {background:#3a2d37;border-color:#ffc998;color:#ffe4c8}
.edm-modal nav button {flex:1 1 auto}
.edm-modal :focus-visible,.edm-launch:focus-visible {outline:2px solid #ffda9d;outline-offset:2px}
.edm-modal canvas {display:block;width:min(100%,648px);height:auto;background:#0a1425;border:1px solid #556984;border-radius:.63rem;margin:.5rem auto .38rem}
.edm-modal .edm-chart {margin:.3rem auto}
.edm-modal .edm-map {cursor:crosshair}
.edm-modal .edm-key {display:flex;gap:1rem;justify-content:center;color:#d3dded;font-size:.79rem}
.edm-modal .edm-key .sand {color:#ffc486}
.edm-modal .edm-key .rock {color:#80ddf2}
.edm-modal .edm-controls label {flex:1 1 11rem;display:grid;grid-template-columns:auto minmax(53px,1fr);align-items:center;gap:.39rem;color:#d4dbec;font-size:.82rem}
.edm-modal input {width:100%;height:27px;accent-color:#ffbf87;margin:0;touch-action:pan-y}
.edm-modal output {display:block;margin:.32rem 0}
.edm-modal p {margin:.34rem 0;color:#e0e4f4;font-size:.86rem}
.edm-modal a {color:#b8dcff;overflow-wrap:anywhere;text-underline-offset:.13em}
.edm-modal footer {border-top:1px solid #63738b99;margin-top:.5rem;padding-top:.39rem;color:#c5ccdf;font-size:.78rem}
.edm-modal .edm-mars {width:max-content;max-width:100%;margin:.47rem auto}
.edm-modal .edm-mars img {display:block;width:auto;max-width:100%;height:min(46vh,420px);border:1px solid #556984;border-radius:.62rem;background:#060910}
.edm-modal .edm-mars figcaption {display:grid;grid-template-columns:1fr 1fr;text-align:center;gap:.4rem;font-size:.82rem;color:#e9edf8}
@media(max-width:480px){.edm-modal {padding:.62rem}.edm-modal nav button,.edm-modal .edm-presets button {font-size:.77rem}.edm-modal .edm-controls label {flex-basis:9rem}}
`;
function style(doc){
  if(doc.getElementById('edmunds-thermo-ui'))return;
  const s=doc.createElement('style');s.id='edmunds-thermo-ui';s.textContent=CSS;doc.head.append(s);
}
function open(slot,reset) {
  const {button}=slot,doc=button.ownerDocument,win=doc.defaultView;
  reset?.();style(doc);
  const panel=doc.createElement('dialog');panel.className='edm-modal';panel.setAttribute('aria-label','埃德蒙兹昼夜热惯量观测');
  panel.innerHTML=`
    <header><div><div class="edm-kicker">ATLAS 虚构行星 · 模拟局部荒漠</div><h2>埃德蒙兹 · 白天热沙，夜里暖岩</h2></div><button type="button" data-edm-close autofocus>关闭</button></header>
    <nav aria-label="荒漠观测模式"></nav>
    <section data-edm-model>
      <canvas class="edm-map" width="${W}" height="${H}" role="img"></canvas>
      <canvas class="edm-chart" width="${W}" height="75" role="img" aria-label="沙丘与裸岩同周期模拟表面温度曲线"></canvas>
      <div class="edm-key"><span class="sand">─ 沙丘洼地</span><span class="rock">─ 裸岩台地</span><span>┆ 当前模拟时刻</span></div>
      <div class="edm-controls">
        <label>模拟当地时刻 <input data-edm-hour type="range" min="0" max="24" step=".25" value="4"></label>
        <label>附加尘盖 <input data-edm-dust type="range" min="0" max="90" step="1" value="0"></label>
      </div>
      <div class="edm-presets" aria-label="模拟时刻与位置预设">
        <button type="button" data-edm-time="4">04:00 黎明前</button><button type="button" data-edm-time="15">15:00 午后</button><button type="button" data-edm-time="21">21:00 入夜</button>
        <button type="button" data-edm-site="sand">取样沙丘</button><button type="button" data-edm-site="rock">取样裸岩</button><button type="button" data-edm-site="fan">取样坡脚</button>
      </div>
      <output data-edm-readout aria-live="polite"></output>
      <p data-edm-note></p><p>24 小时和温度值都是模型输入或输出；不是埃德蒙兹自转、气候、引力时钟或实测地貌。尘盖表示有效热惯量趋低，不是实测厚度。</p>
    </section>
    <section data-edm-observed hidden>
      <figure class="edm-mars">
        <img alt="火星奥德赛 THEMIS 实拍同一峡谷，左为白天热红外，右为夜间热红外">
        <figcaption><span>白天 · 热红外</span><span>夜间 · 热红外</span></figcaption>
      </figure>
      <p><a href="${THEMIS_SOURCE}" target="_blank" rel="noopener noreferrer">${THEMIS_CREDIT} · THEMIS PIA06446</a> · <a href="${THEMIS_POLICY}" target="_blank" rel="noopener noreferrer">JPL 使用政策</a> · 原图对应区域裁切</p>
      <p>真实火星 Noctis Labyrinthus。同地昼夜的初步发布灰度热红外拼图：夜里较亮的部分可能更能留住热量；坡度、颗粒、成分与覆盖层也会影响亮暗。原发布图未经完整辐射定标和几何配准，这里没有比较温度数值，不是埃德蒙兹影像。</p>
    </section>
    <footer><a href="${THEMIS_SOURCE}" target="_blank" rel="noopener noreferrer">NASA/JPL · 火星实拍原档</a> · <a href="${ODYSSEY}" target="_blank" rel="noopener noreferrer">NASA Odyssey 仪器</a> · <a href="${RESEARCH}" target="_blank" rel="noopener noreferrer">THEMIS 热响应原始研究</a></footer>
  `;
  const $=s=>panel.querySelector(s),cv=$('.edm-map'), t=$('[data-edm-hour]'),d=$('[data-edm-dust]');
  const raster=doc.createElement('canvas');raster.width=GW;raster.height=GH;
  let mode='compare',field=null,spot=edmSites.sand,selected='sand',serial=null,rendering=0;
  const tabs=Object.entries(labels).map(([key,text])=>{
    const b=doc.createElement('button');b.type='button';b.dataset.edmMode=key;b.textContent=text;
    b.addEventListener('click',()=>{mode=key;update();});$('nav').append(b);return b;
  });
  const help={
    terrain:'阴影表现沟谷和风成砂纹，不由热像反推真实地形；可点选地图，再切换热像比较。',
    thermal:'同一温标的模拟面温。白天细沙易升温，入夜冷得快；裸岩温度波动较小且峰值滞后。',
    compare:'左固定 15:00，右可变化。找同一测点的冷热反转。两幅色标完全相同，用于比较而非火星测温。',
    inertia:'热惯量示意：颜色越亮，表面越不容易快速变温。它不是矿物图，不能只凭夜间亮度识别材质。',
  };
  function draw(){
    rendering=0;if(!field)field=buildMap();
    const hour=Number(t.value), coat=Number(d.value)/100,next=JSON.stringify([mode,hour,coat]);
    if(next!==serial){
      if(mode==='compare')makeComparisonPair(raster,field,hour,coat);
      else rasterize(raster,field,mode,hour,coat);
      serial=next;
    }
    drawMap(cv,raster,mode,hour,spot);drawChart($('.edm-chart'),hour,coat);
    const p=edmundsPatch(spot.x,spot.y),I=edmundsInertia(p.dust,coat), value=edmundsTemperature(hour,I,p.insolation);
    const others=Object.fromEntries(['sand','rock'].map(k=>{
      const a=edmSites[k],p=edmundsPatch(a.x,a.y);
      return [k,edmundsTemperature(hour,edmundsInertia(p.dust,coat),p.insolation)];
    }));
    $('[data-edm-readout]').textContent=`${clock(hour)} · ${spot.label} ${value.toFixed(1)} K · 沙丘 ${others.sand.toFixed(1)} K / 裸岩 ${others.rock.toFixed(1)} K（模型）`;
    cv.setAttribute('aria-label',`埃德蒙兹程序图 · ${labels[mode]} · 模拟当地时间 ${clock(hour)} · ${spot.label}`);
  }
  function update(){
    for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.edmMode===mode));
    for(const b of panel.querySelectorAll('[data-edm-site]'))b.setAttribute('aria-pressed',String(b.dataset.edmSite===selected));
    for(const b of panel.querySelectorAll('[data-edm-time]'))b.setAttribute('aria-pressed',String(Number(b.dataset.edmTime)===Number(t.value)));
    $('[data-edm-model]').hidden=mode==='mars';$('[data-edm-observed]').hidden=mode!=='mars';
    if(rendering){win.cancelAnimationFrame(rendering);rendering=0;}
    if(mode==='mars'){
      const photo=$('img');if(!photo.hasAttribute('src'))import('./themis.js').then(({THEMIS_JPEG})=>{if(photo.isConnected&&!photo.hasAttribute('src'))photo.src=THEMIS_JPEG;}).catch(()=>{});
      return;
    }
    $('[data-edm-note]').textContent=help[mode];
    t.setAttribute('aria-valuetext','模拟当地 '+clock(Number(t.value)));
    d.setAttribute('aria-valuetext','附加尘盖档位 '+d.value+'%');
    rendering=win.requestAnimationFrame(draw);
  }
  for(const input of [t,d])input.addEventListener('input',update);
  for(const b of panel.querySelectorAll('[data-edm-time]'))b.addEventListener('click',()=>{t.value=b.dataset.edmTime;update();});
  for(const b of panel.querySelectorAll('[data-edm-site]'))b.addEventListener('click',()=>{selected=b.dataset.edmSite;spot=edmSites[selected];update();});
  cv.addEventListener('click',event=>{
    const r=cv.getBoundingClientRect(),x=(event.clientX-r.left)/r.width, y=(event.clientY-r.top)/r.height;
    if(x<0||x>1||y<0||y>1)return;
    selected='free';spot={x:mode==='compare'?(x*2)%1:x,y,label:'自由取样'};update();
  });
  panel.addEventListener('keydown',e=>e.stopPropagation());
  $('[data-edm-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('close',()=>{
    if(rendering)win.cancelAnimationFrame(rendering);
    panel.remove();slot.panel=null;
    if(button.isConnected)button.focus({preventScroll:true});
  },{once:true});
  doc.body.append(panel);slot.panel=panel;panel.showModal();update();
}
export function syncEdmundsThermalObservation(app,system,id,resetInput){
  if(!app)return;
  const selected=isEdmundsThermalOrbit(system,id),previous=mounts.get(app);
  if(previous&&selected)return;
  if(previous){previous.panel?.close();previous.button.remove();mounts.delete(app);}
  if(!selected)return;
  const doc=app.ownerDocument;style(doc);
  const button=doc.createElement('button');button.type='button';button.className='edm-launch';button.dataset.edmObservation=ID;
  button.textContent='荒漠昼夜热扫描';button.setAttribute('aria-haspopup','dialog');
  const slot={button,panel:null};
  button.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation();});
  button.addEventListener('click',()=>{if(!slot.panel)open(slot,resetInput);});
  app.append(button);mounts.set(app,slot);
}
