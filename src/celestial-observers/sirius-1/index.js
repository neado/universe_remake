// Sirius I is a fictional target. Only the laboratory wavelength centres
// below are empirical; no spectra, planet or chemistry are claimed for Sirius.
export const sources = Object.freeze({
  lab: 'https://physics.nist.gov/PhysRefData/Handbook/Tables/sodiumtable2_a.htm',
  mercury: 'https://science.nasa.gov/photojournal/mercurys-sodium-tail/',
  binary: 'https://science.nasa.gov/missions/hubble/measuring-a-white-dwarf-star/',
});
export const sodiumLines = Object.freeze([
  Object.freeze({ id:'d2', label:'D₂', nm:588.9950, area:.073 }),
  Object.freeze({ id:'d1', label:'D₁', nm:589.5924, area:.039 }),
]);
export const sodiumBoundary = '天狼星 A／B 为实测双星；Sirius I 和它的钠蒸气是虚构设定。波长参考 NIST 钠原子谱线，水星钠发射仅作 NASA 观测类比。曲线、强度与滤窗为示意，不是天狼星光谱或行星检出。';
const windows = Object.freeze({
  d2: { name:'钠 D₂', nm:sodiumLines[0].nm, flame:'#ffa1ae' },
  d1: { name:'钠 D₁', nm:sodiumLines[1].nm, flame:'#ffd087' },
  nearby: { name:'邻近连续谱', nm:590.54, flame:'#8cddf4' },
});
const presets = [['精细',.12],['中等',.38],['粗略',.88]];
const intrinsic = .048;
const base = .125;
const bandWidth = .16;
const limits = [.08,1.0];
const view = [588.36,590.77];
const clamp = (n,min,max,fallback) => Number.isFinite(n) ? Math.max(min,Math.min(max,n)) : fallback;
const unit = n => n.toFixed(2);
const coord = x => x.toFixed(3);

export function isSiriusI(spec,target) {
  const body = target?.body ?? target;
  return spec?.id==='sirius' && spec.isCatalogPreset===true && !spec.procedural &&
    body?.id==='sirius-1' && (target?.id==null || target.id===body.id) &&
    !target?.procedural && !body.procedural && !target?.isMoon && !target?.isStar && !body.isMoon && !body.isStar &&
    [target?.systemId,body.systemId].every(id=>id==null || id==='sirius');
}

export function modelSpectrum(nm,instrumentFwhm,showSodium=true) {
  const width = clamp(instrumentFwhm,...limits,presets[0][1]);
  const sigma = Math.hypot(width,intrinsic) / (2*Math.sqrt(2*Math.log(2)));
  if (!showSodium) return base;
  let value=base;
  for (const line of sodiumLines) {
    value += line.area/(Math.sqrt(2*Math.PI)*sigma)*Math.exp(-.5*((nm-line.nm)/sigma)**2);
  }
  return value;
}

export function modelWindow(key,instrumentFwhm,showSodium=true) {
  const band = Object.hasOwn(windows,key) ? windows[key] : windows.d2;
  const segments = 48;
  let total=0;
  for(let i=0;i<=segments;i++){
    total += (i===0 || i===segments ? .5 : 1)*modelSpectrum(band.nm+bandWidth*(i/segments-.5),instrumentFwhm,showSodium);
  }
  return { ...band, mean:total/segments, halfWidth:bandWidth/2 };
}

export function modelPeakCount(instrumentFwhm,showSodium=true) {
  if (!showSodium) return 0;
  const delta=.003;
  let peaks=0;
  for (let nm=588.80; nm<589.82; nm+=delta) {
    const y=modelSpectrum(nm,instrumentFwhm);
    if (y>modelSpectrum(nm-delta,instrumentFwhm) && y>=modelSpectrum(nm+delta,instrumentFwhm)) peaks++;
  }
  return peaks;
}

const css=`
.sirius-na-launch{position:fixed;top:max(73px,calc(env(safe-area-inset-top) + 68px));left:50%;transform:translateX(-50%);z-index:25;max-width:calc(100vw - 32px);background:#182338ed;color:#fff0cb;border:1px solid #c3a572;border-radius:9px;padding:8px 13px;min-height:44px;font:600 14px system-ui;cursor:pointer}
#app:is(.hud-hidden,.clean-view,.warp-cinema) .sirius-na-launch{display:none}
.sirius-na-dialog{box-sizing:border-box;width:min(800px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:calc(100dvh - 28px);margin:auto;padding:clamp(12px,2.6vw,22px);overflow:auto;overscroll-behavior:contain;border:1px solid #806a59;border-radius:14px;background:#101925;color:#eaf1fa;font:14px/1.43 system-ui,sans-serif;box-shadow:0 22px 85px #02040abf}
.sirius-na-dialog::backdrop{background:#080b12d4}
.sirius-na-dialog header{display:flex;justify-content:space-between;align-items:flex-start;gap:7px}
.sirius-na-dialog h2{font-size:clamp(18px,4.2vw,28px);margin:1px 0 4px;color:#ffedcd}
.sirius-na-dialog small{color:#a9c8dc}
.sirius-na-boundary{margin:7px 0 9px;padding:7px 10px;background:#37292485;border-left:2px solid #e4aa7d;color:#ffeacb;font-size:12.5px}
.sirius-na-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0}
.sirius-na-dialog button{background:#162d41;border:1px solid #5a7e97;border-radius:8px;color:#e6f5ff;min-height:44px;padding:5px 9px;font:600 13px system-ui;cursor:pointer}
.sirius-na-dialog button[aria-pressed=true]{border-color:#efb87d;background:#3b302a;color:#ffdfb7}
.sirius-na-dialog :is(button,input,a):focus-visible,.sirius-na-launch:focus-visible{outline:2px solid #9be2f5;outline-offset:2px}
.sirius-na-dialog svg{display:block;width:100%;height:auto;background:#0b1523;border:1px solid #2d455d;border-radius:10px;box-sizing:border-box}
.sirius-na-dialog label{display:grid;gap:2px;margin:4px 0}
.sirius-na-dialog input[type=range]{width:100%;accent-color:#e7a975;margin:0;min-height:30px}
.sirius-na-dialog output{display:block;min-height:2.4em;color:#c9f1ff;margin-top:7px;font-variant-numeric:tabular-nums}
.sirius-na-dialog footer{color:#a8c6dc;font-size:12px;border-top:1px solid #344c62;padding-top:7px;margin-top:5px}
.sirius-na-dialog a{color:#bde7ff;overflow-wrap:anywhere}
@media(max-width:700px){.sirius-na-launch{top:calc(194px + env(safe-area-inset-top));} #app:has(.mission-panel:not(.collapsed,[hidden])) .sirius-na-launch{display:none}}
@media(max-width:700px) and (max-height:520px){.sirius-na-launch{top:calc(110px + env(safe-area-inset-top));}}
`;
const panels=new WeakMap();
const node=(doc,tag,txt='',attrs={})=>{
  const e=doc.createElement(tag); if(txt)e.textContent=txt;
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
  return e;
};
function drawPlot(svg,key,resolution,on) {
  const area=modelWindow(key,resolution,on);
  const x=nm=>52+(nm-view[0])/(view[1]-view[0])*608;
  const y=value=>186-value*172;
  const xTicks=[588.5,589,589.5,590,590.5];
  const grid=xTicks.map(n=>`<path d="M${coord(x(n))} 30V186" stroke="#2a4054"/><text x="${coord(x(n))}" y="206" text-anchor="middle">${n.toFixed(1)}</text>`).join('');
  const nd=sodiumLines.map(l=>`<path d="M${coord(x(l.nm))} 29V186" stroke="#7696a6" stroke-dasharray="5 4"/>
    <text x="${coord(x(l.nm))}" y="23" text-anchor="middle">${l.label} ${l.nm.toFixed(4)}</text>`).join('');
  const data=[];
  for (let i=0;i<=280;i++) {
    const sample=view[0]+(view[1]-view[0])*i/280;
    data.push(coord(x(sample))+','+coord(y(modelSpectrum(sample,resolution,on))));
  }
  const path='M'+data.join(' L');
  const left=x(area.nm-area.halfWidth), right=x(area.nm+area.halfWidth);
  svg.innerHTML=`<g font-family="system-ui,sans-serif" font-size="15" fill="#b6d7e8">
    <path d="M52 30V186H660" fill="none" stroke="#698497"/>
    <path d="M52 100H660" stroke="#30485b" stroke-dasharray="4 4"/>
    <text x="12" y="105">0.5</text><text x="18" y="189">0</text>
    ${grid}${nd}<text x="660" y="225" text-anchor="end">空气波长 · nm</text>
    <rect x="${coord(left)}" y="30" width="${coord(right-left)}" height="156" fill="${area.flame}" fill-opacity=".21"/>
    <path d="${path} L660,186 L52,186 Z" fill="#ecac6440"/>
    <path d="${path}" fill="none" stroke="#ffd381" stroke-width="3" stroke-linejoin="round"/>
    <text x="56" y="226">亮带：固定 0.16 nm 采样窗</text></g>`;
}

function buildPanel(doc,launcher,reset) {
  const dialog=node(doc,'dialog','',{class:'sirius-na-dialog','data-sirius-na-dialog':'','aria-labelledby':'sirius-na-title'});
  const title=node(doc,'div'); const header=node(doc,'header');
  title.append(node(doc,'small','虚构行星 · 光谱辨认'),node(doc,'h2','Sirius I · 钠双线观测',{id:'sirius-na-title'}));
  const close=node(doc,'button','关闭',{type:'button','data-sirius-na-close':''});
  header.append(title,close);
  const boundary=node(doc,'p',sodiumBoundary,{class:'sirius-na-boundary','data-sirius-na-boundary':''});
  const bands=node(doc,'div','',{class:'sirius-na-row',role:'group','aria-label':'采样窗位置'});
  const widthRow=node(doc,'div','',{class:'sirius-na-row',role:'group','aria-label':'模拟仪器分辨率预设'});
  const widthLabel=node(doc,'label','仪器线宽 FWHM：越宽越难分开双线');
  const range=node(doc,'input','',{type:'range',min:limits[0],max:limits[1],step:.01,value:presets[0][1],'data-sirius-na-width':''});
  widthLabel.append(range);
  const plot=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  plot.setAttribute('viewBox','0 0 680 234'); plot.setAttribute('role','img');
  plot.setAttribute('aria-label','模拟钠双线和滤窗，纵轴为任意相对单位');
  const signal=node(doc,'button','显示假想钠线',{type:'button','data-sirius-na-signal':''});
  const measured=node(doc,'output','',{role:'status','data-sirius-na-output':''});
  const footer=node(doc,'footer');
  const links=['NIST 波长','NASA 水星钠类比','Hubble 实测 Sirius A／B'];
  Object.values(sources).forEach((href,i)=>{
    if(i)footer.append(doc.createTextNode(' · '));
    footer.append(node(doc,'a',links[i],{href,target:'_blank',rel:'noopener noreferrer'}));
  });
  let key='d2',on=true;
  function update(){
    const resolution=Number(range.value);
    const band=modelWindow(key,resolution,on);
    const maxima=modelPeakCount(resolution,on);
    const reading=on ? (maxima===2 ? '双峰可分' : '双线混叠') : '仅连续谱参照';
    measured.textContent=reading+'｜'+band.name+' '+band.nm.toFixed(4)+' nm · 窗内平均 '+band.mean.toFixed(3)+'（模型相对单位）｜线宽 '+unit(resolution)+' nm';
    range.setAttribute('aria-valuetext',unit(resolution)+' 纳米；'+reading);
    signal.setAttribute('aria-pressed',String(on));
    bandButtons.forEach(([k,b])=>b.setAttribute('aria-pressed',String(k===key)));
    widthButtons.forEach(([w,b])=>b.setAttribute('aria-pressed',String(w===resolution)));
    drawPlot(plot,key,resolution,on);
  }
  const bandButtons=Object.entries(windows).map(([id,v])=>{
    const b=node(doc,'button',v.name,{type:'button','data-sirius-na-band':id});
    b.addEventListener('click',()=>{key=id;update();}); bands.append(b);return [id,b];
  });
  const widthButtons=presets.map(([label,w])=>{
    const b=node(doc,'button',label+' '+unit(w),{type:'button','data-sirius-na-preset':String(w)});
    b.addEventListener('click',()=>{range.value=String(w);update();});widthRow.append(b);return [w,b];
  });
  signal.addEventListener('click',()=>{on=!on;update();});
  widthRow.append(signal);
  range.addEventListener('input',update);
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('keyup',e=>e.stopPropagation());
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{dialog.remove();if(launcher.isConnected)launcher.focus();});
  dialog.append(header,boundary,bands,plot,widthLabel,widthRow,measured,footer);
  update(); reset?.();
  return dialog;
}

export function syncSiriusIObservation(app,spec,target,resetInput) {
  const old=panels.get(app);
  if(!isSiriusI(spec,target)){
    if(old){
      const dialog=old.dialog;
      if(dialog?.open)dialog.close();
      dialog?.remove();
      old.launcher.remove();
      panels.delete(app);
    }
    return;
  }
  if(old)return;
  const doc=app.ownerDocument;
  if(!doc.querySelector('style[data-sirius-na-style]'))doc.head.append(node(doc,'style',css,{'data-sirius-na-style':''}));
  const launch=node(doc,'button','Sirius I · 钠双线',{type:'button',class:'sirius-na-launch','data-sirius-na-observation':'sirius-1','aria-haspopup':'dialog'});
  const state={launcher:launch,dialog:null};
  launch.addEventListener('click',()=>{
    if(!launch.isConnected || panels.get(app)!==state || state.dialog?.open)return;
    state.dialog=buildPanel(doc,launch,resetInput);
    app.append(state.dialog);
    state.dialog.showModal();
  });
  app.append(launch);
  panels.set(app,state);
}
