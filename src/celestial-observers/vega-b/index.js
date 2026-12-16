import { isVegaBCloudTarget, sampleVegaBChord, vegaBCloudRange } from './model.js';

export const vegaBCloudSources=Object.freeze({
  vega:'https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/',
  wasp:'https://science.nasa.gov/asset/webb/exoplanet-wasp-17-b-miri-transmission-spectrum/',
  paper:'https://doi.org/10.3847/2041-8213/acfc3b',
});
const instances=new WeakMap();
const styles=`
.vega-b-cloud-launch{position:fixed;z-index:25;top:max(68px,calc(env(safe-area-inset-top) + 64px));left:max(calc(env(safe-area-inset-left) + 12px),calc(50vw - 260px));min-height:44px;max-width:calc(100vw - 24px);padding:7px 14px;border:1px solid #9fd7ec77;border-radius:10px;color:#e5f6ff;background:#102335e8;box-shadow:0 12px 28px #040914a0;font:600 13px system-ui,sans-serif;white-space:normal}
#app:is(.hud-hidden,.warp-cinema) .vega-b-cloud-launch{display:none!important}
.vega-b-cloud{box-sizing:border-box;position:fixed;width:min(910px,calc(100vw - 22px));max-height:calc(100dvh - 18px);border:1px solid #547985;border-radius:15px;overflow:auto;margin:auto;padding:clamp(13px,2.45vw,25px);color:#edefef;background:radial-gradient(ellipse at 92% 5%,#25363a 0,#121f2e 36%,#0b111b 85%);font:14px/1.44 system-ui,sans-serif;letter-spacing:normal;text-align:left;color-scheme:dark}
.vega-b-cloud::backdrop{background:#050910b8;backdrop-filter:blur(2px)}
.vega-b-cloud header,.vega-b-cloud .vb-legend,.vega-b-cloud .vb-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
.vega-b-cloud h2,.vega-b-cloud h3,.vega-b-cloud p,.vega-b-cloud figure{margin:0}
.vega-b-cloud h2{font-size:clamp(20px,3.3vw,30px);line-height:1.17;margin:.18em 0 .26em;color:#f0f0f0}
.vega-b-cloud h3{font-size:13px;color:#d2e5ed;margin:0 0 3px}
.vega-b-cloud .vb-tag{font-weight:700;color:#b1deeb;font-size:11px;letter-spacing:.12em}
.vega-b-cloud .vb-selected{border-top:1px solid #426476;border-bottom:1px solid #426476;background:#112337;padding:8px 10px;margin:9px 0;color:#e2f3fb;border-radius:5px}
.vega-b-cloud .vb-deck{display:grid;grid-template-columns:.88fr 1.12fr;gap:10px;align-items:start}
.vega-b-cloud .vb-graphic{background:#081422;border:1px solid #365665;border-radius:11px;padding:8px;min-width:0}
.vega-b-cloud svg{width:100%;height:auto;display:block;overflow:visible}
.vega-b-cloud .vb-caption{color:#b6c9d6;font-size:11px;margin-top:3px}
.vega-b-cloud .vb-legend{justify-content:flex-start;flex-wrap:wrap;font-size:11px;margin-top:4px;color:#cadbe4}
.vega-b-cloud .vb-legend span::before{display:inline-block;content:'';width:21px;border-top:2px solid #ffcb89;margin:0 5px 3px 0}
.vega-b-cloud .vb-legend span+span::before{border-color:#83cfe7;border-top-style:dashed}
.vega-b-cloud .vb-controls{display:grid;grid-template-columns:1fr 1fr;gap:11px;margin-top:9px}
.vega-b-cloud .vb-row{color:#c2dce7;font-weight:600;font-size:12px;flex-wrap:wrap}
.vega-b-cloud .vb-row output{font-variant-numeric:tabular-nums;font-size:15px;color:#fff0d9}
.vega-b-cloud .vb-buttons{display:flex;gap:5px;flex-wrap:wrap;margin-top:3px}
.vega-b-cloud button{font:600 12px system-ui,sans-serif;color:#d6e8f1;background:#142433;border:1px solid #436477;padding:6px 10px;border-radius:7px;min-height:44px;white-space:normal}
.vega-b-cloud button[aria-pressed="true"]{background:#3d3026;color:#ffe4c0;border-color:#d5a36d}
.vega-b-cloud input[type=range]{display:block;width:100%;margin:2px 0 0;min-height:26px;accent-color:#eeb87f;touch-action:pan-y}
.vega-b-cloud :is(button,input,a):focus-visible,.vega-b-cloud-launch:focus-visible{outline:2px solid #ffdaa0;outline-offset:3px}
.vega-b-cloud .vb-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px}
.vega-b-cloud .vb-facts p{background:#162330;border-radius:7px;padding:7px 9px;color:#d5e3ea;font-size:12px}
.vega-b-cloud .vb-facts b{color:#b7e3de}
.vega-b-cloud .vb-facts a{color:#abd9f6;text-underline-offset:2px;white-space:normal}
@media(max-width:700px){.vega-b-cloud-launch{top:max(106px,calc(env(safe-area-inset-top) + 102px))}}
@media(max-width:560px){.vega-b-cloud .vb-deck,.vega-b-cloud .vb-facts{grid-template-columns:1fr}.vega-b-cloud .vb-diagram{max-height:140px}.vega-b-cloud .vb-controls{gap:5px}.vega-b-cloud .vb-buttons button{padding-inline:6px}.vega-b-cloud h3{font-size:12px}}
`;
const levels=[[0,'无特征'],[.40,'弱石英'],[1,'强石英']];
const wavePresets=[[7.5,'7.5 μm'],[8.6,'8.6 μm'],[9.9,'9.9 μm']];
const c=(n)=>Number(n).toFixed(1);
const plotSvg=`<svg viewBox="0 0 430 206" class="vb-plot" role="img" aria-label="模型边缘光路遮光率，相对教学模型">
 <defs><linearGradient id="vb-plot-fill" x2="0" y2="1"><stop stop-color="#e79a65" stop-opacity=".34"/><stop offset="1" stop-color="#e79a65" stop-opacity=".02"/></linearGradient></defs>
 <g stroke="#476375" stroke-opacity=".55" stroke-width=".7">
  <path d="M50 22H409 M50 68H409 M50 114H409 M50 160H409 M50 22V160H409" fill="none"/>
 </g>
 <g fill="#c3d4df" font-size="10" font-family="system-ui,sans-serif">
  <text x="4" y="14">边缘光路遮光率</text><text x="28" y="25">75%</text><text x="28" y="71">50%</text><text x="28" y="117">25%</text><text x="34" y="163">0</text>
  <text x="46" y="177">7.2</text><text x="197" y="177" fill="#e5b184">8.6</text><text x="391" y="177">10.4</text><text x="335" y="197">波长（μm）</text>
 </g>
 <path d="M207.06 28V160" stroke="#a97d59" stroke-width="1" stroke-dasharray="3 3"/>
 <path data-vb-fill fill="url(#vb-plot-fill)"/>
 <path data-vb-base fill="none" stroke="#83cfe7" stroke-width="1.6" stroke-dasharray="5 4"/>
 <path data-vb-line fill="none" stroke="#ffd096" stroke-width="2.5" stroke-linecap="round"/>
 <line data-vb-cursor y1="28" y2="160" stroke="#f1e0c7" stroke-opacity=".69" stroke-dasharray="2 3"/>
 <circle data-vb-dot r="4.1" fill="#fff3ce" stroke="#8f6547" stroke-width="1.4"/>
 </svg>`;
const raySvg=`<svg class="vb-diagram" viewBox="0 0 337 206" role="img" aria-label="凌星边缘示意，恒星光绕过行星实体，只穿过上方薄层">
 <defs>
  <radialGradient id="vb-star-g"><stop stop-color="#fff4cf"/><stop offset=".62" stop-color="#efb677"/><stop offset="1" stop-color="#b06e43"/></radialGradient>
  <radialGradient id="vb-body-g"><stop stop-color="#253a50"/><stop offset="1" stop-color="#0a1625"/></radialGradient>
  <linearGradient id="vb-atmos-g" x2="0" y2="1"><stop stop-color="#ffb873"/><stop offset=".72" stop-color="#6bacc0"/><stop offset="1" stop-color="#203b4d"/></linearGradient>
  <clipPath id="vb-body-clip"><circle cx="176" cy="117" r="46"/></clipPath>
 </defs>
 <circle cx="39" cy="115" r="61" fill="#b96a3e" opacity=".14"/>
 <circle cx="32" cy="115" r="49" fill="url(#vb-star-g)"/>
 <g fill="none" stroke="#fff0d0" stroke-opacity=".28"><circle cx="32" cy="115" r="41"/><circle cx="32" cy="115" r="34"/></g>
 <circle cx="176" cy="117" r="54" fill="none" stroke="#638e9f" stroke-width="6" opacity=".33"/>
 <circle data-vb-rim cx="176" cy="117" r="52" fill="none" stroke="url(#vb-atmos-g)" stroke-width="3" opacity=".85"/>
 <circle cx="176" cy="117" r="46" fill="url(#vb-body-g)"/>
 <g clip-path="url(#vb-body-clip)" stroke="#8daabf" stroke-opacity=".32" fill="none">
  <path d="M120 100Q174 118 237 101 M114 110Q174 129 238 110 M119 127Q181 141 230 123 M128 140Q172 155 222 139"/>
 </g>
 <path d="M51 66H143" fill="none" stroke="#ffcf97" stroke-width="2.5"/>
 <path data-vb-transmit d="M208 66H299" fill="none" stroke="#ffcf97" stroke-width="2.5"/>
 <path d="M145 66H208" fill="none" stroke="#f6d8a7" stroke-width="2" stroke-dasharray="4 4"/>
 <path d="M56 120H131" fill="none" stroke="#fecc95" stroke-width="1.7" opacity=".5"/>
 <path d="M128 117L134 123M134 117L128 123" stroke="#fff0c7" stroke-width="1.3"/>
 <g fill="#bdced8" font-size="10" font-family="system-ui,sans-serif">
  <text x="5" y="183">恒星背景光</text><text x="146" y="183">不透光实体</text>
  <text x="130" y="29">穿过边缘薄层</text><text x="244" y="51">剩余光</text>
 </g>
 <text data-vb-raylabel x="246" y="91" fill="#ffdea8" font-size="14" font-weight="700" font-family="system-ui,sans-serif"/>
 </svg>`;
const pairButtons=(values,key)=>values.map(([value,label])=>`<button type="button" data-${key}="${value}" aria-pressed="false">${label}</button>`).join('');

export function syncVegaBCloudObservation(app,primary,system,body,resetInput) {
  const ready=isVegaBCloudTarget(primary,system,body);
  const old=instances.get(app);
  if(old?.primary===primary && ready) return;
  if(old) {
    old.close(false);
    old.launch.remove();
    instances.delete(app);
  }
  if(!ready) return;

  const doc=app.ownerDocument;
  if(!doc.getElementById('vega-b-cloud-style')){
    const style=doc.createElement('style');
    style.id='vega-b-cloud-style';style.textContent=styles;doc.head.append(style);
  }
  const launch=doc.createElement('button');
  launch.type='button';
  launch.className='vega-b-cloud-launch';
  launch.dataset.vegaBCloudLaunch='vega-b';
  launch.textContent='Vega b · 矿物云光路';
  launch.setAttribute('aria-haspopup','dialog');
  let panel=null;
  const close=(restore)=>{
    if(!panel) return;
    const previous=panel;panel=null;
    if(previous.open) previous.close();
    previous.remove();
    if(restore && launch.isConnected) launch.focus({preventScroll:true});
    resetInput?.();
  };
  launch.addEventListener('click',()=>{
    if(panel || instances.get(app)?.primary!==primary) return;
    resetInput?.();
    panel=doc.createElement('dialog');
    panel.className='vega-b-cloud';panel.dataset.vegaBCloudPanel='';
    panel.setAttribute('aria-labelledby','vb-cloud-title');
    panel.innerHTML=`<header><div><div class="vb-tag">ATLAS 虚构热巨行星 · 凌星光路实验</div><h2 id="vb-cloud-title">Vega b · 矿物云怎样留下波段特征？</h2></div><button type="button" data-vb-close autofocus>关闭</button></header>
     <div class="vb-deck"><figure class="vb-graphic"><h3>01 · 一束穿过行星边缘的光</h3>${raySvg}<figcaption class="vb-caption">示意图非比例；下方光线被实体挡住，上方只掠过一条假设路径。</figcaption></figure>
     <figure class="vb-graphic"><h3>02 · 改变波长，比较有无额外遮光</h3>${plotSvg}<figcaption class="vb-legend"><span>当前教学模型</span><span>无矿物特征的背景</span></figcaption></figure></div>
     <p class="vb-selected" role="status" data-vb-status></p>
     <div class="vb-controls">
      <section><label class="vb-row" for="vb-wavelength">波长 <output data-vb-wavelength for="vb-wavelength"></output></label><input id="vb-wavelength" type="range" min="7.2" max="10.4" step=".1" value="8.6"><div class="vb-buttons" role="group" aria-label="波长对照">${pairButtons(wavePresets,'vb-wave')}</div></section>
      <section><label class="vb-row" for="vb-relative-quartz">假设石英特征强度 <output data-vb-strength for="vb-relative-quartz"></output></label><input id="vb-relative-quartz" type="range" min="0" max="100" step="1" value="40"><div class="vb-buttons" role="group" aria-label="假设模型对照">${pairButtons(levels,'vb-level')}</div></section>
     </div>
     <footer class="vb-facts"><p><b>已观测 · 真实织女星。</b> Hubble / Webb 看到了平滑的碎屑盘，没有在这些图像中看到嵌在盘内的大行星证据；这不表示排除了所有行星。游戏里的 Vega b 和矿物云均为虚构。<br><a href="${vegaBCloudSources.vega}" target="_blank" rel="noopener noreferrer">NASA · 织女星实测</a></p>
     <p><b>真实类比 · WASP-17 b。</b> JWST / MIRI 测到约 8.6 μm 的额外不透明度；研究用石英微粒解释。上图只是单条光路的教学曲线，不是这颗真实行星或 Vega b 的凌星深度，不用来推断成分或压力。<br><a href="${vegaBCloudSources.wasp}" target="_blank" rel="noopener noreferrer">NASA · 真实光谱</a> · <a href="${vegaBCloudSources.paper}" target="_blank" rel="noopener noreferrer">Grant 等 · 论文</a></p></footer>`;
    const q=selector=>panel.querySelector(selector);
    const wavelength=q('#vb-wavelength'), relative=q('#vb-relative-quartz');
    const stroke=(data)=>data.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
    const px=w=>50+(409-50)*(w-vegaBCloudRange.minUm)/(vegaBCloudRange.maxUm-vegaBCloudRange.minUm);
    const py=b=>160-(160-22)*b/.75;
    const update=()=>{
      const wave=Number(wavelength.value), strength=Number(relative.value)/100,sample=sampleVegaBChord(wave,strength);
      const plot=Array.from({length:101},(_,i)=>{
        const w=vegaBCloudRange.minUm+i*(vegaBCloudRange.maxUm-vegaBCloudRange.minUm)/100;
        const t=sampleVegaBChord(w,strength);
        return [px(w),py(t.blocked),py(t.backgroundBlocked)];
      });
      const line=stroke(plot.map(([x,y])=>[x,y]));
      q('[data-vb-line]').setAttribute('d',line);
      q('[data-vb-base]').setAttribute('d',stroke(plot.map(([x,,y])=>[x,y])));
      q('[data-vb-fill]').setAttribute('d',line+'L409 160L50 160Z');
      const x=px(wave),y=py(sample.blocked);
      q('[data-vb-cursor]').setAttribute('x1',x);q('[data-vb-cursor]').setAttribute('x2',x);
      q('[data-vb-dot]').setAttribute('cx',x);q('[data-vb-dot]').setAttribute('cy',y);
      q('[data-vb-transmit]').setAttribute('opacity',sample.transmitted.toFixed(3));
      q('[data-vb-rim]').setAttribute('opacity',(.35+.58*strength).toFixed(2));
      q('[data-vb-raylabel]').textContent=c(100*sample.transmitted)+'%';
      q('[data-vb-wavelength]').textContent=c(wave)+' μm';
      q('[data-vb-strength]').textContent=Math.round(strength*100)+'/100（任意标度）';
      q('[data-vb-status]').textContent=`${c(wave)} μm · 模型光路遮光 ${c(100*sample.blocked)}%，无特征背景 ${c(100*sample.backgroundBlocked)}%。${Math.abs(wave-8.6)<.24?'在类比特征附近，提高假设石英强度会削弱透过光。':'远离类比特征时，透过光主要由平滑背景决定。'}`;
      for(const el of panel.querySelectorAll('[data-vb-wave]')) el.setAttribute('aria-pressed',String(Math.abs(Number(el.dataset.vbWave)-wave)<.001));
      for(const el of panel.querySelectorAll('[data-vb-level]')) el.setAttribute('aria-pressed',String(Math.abs(Number(el.dataset.vbLevel)-strength)<.001));
    };
    q('[data-vb-close]').addEventListener('click',()=>close(true));
    panel.addEventListener('cancel',event=>{event.preventDefault();close(true);});
    for(const el of panel.querySelectorAll('[data-vb-wave]')) el.addEventListener('click',()=>{wavelength.value=el.dataset.vbWave;update();});
    for(const el of panel.querySelectorAll('[data-vb-level]')) el.addEventListener('click',()=>{relative.value=100*Number(el.dataset.vbLevel);update();});
    wavelength.addEventListener('input',update);
    relative.addEventListener('input',update);
    // Keep instrument keyboard controls from driving the ship. Do not prevent
    // the browser's normal Escape/cancel, focus cycling or slider actions.
    for(const event of ['keydown','keyup']) panel.addEventListener(event,e=>e.stopPropagation());
    app.append(panel);
    update();
    panel.showModal();
  });
  app.append(launch);
  instances.set(app,{primary,launch,close});
}
