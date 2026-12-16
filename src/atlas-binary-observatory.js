// Main atlas near-orbit reference instrument, independent of game rendering.
const ACCOUNTS = Object.freeze({
  'alpha-centauri-star': Object.freeze({ system: 'alpha-centauri', name: '比邻星 · 半人马座 C', spec: '实有恒星 · M5.5 V 红矮星 · 距地球约 4.24 光年', defaultMode: 'wide' }),
  'sirius-star': Object.freeze({ system: 'sirius', name: '天狼星 A', spec: '实有恒星 · A1 V 主序星 · 双星系距地球约 8.6 光年', defaultMode: 'inner' }),
  'sirius-b-dwarf': Object.freeze({ system: 'sirius', name: '天狼星 B', spec: '实有恒星残骸 · 氢大气白矮星（DA）· 不可登陆', defaultMode: 'redshift' }),
});
const ALPHA_AB = { a: 23.3, e: .51947, t: 79.76, m0: 1.0788, m1: .9092, tag0: 'A · G2 V', tag1: 'B · K1 V' };
const ALPHA_C = { a: 8700, e: .5, t: 547000, m0: 2.0429, m1: .1221, tag0: 'A+B 质心', tag1: '比邻星 C · M5.5 V' };
const SIRIUS = { a: 19.78, e: .59142, t: 50.13, m0: 2.063, m1: 1.018, tag0: '天狼星 A', tag1: '天狼星 B' };
const LAB_H_ALPHA = 656.46078;
const V_RED = 80.65;
const SPEED_OF_LIGHT = 299792.458;
const SUN_RADIUS_KM = 695700;
const EARTH_RADIUS_KM = 6371;
const SIRIUS_A_RADIUS = 1.7144 * SUN_RADIUS_KM;
const SIRIUS_B_RADIUS = .008098 * SUN_RADIUS_KM;
const mounts = new WeakMap();

export function binaryIdentity(system, id) {
  return Object.hasOwn(ACCOUNTS,id) && ACCOUNTS[id].system === system ? ACCOUNTS[id] : null;
}

export function binarySample(system, mode, phase) {
  const orbit = system === 'alpha-centauri' ? (mode === 'wide' ? ALPHA_C : ALPHA_AB) : SIRIUS;
  const fraction = Math.max(0, Math.min(1, phase));
  const mean = 2 * Math.PI * fraction;
  let e = mean;
  for (let i = 0; i < 12; i++) e -= (e - orbit.e * Math.sin(e) - mean) / (1 - orbit.e * Math.cos(e));
  const x = orbit.a * (Math.cos(e) - orbit.e);
  const y = orbit.a * Math.sqrt(1 - orbit.e * orbit.e) * Math.sin(e);
  return { ...orbit, separation: Math.hypot(x, y), years: orbit.t * fraction, x, y };
}

export function siriusHAlpha(fraction) {
  return LAB_H_ALPHA * (1 + V_RED * Math.max(0, Math.min(1, fraction)) / SPEED_OF_LIGHT);
}

// Keep long target labels inside the chart without shifting markers.
export function binaryLabelX(x) {
  return Math.max(88, Math.min(452, x));
}

export function binaryOrbitLabel(x, y, secondary) {
  // Avoid the frame edges and, near the lower left, the AU scale legend.
  const dy = y < 44 ? 27 : y > 231 || !secondary ? -17 : 29;
  return { x: y > 222 && x < 148 ? 150 : binaryLabelX(x), y: y + dy };
}

const css = [
  '.binary-orbit-launch{position:absolute;z-index:7;left:max(14px,env(safe-area-inset-left));top:55%;min-height:44px;padding:8px 12px;border-radius:8px;border:1px solid #abc6e0;background:#101d32ec;color:#edf4ff;pointer-events:auto}',
  '#app:is(.hud-hidden,.clean-view,.warp-active) .binary-orbit-launch{display:none}',
  '.binary-observatory{box-sizing:border-box;width:min(725px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:94dvh;overflow:auto;overflow-wrap:anywhere;overscroll-behavior:contain;background:linear-gradient(135deg,#152740 0,#081120 72%);color:#edf4ff;border:1px solid #748ba6;border-radius:15px;padding:clamp(13px,2.4vw,25px);font:14px/1.48 system-ui,sans-serif}',
  '.binary-observatory::backdrop{background:#020610b9}',
  '.binary-observatory header,.binary-observatory .binary-controls{display:flex;align-items:center;justify-content:space-between;gap:8px}',
  '.binary-observatory header>div{min-width:0}.binary-observatory h2{font-size:clamp(17px,3vw,22px);margin:2px 0 5px}',
  '.binary-observatory p,.binary-observatory footer{margin:5px 0 0;color:#c6d6e9}',
  '.binary-observatory small{color:#ffdf9d}',
  '.binary-observatory button{min-height:42px;padding:6px 10px;border:1px solid #6a829e;border-radius:6px;color:#edf4ff;background:#101e32}',
  '.binary-observatory button[aria-pressed=true]{border-color:#ffdc91;color:#ffdc91;background:#24334a}',
  '.binary-observatory :is(button,input,a):focus-visible{outline:2px solid #ffe7b1;outline-offset:2px}',
  '.binary-observatory nav{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 8px}.binary-observatory nav button{flex:1 1 auto;max-width:100%;min-width:0;white-space:normal}',
  '.binary-observatory svg{display:block;box-sizing:border-box;width:100%;max-width:100%;height:auto;overflow:hidden;background:#081326;border:1px solid #4b6381;border-radius:9px}',
  '.binary-observatory .binary-controls{margin:5px 0}.binary-observatory input[type=range]{flex:1;min-width:0;height:35px;accent-color:#ffe09c;touch-action:pan-y}',
  '.binary-observatory output{white-space:nowrap;color:#ffe09c;font-variant-numeric:tabular-nums}',
  '.binary-observatory footer{border-top:1px solid #435873;padding-top:6px;margin-top:10px;font-size:13px}',
  '.binary-observatory a{color:#afdfff;text-underline-offset:2px}',
  '.binary-observatory .binary-facts{display:grid;gap:6px;padding:9px 12px;background:#081526;border:1px solid #4b6381;border-radius:9px}',
  '.binary-observatory .binary-facts p{margin:0}',
  '.binary-observatory [hidden]{display:none!important}',
  '@media(max-width:680px){.binary-orbit-launch{font-size:12px;top:57%}.binary-observatory{font-size:13px}.binary-observatory button{min-height:44px}.binary-observatory .binary-controls{flex-wrap:wrap}}',
].join('\n');

const links = {
  alpha: [['NASA/JPL 三星说明','https://science.nasa.gov/exoplanets/other-stars-other-worlds/our-nearest-celestial-neighbor-an-exotic-3-star-system/'],
    ['Akeson 2021：A/B 轨道','https://doi.org/10.3847/1538-3881/abfaff'],
    ['Kervella 2017：C 远轨','https://doi.org/10.1051/0004-6361/201629930']],
  sirius: [['NASA/Hubble 双星','https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/'],
    ['Bond 2017：实测轨道和半径','https://doi.org/10.3847/1538-4357/aa6af8'],
    ['Joyce 2018：Hα 红移','https://doi.org/10.1093/MNRAS/STY2404']],
};
const provenance = {
  alpha: ['实有：A、B 与比邻星 C 是三星系统；A/B 不是图中名为 α Cen 的巨行星。',
    '实有：比邻星 b 是观测发现的行星；d 有短周期检测，c 仍是候选。',
    '游戏设定：登陆场景、行星气候、卫星和拟态气巨星不代表已知天文实物。'],
  sirius: ['实有：天狼星 A 是主序星；天狼星 B 是白矮星，绝非冰巨行星。双星约每 50.13 年环绕一次。',
    '实测：STIS 检出白矮星 Hα 引力红移等效速度 80.65 ± 0.77 km/s。',
    '游戏设定：Sirius I–IV、卫星、气候和近轨可见尺寸不是已发现行星或测得物理尺度。'],
};

const SVG = 'http://www.w3.org/2000/svg';
function svgNode(parent, tag, attrs, content) {
  const node = document.createElementNS(SVG, tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (content) node.textContent = content;
  parent.appendChild(node);
  return node;
}
const palette = { A: '#acd7ff', B: '#ffe09d', C: '#ff9d81', muted: '#b4cce5' };
function chartText(svg, x, y, content, color=palette.muted, size=14, anchor='start') {
  svgNode(svg,'text',{x,y,fill:color,'font-size':size,'text-anchor':anchor},content);
}
function drawOrbit(svg, sample, wide, alpha, target) {
  const centerX=270, centerY=144, scale=wide? .019:5.65;
  const total=sample.m0+sample.m1, s0=-sample.m1/total, s1=sample.m0/total;
  const b=sample.a * Math.sqrt(1-sample.e*sample.e);
  const highlightFirst=target!=='sirius-b-dwarf' && !alpha;
  const c0=alpha? palette.B : palette.A, c1=wide? palette.C : alpha? '#ffac83' : '#f4fdff';
  for(const [s,c,label,name] of [[s0,c0,sample.tag0,0],[s1,c1,sample.tag1,1]]) {
    svgNode(svg,'ellipse',{cx:centerX-scale*s*sample.a*sample.e,cy:centerY,rx:scale*Math.abs(s)*sample.a,ry:scale*Math.abs(s)*b,
      stroke:c,fill:'none','stroke-opacity':.72,'stroke-dasharray':name?'5 4':''});
    const x=centerX+scale*s*sample.x,y=centerY+scale*s*sample.y, selected = name ? wide || target==='sirius-b-dwarf' : highlightFirst;
    if(selected)svgNode(svg,'circle',{cx:x,cy:y,r:17,stroke:c,fill:'none','stroke-opacity':.43});
    svgNode(svg,'circle',{cx:x,cy:y,r:name===0&&wide?4.5:name===1?8:10,fill:c});
    const pos=binaryOrbitLabel(x,y,Boolean(name));
    chartText(svg,pos.x,pos.y,label,c,14,'middle');
  }
  svgNode(svg,'path',{d:'M265 144H275M270 139V149',stroke:'#b1c9e0','stroke-opacity':.6});
  const ref=wide?4000:10;
  svgNode(svg,'path',{d:'M22 260h'+(ref*scale),stroke:'#9dbbd7','stroke-width':2});
  chartText(svg,22,249,ref.toLocaleString()+' AU');
  chartText(svg,18,23,'模型 · 俯看轨道平面（不是当晚星图）');
}
function drawRadii(svg, magnify) {
  svgNode(svg,'circle',{cx:150,cy:141,r:86,fill:'#b3d9ff'});
  chartText(svg,150,246,'天狼星 A',palette.A,16,'middle');
  svgNode(svg,'circle',{cx:365,cy:138,r:86*SIRIUS_B_RADIUS/SIRIUS_A_RADIUS*magnify,fill:'#fff3b0'});
  svgNode(svg,'circle',{cx:431,cy:138,r:86*EARTH_RADIUS_KM/SIRIUS_A_RADIUS*magnify,fill:'#94c9a8'});
  chartText(svg,365,234,'白矮星 B','#fff3b0',14,'middle');
  chartText(svg,431,234,'地球','#94c9a8',14,'middle');
  chartText(svg,18,23,magnify===1?'模型 · 三者使用同一半径比例':'模型 · B 与地球同时放大 ×'+magnify);
  chartText(svg,151,265,'约 '+Math.round(SIRIUS_A_RADIUS).toLocaleString()+' km',palette.muted,12,'middle');
  chartText(svg,398,265,'B 约 '+Math.round(SIRIUS_B_RADIUS).toLocaleString()+' km；地球 6,371 km',palette.muted,12,'middle');
}
function drawShift(svg, raw, fraction) {
  const x=w=>58+(w-656.42)/.27*425, a=raw?656.4753:LAB_H_ALPHA, b=raw?656.6466:siriusHAlpha(fraction);
  svgNode(svg,'path',{d:'M58 200H483',stroke:'#b4cce5','stroke-width':1.4});
  for(const w of [656.42,656.48,656.54,656.60,656.66]) {
    svgNode(svg,'path',{d:'M'+x(w)+' 196v9',stroke:'#b4cce5'});
    chartText(svg,x(w),224,w.toFixed(2),palette.muted,13,'middle');
  }
  for(const [w,y,c,tag] of [[a,64,'#a5d6ff',raw?'A · 观测线心':'Hα · 真空参考'],[b,116,'#ffb69d',raw?'B · 观测线心':'B · 校正量模型']]) {
    svgNode(svg,'path',{d:'M'+x(w)+' '+(y+12)+'V199',stroke:c,'stroke-width':2,'stroke-dasharray':y===64?'5 4':''});
    chartText(svg,Math.min(x(w)+8,402),y,tag,c,15);
    chartText(svg,Math.min(x(w)+8,402),y+20,w.toFixed(5)+' nm',c,12);
  }
  chartText(svg,18,23,raw?'实测线心标记 · Hubble/STIS 发布的 E1 位置平均值':'校正红移模型 · 只模拟线心位置，不画强度曲线');
  chartText(svg,483,246,'真空波长 / nm',palette.muted,12,'end');
}

function element(doc, tag, label, attrs={}) {
  const node = doc.createElement(tag);
  if(tag==='button')node.type='button';
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(label)node.textContent=label;
  return node;
}

function openPanel(slot, data, id) {
  const doc = slot.button.ownerDocument;
  const alpha = data.system === 'alpha-centauri';
  const type = alpha ? 'alpha' : 'sirius';
  const dialog = element(doc,'dialog',null,{class:'binary-observatory','data-binary-panel':id,'aria-labelledby':'binary-heading'});
  dialog.innerHTML = '<header><div><small data-spec></small><h2 id="binary-heading"></h2></div><button type="button" autofocus data-close>关闭</button></header><nav aria-label="观测层"></nav><svg viewBox="0 0 540 280" role="img" aria-label="恒星观测示意"></svg><div class="binary-facts" hidden></div><div class="binary-controls"><input type="range" min="0" max="100" value="0" step="1" aria-label="观测参数"><button type="button" data-secondary hidden></button><output></output></div><p data-note role="status"></p><footer>画面中恒星的大小与亮度为示意，不是在船上测量。<span></span></footer>';
  const $=s=>dialog.querySelector(s);
  $('[data-spec]').textContent=data.spec; $('#binary-heading').textContent=data.name+' · 恒星测量台';
  const svg=$('svg'), slider=$('input'), output=$('output'), secondary=$('[data-secondary]'), facts=$('.binary-facts'), note=$('[data-note]');
  for(const msg of provenance[type])facts.append(element(doc,'p',msg));
  for(const [label,url] of links[type]) {
    const a=element(doc,'a',label,{href:url,target:'_blank',rel:'noopener noreferrer'});
    $('footer span').append(' · ',a);
  }
  const modes=alpha?[['wide','比邻星 C 宽轨'],['inner','A/B 内双星'],['facts','观测与设定']]:
    [['inner','A/B 双星轨道'],['radii','半径对照'],['redshift','Hα 红移'],['facts','观测与设定']];
  let mode=data.defaultMode, zoom=false, raw=false;
  function refresh() {
    const n=Number(slider.value);
    facts.hidden=mode!=='facts'; svg.hidden=mode==='facts'; output.hidden=mode==='facts';
    slider.hidden=mode==='facts'||mode==='radii'||(mode==='redshift'&&raw);
    secondary.hidden=mode!=='radii'&&mode!=='redshift';
    secondary.textContent=mode==='radii'?(zoom?'按实际比例':'放大 B 与地球'):(raw?'看校正量示意':'看实测线心');
    svg.replaceChildren();
    if(mode==='facts') {
      note.textContent='飞行视图的相对距离、半径、光色与运行速度皆为游戏比例。';
    } else if(mode==='radii') {
      drawRadii(svg,zoom?80:1);
      output.textContent=zoom?'B、地球 ×80':'1:1 半径比例';
      note.textContent='Sirius B 的半径约为地球的 0.88 倍，质量约 1.02 倍太阳。图不表示二者的亮度和实际位置。';
    } else if(mode==='redshift') {
      drawShift(svg,raw,n/100);
      output.textContent=raw?'Δλ 0.1713 nm':siriusHAlpha(n/100).toFixed(5)+' nm';
      slider.setAttribute('aria-label','施加已发表红移校正量的比例');
      slider.setAttribute('aria-valuetext',n+'% '+output.textContent);
      note.textContent=raw?'观测 A/B 差值未作轨道与 A 自身引力校正，不等于校正后的引力项。':
        '校正后实测等效 80.65 ± 0.77 km/s。滑块演示施加 0–100% 校正量对 Hα 线心的影响；不是时间变化或谱线强度。';
    } else {
      const wide=mode==='wide', sample=binarySample(data.system,mode,n/100);
      drawOrbit(svg,sample,wide,alpha,id);
      output.textContent=sample.separation.toLocaleString('zh-CN',{maximumFractionDigits:wide?0:1})+' AU';
      slider.setAttribute('aria-label','从近星点起算的轨道时间比例');
      slider.setAttribute('aria-valuetext','公转周期 '+n+'%，相距 '+output.textContent);
      const years=sample.years.toLocaleString('zh-CN',{maximumFractionDigits:wide?0:1});
      note.textContent='距近星点 '+years+' 年。'+(wide?'约 54.7 万年一圈；论文据视差等推算当前三维间距约 12,947 AU。':alpha?'A/B 约 80 年一圈，C 的宽轨在另一尺度。':'实测 A/B 约 50.13 年一圈；这里没有绘入虚构行星。');
    }
  }
  const buttons = modes.map(([key,text]) => {
    const button=element(doc,'button',text,{'data-binary-mode':key,'aria-pressed':String(key===mode)});
    button.addEventListener('click',()=>{
      mode=key; raw=false; zoom=false; slider.value=key==='redshift'?'100':'0';
      for(const row of buttons)row.setAttribute('aria-pressed',String(row.dataset.binaryMode===key));
      refresh();
    });
    $('nav').append(button); return button;
  });
  slider.value=mode==='redshift'?'100':mode==='wide'?'50':'0';
  slider.addEventListener('input',refresh);
  secondary.addEventListener('click',()=>{ if(mode==='radii')zoom=!zoom; else raw=!raw; refresh(); });
  $('[data-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('close',()=>{dialog.remove();if(slot.dialog===dialog)slot.dialog=null;},{once:true});
  refresh();
  doc.body.append(dialog); slot.dialog=dialog; dialog.showModal();
}

export function syncBinaryObservation(app, system, id, resetInput) {
  const data=binaryIdentity(system,id);
  const active=mounts.get(app);
  if(active?.data===data)return;
  if(active) {
    active.dialog?.close(); active.button.remove(); mounts.delete(app);
  }
  if(!data)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('binary-observatory-css'))doc.head.append(element(doc,'style',css,{id:'binary-observatory-css'}));
  const button=element(doc,'button','恒星测量台',{class:'binary-orbit-launch','data-binary-observation':id,'aria-haspopup':'dialog'});
  const slot={ data,button,dialog:null };
  button.addEventListener('keydown',e=>{
    if(e.code==='Space'||e.code==='Enter')e.stopPropagation();
  });
  button.addEventListener('click',()=>{
    if(slot.dialog)return;
    resetInput?.(); openPanel(slot,data,id);
  });
  app.append(button); mounts.set(app,slot);
}
