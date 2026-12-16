import { CII, RANGE, RESOLUTIONS, emissionParameters, peakCount, spectrumAt } from './spectrum.js';

export const isVelaBOrbit = (system, id) => system === 'vela-pulsar' && id === 'vela-b';
const active = new WeakMap();
const DEFAULT_R = 4;
const presets = Object.freeze([
  ['blur','低分辨',0,0], ['rest','静止高分辨',0,7], ['toward','接近',-105,6], ['away','远离',105,6],
]);
const source = {
  nist:'https://physics.nist.gov/PhysRefData/Handbook/Tables/carbontable4.htm',
  iris:'https://doi.org/10.1088/0004-637X/814/1/70',
  theory:'https://doi.org/10.1088/0004-637X/811/2/80',
  rosetta:'https://doi.org/10.1038/s41550-020-1171-7',
  vela:'https://www.nasa.gov/universe/stars/vela-pulsar-wind-nebula-takes-flight-in-new-image-from-nasas-ixpe-2/',
};
const css = [
  '.vela-b-launch{position:fixed;top:128px;left:max(72px,env(safe-area-inset-left));max-width:calc(100vw - 79px);z-index:25;min-height:44px;padding:.45em .75em;color:#e5f9ff;background:#142538f0;border:1px solid #82c7ec;border-radius:8px;font:650 13px system-ui;cursor:pointer}',
  '#app:is(.hud-hidden,.clean-view,.warp-cinema,.approaching) .vela-b-launch{display:none}',
  '.vela-b-observer{box-sizing:border-box;color:#e5edf8;background:radial-gradient(ellipse at 14% 11%,#202b50,#0b1424 66%);width:min(791px,96vw);max-width:96vw;max-height:95dvh;padding:clamp(12px,3vw,23px);border:1px solid #789dc5;border-radius:14px;overflow:auto;overscroll-behavior:contain;box-shadow:0 18px 80px #000b;font:14px/1.42 system-ui;text-align:left;letter-spacing:normal}',
  '.vela-b-observer::backdrop{background:#060910ad}',
  '.vela-b-observer header,.vela-b-controls label{display:flex;align-items:center;justify-content:space-between;gap:9px}',
  '.vela-b-observer h2{font:700 clamp(17px,3.8vw,24px)/1.17 system-ui;margin:.2em 0 .4em;color:#ddf8ff}',
  '.vela-b-observer small{letter-spacing:.08em;color:#aad5f4}',
  '.vela-b-observer button{min-height:42px;padding:.36em .6em;background:#1d2a43;color:#eef5ff;border:1px solid #5e799b;border-radius:7px;font:inherit;white-space:nowrap;cursor:pointer}',
  '.vela-b-observer button[aria-pressed=true]{background:#44426f;border-color:#c6b2ff;color:#fff7ff}',
  '.vela-b-observer :is(input,a,button):focus-visible,.vela-b-launch:focus-visible{outline:2px solid #9ce9ff;outline-offset:2px}',
  '.vela-b-plot{display:block;width:100%;max-height:276px;margin:.2em auto .3em}',
  '.vela-b-legends{display:flex;flex-wrap:wrap;gap:4px 14px;color:#bfcfeb;font-size:12px}',
  '.vela-b-legends span::before{content:"";display:inline-block;width:17px;border-top:2px solid #c9b6ff;margin-right:4px;vertical-align:.25em}',
  '.vela-b-legends span+span::before{border-top:2px dashed #83a4bd}',
  '.vela-b-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px 17px;margin-top:.55em}',
  '.vela-b-controls output,.vela-b-observer strong{font-variant-numeric:tabular-nums;color:#eddaff}',
  '.vela-b-observer input[type=range]{width:100%;height:35px;margin:0;display:block;accent-color:#b9a7ff;touch-action:pan-y}',
  '.vela-b-presets{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:.25em 0}',
  '.vela-b-presets label{display:inline-flex;align-items:center;gap:.35em;min-height:42px;margin-left:auto;white-space:nowrap}',
  '.vela-b-presets input{width:17px;height:17px;accent-color:#ac99fa}',
  '.vela-b-observer p{margin:.43em 0}',
  '.vela-b-readout{padding:.38em .6em;background:#17263b;color:#ccdef2;border-radius:6px;font-size:13px}',
  '.vela-b-observer footer{border-top:1px solid #486488;margin-top:.58em;padding-top:.22em;color:#c3d5eb;font-size:12.5px}',
  '.vela-b-observer footer a{color:#9adffa;text-underline-offset:3px}',
  '@media(max-width:820px){.vela-b-launch{top:195px;left:max(9px,env(safe-area-inset-left))}}',
  '@media(max-height:520px){.vela-b-launch{top:109px;left:max(9px,env(safe-area-inset-left))}}',
  '@media(max-width:640px){.vela-b-observer{font-size:13px}.vela-b-observer button{min-height:44px}.vela-b-plot{max-height:258px}.vela-b-plot text{font-size:15px}.vela-b-presets label{margin-left:0}.vela-b-controls{gap:6px 11px}}',
  '@media(max-width:375px){.vela-b-presets button{padding-inline:.42em}.vela-b-plot{max-height:228px}}',
].join('\n');
const x = nm => 235 + (nm - RANGE.min) * 476 / (RANGE.max - RANGE.min);
const y = intensity => 193 - 144 * intensity / 1.25;
const format = n => n.toFixed(5);
const integer = n => n.toLocaleString('zh-CN');
const signed = n => (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n);

const wavelengths = [133.25,133.35,133.45,133.55,133.65,133.75];
const spectrumGrid = wavelengths.map(nm => '<path d="M'+x(nm)+' 49V193"/><text x="'+x(nm)+'" y="214" stroke="none" text-anchor="middle">'+nm.toFixed(2)+'</text>').join('');
const fluxGrid = [0,.4,.8,1.2].map(v => '<path d="M235 '+y(v)+'H711"/><text x="229" y="'+(y(v)+4)+'" stroke="none" text-anchor="end">'+v.toFixed(1)+'</text>').join('');
const refs = CII.map(line => '<path d="M'+x(line.nm)+' 50V193" stroke="'+line.color+'"/>').join('');
// Dedicate a small, deterministic scene to the hypothetical sight line. The
// line spectrum, not this procedural disk texture, comes from the calculation.
const globe = Array.from({length:16}, (_,i) => {
  const t=i/15,Y=63+t*117;
  const radius=Math.sqrt(Math.max(0, 1-((Y-124)/61)**2))*61;
  return '<path d="M '+(102-radius)+' '+Y+' Q0 '+(Y-10+8*Math.sin(i*2.1))+' 102 '+(Y-2)+
    ' T '+(102+radius)+' '+Y+'" fill="none" stroke="'+(['#6586aa','#314c77','#b2c9dc'][i%3])+'" opacity="'+(.22+.18*Math.sin(i))+'"/>';
}).join('');
function plotMarkup() {
  return '<defs>'+
    '<radialGradient id="vb-atmos"><stop stop-color="#161c36" stop-opacity="0" offset=".67"/><stop stop-color="#aa91fd" stop-opacity=".17" offset=".82"/><stop stop-color="#7f9eff" stop-opacity=".07" offset=".94"/><stop stop-color="#778eea" stop-opacity="0" offset="1"/></radialGradient>'+
    '<radialGradient id="vb-planet" cx="32%" cy="24%" r="69%"><stop stop-color="#627fa4"/><stop offset=".49" stop-color="#293957"/><stop offset="1" stop-color="#070d24"/></radialGradient>'+
    '<linearGradient id="vb-spectrum" x1="0" x2="1" y1="0" y2="0" gradientUnits="objectBoundingBox"><stop stop-color="#75e6ff"/><stop offset=".46" stop-color="#a6a7ff"/><stop offset="1" stop-color="#eea5fa"/></linearGradient>'+
    '<linearGradient id="vb-flux" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#b399ff" stop-opacity=".48"/><stop offset="1" stop-color="#5f7ad0" stop-opacity=".03"/></linearGradient>'+
    '<clipPath id="vb-disk-clip"><circle cx="102" cy="124" r="61"/></clipPath><clipPath id="vb-graph-clip"><rect x="235" y="46" width="476" height="148"/></clipPath>'+
    '<marker id="vb-arrow" markerWidth="6" markerHeight="6" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#a4e9ff"/></marker></defs>'+
    '<g role="presentation"><rect x="1" y="1" width="737" height="240" rx="10" fill="#081020" stroke="#496287"/>'+
    '<path d="M205 18V224" stroke="#405575"/><text x="15" y="23" fill="#c0daef" font-size="14">假想远紫外狭缝</text>'+
    '<circle cx="102" cy="124" r="82" fill="url(#vb-atmos)"/><circle cx="102" cy="124" r="61" fill="url(#vb-planet)"/><g clip-path="url(#vb-disk-clip)">'+globe+'</g>'+
    '<path data-vb-veil d="M 46 89 Q 41 79 61 68 Q 100 41 138 65 Q 159 76 163 95" fill="none" stroke="#b5a0ff" stroke-width="3" opacity=".7"/>'+
    '<rect x="58" y="62" width="80" height="14" rx="3" fill="#9fddfb20" stroke="#9ce6fd" stroke-dasharray="5 4"/>'+
    '<path data-vb-wind d="M76 92H128" stroke="#a4e9ff" stroke-width="2" marker-end="url(#vb-arrow)"/>'+
    '<text x="103" y="217" text-anchor="middle" fill="#adcae4" font-size="13">伪彩 / 非实拍</text>'+
    '<text x="235" y="25" fill="#c7dcf2" font-size="14">C II 模拟发射谱 · 相对强度</text>'+
    '<g stroke="#425579" stroke-opacity=".59" fill="#b3c8e1" font-size="12">'+spectrumGrid+fluxGrid+'</g>'+
    '<path d="M235 49V193H711" fill="none" stroke="#92a8cb"/>'+
    '<g stroke-width="1" stroke-dasharray="4 4" opacity=".7">'+refs+'</g>'+
    '<g clip-path="url(#vb-graph-clip)"><path data-vb-fill fill="url(#vb-flux)"/><path data-vb-trace fill="none" stroke="url(#vb-spectrum)" stroke-width="2.8" stroke-linejoin="round"/></g>'+
    '<text x="711" y="235" text-anchor="end" fill="#adcae4" font-size="12">真空波长 / nm</text></g>';
}
function install(doc) {
  if (doc.getElementById('vela-b-observation-css')) return;
  const style = doc.createElement('style');
  style.id = 'vela-b-observation-css';
  style.textContent = css;
  doc.head.append(style);
}
function panelFor(doc) {
  const panel = doc.createElement('dialog');
  panel.className = 'vela-b-observer';
  panel.setAttribute('aria-labelledby','vela-b-title');
  panel.innerHTML = '<header><div><small>虚构行星 / 远紫外实验</small><h2 id="vela-b-title">Vela b · 电离碳的三条谱线</h2></div>'+
    '<button type="button" data-vb-close>关闭</button></header>'+
    '<svg class="vela-b-plot" viewBox="0 0 739 242" role="img" aria-label="假想远紫外狭缝与三条电离碳发射线的模拟光谱">'+plotMarkup()+'</svg>'+
    '<div class="vela-b-legends"><span>模拟仪器读数</span><span>原子静止波长</span></div>'+
    '<div class="vela-b-controls"><div><label for="vela-b-speed">视线速度 <output data-vb-speed-label for="vela-b-speed"></output></label>'+
    '<input id="vela-b-speed" type="range" min="-140" max="140" step="5" value="0" autofocus></div>'+
    '<div><label for="vela-b-res">分辨本领 R <output data-vb-res-label for="vela-b-res"></output></label>'+
    '<input id="vela-b-res" type="range" min="0" max="7" value="'+DEFAULT_R+'"></div></div>'+
    '<div class="vela-b-presets">'+presets.map(([key,label])=>'<button type="button" data-vb-preset="'+key+'" aria-pressed="false">'+label+'</button>').join('')+
    '<label><input data-vb-toggle type="checkbox" checked> 加入示例 C II</label></div>'+
    '<p class="vela-b-readout"><strong data-vb-peaks></strong> · 133.45323 nm 线移到 <strong data-vb-center></strong><br>'+
    '仪器线宽约 <strong data-vb-fwhm></strong>。相近的 133.56625 和 133.57077 nm 往往仍混在一起。</p>'+
    '<footer><p><b>观测与示意：</b>钱德拉和 IXPE 确实观测到 Vela 脉冲星的 X 射线风云。碳晶行星、带电雾、速度和强度都是虚构；这里没有 Vela b 的光谱。远紫外不可见，图示用伪彩。</p>'+
    '<p><b>参照：</b><a href="'+source.nist+'" target="_blank" rel="noopener noreferrer">NIST 原子线</a> · <a href="'+source.iris+'" target="_blank" rel="noopener noreferrer">NASA IRIS 太阳观测</a> · <a href="'+source.rosetta+'" target="_blank" rel="noopener noreferrer">Rosetta 彗星极光</a> · <a href="'+source.vela+'" target="_blank" rel="noopener noreferrer">NASA Vela 风云</a></p></footer>';
  const $ = s => panel.querySelector(s), speed = $('#vela-b-speed'), res = $('#vela-b-res'), toggle = $('[data-vb-toggle]');
  const svg = $('.vela-b-plot');
  const narrow = doc.defaultView.matchMedia('(max-width:640px)');
  const fitPlot = () => svg.setAttribute('viewBox', narrow.matches ? '199 0 540 242' : '0 0 739 242');
  fitPlot();
  narrow.addEventListener('change',fitPlot);
  panel.addEventListener('close',()=>narrow.removeEventListener('change',fitPlot),{once:true});
  function refresh() {
    const rIndex = Number(res.value), v = Number(speed.value);
    const model = emissionParameters(v,RESOLUTIONS[rIndex]), on = toggle.checked;
    const n = 580, points=[];
    for(let i=0;i<=n;i++) {
      const nm=RANGE.min+(RANGE.max-RANGE.min)*i/n;
      points.push(x(nm).toFixed(2)+','+y(spectrumAt(nm,model,on)).toFixed(2));
    }
    const graph='M'+points.join('L');
    $('[data-vb-trace]').setAttribute('d',graph);
    $('[data-vb-fill]').setAttribute('d',graph+'L711,193L235,193Z');
    $('[data-vb-veil]').setAttribute('opacity',on?'.7':'.08');
    $('[data-vb-wind]').setAttribute('d', v===0 ? 'M92 93H112' : v<0 ? 'M145 93H62' : 'M61 93H145');
    $('[data-vb-wind]').setAttribute('opacity', v===0 ? '.17' : '.92');
    $('[data-vb-speed-label]').textContent=signed(v)+' km/s';
    $('[data-vb-res-label]').textContent=integer(model.resolution);
    speed.setAttribute('aria-valuetext',signed(v)+' 千米每秒');
    res.setAttribute('aria-valuetext','分辨本领 '+integer(model.resolution));
    $('[data-vb-peaks]').textContent=on ? '模拟曲线 '+peakCount(model)+' 个峰' : '仅示例连续谱';
    $('[data-vb-center]').textContent=on ? format(model.lines[0].center)+' nm' : '无谱线';
    $('[data-vb-fwhm]').textContent=format(model.lines[0].instrumentFwhm)+' nm';
    svg.setAttribute('aria-label', '远紫外发射谱，假设速度 '+signed(v)+' 千米每秒，分辨本领 '+integer(model.resolution)+'；'+$('[data-vb-peaks]').textContent);
    for(const btn of panel.querySelectorAll('[data-vb-preset]')){
      const [, , pv,pr] = presets.find(([key])=>key===btn.dataset.vbPreset);
      btn.setAttribute('aria-pressed', String(on&&v===pv&&rIndex===pr));
    }
  }
  for (const slider of [speed,res]) slider.addEventListener('input',refresh);
  toggle.addEventListener('change',refresh);
  for(const btn of panel.querySelectorAll('[data-vb-preset]')){
    btn.addEventListener('click',()=>{
      const [, ,v, r] = presets.find(([key])=>key===btn.dataset.vbPreset);
      speed.value=String(v); res.value=String(r); toggle.checked=true; refresh();
    });
  }
  $('[data-vb-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('keydown', e=>e.stopPropagation());
  refresh();
  return panel;
}
export function syncVelaBObservation(app, system, id, resetInput) {
  if (!app) return;
  const mount = active.get(app), show = isVelaBOrbit(system,id);
  if (mount && !show) {
    mount.panel?.close();
    mount.launch.remove();
    active.delete(app);
  }
  if (!show || mount) return;
  const doc = app.ownerDocument;
  install(doc);
  const launch = doc.createElement('button');
  launch.type = 'button';
  launch.className = 'vela-b-launch';
  launch.dataset.velaBObservation = id;
  launch.setAttribute('aria-haspopup','dialog');
  launch.textContent = 'Vela b（虚构）· 远紫外实验';
  const item = {launch,panel:null};
  launch.addEventListener('keydown', e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  launch.addEventListener('click',()=>{
    if (item.panel?.open) return;
    resetInput?.();
    const panel = panelFor(doc);
    item.panel = panel;
    panel.addEventListener('close',()=>{
      panel.remove();
      if(item.panel===panel)item.panel=null;
      if (launch.isConnected) launch.focus({preventScroll:true});
    },{once:true});
    doc.body.append(panel);
    panel.showModal();
  });
  active.set(app,item);
  app.append(launch);
}
