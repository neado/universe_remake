const panes=new WeakMap();
const massGuide='proxima-b-mass-guide';
export const PROXIMA_B=Object.freeze({minimumMass:1.055,minimumError:0.055,periodDays:11.18465,minInclination:15,maxInclination:90});
const S=PROXIMA_B;
export const isProximaB=(system,id)=>system==='alpha-centauri'&&id==='proxima-b';
export function massAtInclination(input){
  const i=Number.isFinite(input)?Math.max(S.minInclination,Math.min(S.maxInclination,input)):90;
  const r=i*Math.PI/180, sin=Math.sin(r);
  return {inclination:i,ratio:Math.cos(r),projectedMass:S.minimumMass,
    mass:S.minimumMass/sin,error:S.minimumError/sin};
}
const css=[
  '.proxima-b-launch{position:absolute;left:16px;bottom:max(90px,env(safe-area-inset-bottom));z-index:7;min-height:44px;padding:7px 12px;border:1px solid #87adcf;border-radius:8px;background:#142435ed;color:#def4ff;pointer-events:auto}',
  '#app:is(.hud-hidden,.clean-view,.warp-active) .proxima-b-launch{display:none}',
  '#proxima-b-mass-guide{color:#eef7ff;background:#121f30;border:1px solid #7da3cc;border-radius:16px;padding:16px;width:min(720px,calc(100vw - 24px));max-height:calc(100dvh - 26px);overflow:auto;box-sizing:border-box}',
  '#proxima-b-mass-guide::backdrop{background:#070a15bb}',
  '#proxima-b-mass-guide header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}',
  '#proxima-b-mass-guide h2{margin:3px 0;font:700 clamp(19px,4vw,28px)/1.17 system-ui,sans-serif}',
  '#proxima-b-mass-guide p{margin:7px 0;font:14px/1.42 system-ui,sans-serif}',
  '#proxima-b-mass-guide small{color:#97d9fb}',
  '#proxima-b-mass-guide button{min-height:44px;color:#ecf6ff;background:#23364c;border:1px solid #7392af;border-radius:8px;padding:5px 10px;touch-action:manipulation}',
  '#proxima-b-mass-guide button[aria-current=true]{background:#315e78;border-color:#baf2ff}',
  '#proxima-b-mass-guide button:focus-visible,#proxima-b-mass-guide input:focus-visible{outline:2px solid #c4effd;outline-offset:2px}',
  '#proxima-b-mass-guide svg{display:block;width:100%;max-height:42vh;margin:9px 0 3px}',
  '#proxima-b-mass-guide .pb-row{display:flex;gap:7px;flex-wrap:wrap}',
  '#proxima-b-mass-guide input{width:100%;min-height:32px;accent-color:#8fddfe}',
  '#proxima-b-mass-guide a{color:#a8e5ff;overflow-wrap:anywhere}',
  '@media(max-width:470px){.proxima-b-launch{left:10px;bottom:calc(148px + env(safe-area-inset-bottom));max-width:57vw}#proxima-b-mass-guide{padding:11px}#proxima-b-mass-guide button{padding:4px 8px}}'
].join('\n');
const archive='https://exoplanetarchive.ipac.caltech.edu/overview/Proxima%20Centauri%20b';
const paper='https://www.aanda.org/articles/aa/pdf/2025/08/aa53728-25.pdf';
const nasa='https://science.nasa.gov/exoplanet-catalog/proxima-centauri-b/';
const fmt=x=>x.toFixed(3);
function diagram(modal,value) {
  const d=massAtInclination(value);
  const yR=Math.max(1,88*d.ratio), progress=Math.cos(.4), mx=144+105*progress, my=133+yR*Math.sin(.4);
  const graph=[];
  for(let i=15;i<=90;i++)graph.push((i===15?'M':'L')+(324+(i-15)*210/75).toFixed(2)+','+(220-(massAtInclination(i).mass-1)*42).toFixed(2));
  const gx=324+(d.inclination-15)*210/75, gy=220-(d.mass-1)*42;
  modal.querySelector('svg').innerHTML=
    '<rect x="1" y="1" width="558" height="268" rx="10" fill="#0a1624"/>'+
    '<g fill="#dcf0fc" font-size="14"><text x="17" y="28">投影到天球</text><text x="324" y="28">同一测速信号允许的质量</text></g>'+
    '<ellipse cx="144" cy="133" rx="105" ry="88" fill="none" stroke="#6d7d97" stroke-dasharray="5 5"/>'+
    '<ellipse cx="144" cy="133" rx="105" ry="'+yR.toFixed(1)+'" fill="#2b627b44" stroke="#64c5f0" stroke-width="3"/>'+
    '<circle cx="144" cy="133" r="13" fill="#ffbb8d"/>'+
    '<circle cx="'+mx.toFixed(1)+'" cy="'+my.toFixed(1)+'" r="6" fill="#daf7ff" stroke="#163d56" stroke-width="2"/>'+
    '<path d="M324 52V220H535" fill="none" stroke="#677f9a"/>'+
    '<path d="M324 94H535M324 136H535M324 178H535" stroke="#293e57" stroke-dasharray="3 5"/>'+
    '<path d="'+graph.join(' ')+'" fill="none" stroke="#6acfef" stroke-width="3"/>'+
    '<path d="M324 '+(220-(S.minimumMass-1)*42).toFixed(2)+'H535" fill="none" stroke="#ffb487" stroke-dasharray="5 4"/>'+
    '<path d="M'+gx.toFixed(1)+' 52V220" stroke="#bfd9ef" stroke-dasharray="3 4"/>'+
    '<circle cx="'+gx.toFixed(1)+'" cy="'+gy.toFixed(1)+'" r="6" fill="#c9f3ff" stroke="#113d53" stroke-width="2"/>'+
    '<g fill="#b8d4eb" font-size="13"><text x="10" y="253">虚线圆：假想正视原轨道</text><text x="282" y="224">1 M⊕</text><text x="282" y="182">2 M⊕</text><text x="282" y="140">3 M⊕</text><text x="282" y="98">4 M⊕</text><text x="324" y="246">15°</text><text x="534" y="246" text-anchor="end">90°</text></g>';
  modal.querySelector('output').textContent='假设倾角 '+d.inclination+'° → 质量约 '+fmt(d.mass)+' ± '+fmt(d.error)+' 个地球质量';
  modal.querySelectorAll('[data-pb-angle]').forEach(btn=>btn.setAttribute('aria-current',String(Number(btn.dataset.pbAngle)===d.inclination)));
}
function makePanel(doc) {
  const box=doc.createElement('dialog');box.id=massGuide;box.setAttribute('aria-labelledby','pb-guide-title');
  box.innerHTML='<header><div><small>比邻星 b · 已确认行星 / 倾角实验</small><h2 id="pb-guide-title">为什么测速只给出最小质量？</h2></div><button type="button" data-pb-close>关闭</button></header>'+
    '<p>已发表的径向速度拟合：<b>周期约 11.185 天</b>，<b>m·sin i = 1.055 ± 0.055 个地球质量</b>。</p>'+
    '<svg viewBox="0 0 560 270" role="img" aria-label="轨道投影和给定径向速度模型下的质量曲线"></svg>'+
    '<label for="pb-angle">假设轨道相对天球的倾角（90° 为从侧面看）</label><input id="pb-angle" type="range" min="15" max="90" value="90" step="1">'+
    '<div class="pb-row"><button type="button" data-pb-angle="90">90° 侧面</button><button type="button" data-pb-angle="60">60°</button><button type="button" data-pb-angle="30">30°</button><button type="button" data-pb-angle="15">15°</button></div>'+
    '<p><output aria-live="polite"></output></p>'+
    '<p>橙色虚线始终是给定的 m·sin i，蓝线是改变未知倾角时得到的近似质量。只换算给定测速结果，不是测到真实倾角或凌星。± 值只换算拟合误差，不包含倾角不确定度。轨道画成简化圆，星体和尺度不按比例。游戏的海洋、湿润大气和地表不是观测；居于宜居带也不等于有液态水或生命。</p>'+
    '<p><a href="'+archive+'" target="_blank" rel="noreferrer">NASA 档案</a> · <a href="'+paper+'" target="_blank" rel="noreferrer">Suárez Mascareño 等 2025</a> · <a href="'+nasa+'" target="_blank" rel="noreferrer">NASA 天体卡</a></p>';
  const input=box.querySelector('input');
  input.addEventListener('input',()=>diagram(box,Number(input.value)));
  box.querySelectorAll('[data-pb-angle]').forEach(b=>b.addEventListener('click',()=>{input.value=b.dataset.pbAngle;diagram(box,Number(input.value))}));
  box.querySelector('[data-pb-close]').addEventListener('click',()=>box.close());
  box.addEventListener('keydown',e=>e.stopPropagation());
  diagram(box,90);return box;
}
export function syncProximaBObservation(app,system,id,reset) {
  if(!app)return;
  const old=panes.get(app);
  if(!isProximaB(system,id)){if(old){old.panel?.remove();old.launch.remove();panes.delete(app)}return;}
  if(old)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('pb-mass-style')){const sheet=doc.createElement('style');sheet.id='pb-mass-style';sheet.textContent=css;doc.head.append(sheet)}
  const launch=doc.createElement('button');launch.type='button';launch.className='proxima-b-launch';launch.dataset.proximaBObservation=id;
  launch.textContent='比邻星 b · 倾角与质量';launch.setAttribute('aria-haspopup','dialog');
  const row={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation()});
  launch.addEventListener('click',()=>{if(row.panel?.open)return;reset?.();
    const panel=makePanel(doc);row.panel=panel;doc.body.append(panel);
    panel.addEventListener('close',()=>{panel.remove();row.panel=null;if(launch.isConnected)launch.focus()},{once:true});
    panel.showModal();
  });
  panes.set(app,row);app.append(launch);
}
