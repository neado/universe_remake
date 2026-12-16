// Fictional Miller clock comparison. This state never enters body ephemerides,
// physics, flight controls, game time scale, weather, or render materials.
const ATLAS = ['gargantua','gargantua-miller'];
const EXPLORE = ['gargantua-bh','bh-ice'];
export const MILLER_STORY_YEARS_PER_HOUR = 7;
export const JULIAN_YEAR_MINUTES = 365.25 * 24 * 60;
export const millerClockSources = Object.freeze({
  story:'https://www.its.caltech.edu/~kip/index.html/PubScans/VI-59.pdf#page=6',
  real:'https://www.nist.gov/news-events/news/2022/02/jila-atomic-clocks-measure-einsteins-general-relativity-millimeter-scale',
});
export const millerClockBoundary = '米勒星、冰洋及 1 小时对 7 年均为科幻设定；借用真实的引力时间膨胀概念。不是观测、轨道求解、潮汐或浪高预报，也不更改游戏时钟。';
const matches = (pair,systemId,bodyId) => systemId===pair[0] && bodyId===pair[1];
export function isMillerClockTarget(systemId,bodyId) {
  return matches(ATLAS,systemId,bodyId) || matches(EXPLORE,systemId,bodyId);
}
export function millerClockComparison(minutes,sameRate=false) {
  const raw = Number(minutes);
  const local = Number.isFinite(raw) ? Math.max(0,Math.min(60,raw)) : 0;
  const far = sameRate ? local : local / 60 * MILLER_STORY_YEARS_PER_HOUR * JULIAN_YEAR_MINUTES;
  return { localMinutes:local, farMinutes:far, farYears:far/JULIAN_YEAR_MINUTES, sameRate:Boolean(sameRate) };
}
const fixed = new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
function farTime(value) {
  if (value.farYears >= 1) return value.farYears.toFixed(2)+' 年';
  if (value.farMinutes >= 24*60) return fixed.format(value.farMinutes/(24*60))+' 天';
  return fixed.format(value.farMinutes)+' 分钟';
}
const modes = [['剧情倍率',false],['同速参照',true]];
const css = `
.miller-clock-entry {margin:5px 0 8px}
.miller-clock-entry.atlas-clock {position:fixed;z-index:25;top:max(73px,calc(env(safe-area-inset-top) + 69px));left:50%;transform:translateX(-50%);margin:0}
.miller-clock-entry.explore-clock .miller-launch {width:100%;text-align:left}
.miller-clock button, .miller-launch {min-height:42px;padding:6px 12px;border-radius:8px;border:1px solid #4f879b;background:#122739;color:#e6f4ff;font:600 13px/1.3 system-ui;cursor:pointer}
.miller-launch {min-height:44px;background:#0c2134ef;border-color:#80b9ca}
.miller-clock :is(button,input,a):focus-visible,.miller-launch:focus-visible {outline:2px solid #ffdc9a;outline-offset:2px}
.miller-clock button[aria-pressed=true] {border-color:#ffd59a;background:#2e3640;color:#ffe6b8}
.miller-clock {box-sizing:border-box;width:min(760px,94vw);max-width:94vw;max-height:92dvh;overflow:auto;overscroll-behavior:contain;margin:auto;padding:clamp(13px,3vw,23px);border:1px solid #527d94;border-radius:16px;background:#091725;color:#e5f2ff;font:14px/1.5 system-ui;box-shadow:0 22px 110px #0012}
.miller-clock::backdrop {background:#030913da}
.miller-clock header {display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.miller-clock h2 {font-size:clamp(20px,4vw,28px);margin:2px 0 0;color:#f0f9ff}
.miller-clock small,.miller-clock footer {color:#a9ccde}
.miller-boundary {margin:9px 0 12px;padding:8px 10px;border-left:2px solid #e7ac64;background:#32292180;color:#fff0d4;font-size:12.5px}
.miller-options,.miller-presets {display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.miller-readouts {display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:12px}
.miller-readouts section {background:#142c3a;padding:8px 11px;border:1px solid #376679;border-radius:9px}
.miller-readouts output {display:block;color:#a8e2ff;font-size:clamp(23px,7vw,36px);font-weight:700;font-variant-numeric:tabular-nums}
.miller-readouts section:last-child output {color:#ffd6a4}
.miller-track-row {margin-top:12px}
.miller-track {position:relative;height:12px;border-radius:7px;background:repeating-linear-gradient(90deg,#20394a 0% 24.8%,#507081 24.8% 25%);overflow:hidden}
.miller-track span {display:block;width:0;height:100%;background:linear-gradient(90deg,#63adcf,#b3e6fb);min-width:2px}
.miller-track-row.far .miller-track span {background:linear-gradient(90deg,#c98157,#ffd6a4)}
.miller-ticks {display:flex;justify-content:space-between;font-size:11.5px;color:#a4c7d9}
.miller-input {display:grid;gap:2px;margin-top:10px}
.miller-input input {width:100%;accent-color:#86ccea;margin:0;min-height:31px}
.miller-clock footer {font-size:12px;margin-top:13px;padding-top:9px;border-top:1px solid #355269}
.miller-clock a {color:#b8e3ff}
@media(max-width:700px){.miller-clock-entry.atlas-clock {top:calc(195px + env(safe-area-inset-top));}.miller-clock button{min-height:44px}}
@media(max-width:700px) and (max-height:540px){.miller-clock-entry.atlas-clock {top:calc(109px + env(safe-area-inset-top));}}
`;

function node(doc,tag,text='',attrs={}) {
  const element=doc.createElement(tag);
  if (text) element.textContent=text;
  for (const [name,value] of Object.entries(attrs)) element.setAttribute(name,String(value));
  return element;
}
let serial=0;
function build(doc,bodyId,place,resetInput) {
  if (!doc.querySelector('style[data-miller-clock-style]')) {
    doc.head.append(node(doc,'style',css,{'data-miller-clock-style':''}));
  }
  const box=node(doc,'div','',{class:'miller-clock-entry '+place+'-clock','data-miller-clock':bodyId});
  const launch=node(doc,'button','米勒星 · 双钟对照',{type:'button',class:'miller-launch','data-miller-clock-launch':'',
    'aria-haspopup':'dialog'});
  const key='miller-clock-'+(++serial);
  const dialog=node(doc,'dialog','',{class:'miller-clock','aria-labelledby':key,'data-miller-clock-dialog':''});
  const header=node(doc,'header');
  const title=node(doc,'div');
  title.append(node(doc,'small','故事时标 · 不是观测数据'),node(doc,'h2','米勒星 · 双钟对照',{id:key}));
  const close=node(doc,'button','关闭',{type:'button','aria-label':'关闭米勒星双钟对照','data-miller-clock-close':''});
  header.append(title,close);
  const boundary=node(doc,'p',millerClockBoundary,{class:'miller-boundary','data-miller-clock-boundary':''});
  const chooser=node(doc,'div','',{class:'miller-options',role:'group','aria-label':'时钟速率参照'});
  const readouts=node(doc,'div','',{class:'miller-readouts','aria-live':'polite'});
  const local=node(doc,'output','',{'data-miller-clock-local':'','aria-label':'米勒星故事钟读数'});
  const far=node(doc,'output','',{'data-miller-clock-far':'','aria-label':'远方参照钟读数'});
  for (const [label,value] of [['米勒星故事钟',local],['远方参照钟',far]]) {
    const card=node(doc,'section');
    card.append(node(doc,'small',label),value);
    readouts.append(card);
  }
  function track(title,ticks,extra='') {
    const row=node(doc,'div','',{class:'miller-track-row '+extra,'aria-hidden':'true'});
    const rule=node(doc,'div','',{class:'miller-track'});
    const fill=node(doc,'span');
    const keys=node(doc,'div','',{class:'miller-ticks'});
    rule.append(fill);
    for (const text of ticks) keys.append(node(doc,'span',text));
    row.append(node(doc,'small',title),rule,keys);
    return [row,fill];
  }
  const [localRow,localFill]=track('本地刻度',['0','15','30','45','60 分钟']);
  const [farRow,farFill]=track('远方刻度（始终以 7 年为全宽）',['0','1.75','3.5','5.25','7 年'],'far');
  const inputLabel=node(doc,'label','拨动米勒星故事钟',{class:'miller-input'});
  const input=node(doc,'input','',{type:'range',min:0,max:60,step:1,value:0,'data-miller-clock-time':''});
  inputLabel.append(input);
  const presets=node(doc,'div','',{class:'miller-presets',role:'group','aria-label':'常用故事时刻'});
  const explanation=node(doc,'small','',{role:'status','data-miller-clock-explanation':''});
  const footer=node(doc,'footer');
  footer.append(node(doc,'a','Kip Thorne：剧情设定',{href:millerClockSources.story,target:'_blank',rel:'noopener noreferrer'}),
    doc.createTextNode(' · '),node(doc,'a','NIST：真实原子钟实验',{href:millerClockSources.real,target:'_blank',rel:'noopener noreferrer'}));
  let same=false;
  function render() {
    const t=millerClockComparison(input.value,same);
    local.textContent=fixed.format(t.localMinutes)+' 分钟';
    far.textContent=farTime(t);
    input.setAttribute('aria-valuetext',local.textContent+'；远方 '+far.textContent);
    localFill.style.width=(100*t.localMinutes/60)+'%';
    farFill.style.width=(100*t.farYears/MILLER_STORY_YEARS_PER_HOUR)+'%';
    explanation.textContent=same
      ? '同速参照：两钟经过相同时间。远方点在 7 年刻度起点附近，不表示远方钟停止。'
      : '两个刻度采用不同单位。时差由故事倍率给定，不是从画面或轨道算出来的。';
    modeButtons.forEach(([btn,reference])=>btn.setAttribute('aria-pressed',String(same===reference)));
  }
  const modeButtons=modes.map(([label,reference])=>{
    const btn=node(doc,'button',label,{type:'button','data-miller-clock-mode':reference?'same':'story'});
    btn.addEventListener('click',()=>{same=reference;render();});
    chooser.append(btn);
    return [btn,reference];
  });
  for (const at of [0,1,5,30,60]) {
    const btn=node(doc,'button',at+' 分钟',{type:'button','data-miller-clock-preset':at});
    btn.addEventListener('click',()=>{input.value=at;render();});
    presets.append(btn);
  }
  input.addEventListener('input',render);
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('keyup',event=>event.stopPropagation());
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{if (launch.isConnected) launch.focus();});
  launch.addEventListener('click',()=>{
    if(!launch.isConnected || dialog.open) return;
    resetInput?.();
    same=false;
    input.value=0;
    render();
    dialog.showModal();
  });
  dialog.append(header,boundary,chooser,readouts,localRow,farRow,inputLabel,presets,explanation,footer);
  box.append(launch,dialog);
  render();
  return { box,dispose(){ if(dialog.open) dialog.close(); box.remove(); } };
}

export function createMillerClockObservation(systemId,bodyId,resetInput,doc=globalThis.document) {
  return matches(EXPLORE,systemId,bodyId) && doc
    ? build(doc,bodyId,'explore',resetInput).box : null;
}
const active=new WeakMap();
export function syncMillerClockObservation(app,systemId,bodyId,resetInput) {
  const existing=active.get(app);
  if (!matches(ATLAS,systemId,bodyId)) {
    if (existing) { existing.dispose(); active.delete(app); }
    return;
  }
  if (!existing) {
    const view=build(app.ownerDocument,bodyId,'atlas',resetInput);
    app.append(view.box);
    active.set(app,view);
  }
}
