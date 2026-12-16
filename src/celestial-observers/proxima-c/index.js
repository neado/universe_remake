const panels=new WeakMap();
const PANEL='proxima-c-window';
export const CANDIDATE=Object.freeze({days:1900,plusDays:96,minusDays:82,amplitude:1.2,amplitudeError:.4});
export const isProximaC=(system,id)=>system==='alpha-centauri'&&id==='proxima-c';
export const velocity=(years,model='candidate')=>{
  const w=2*Math.PI*365.25/CANDIDATE.days;
  if(model==='candidate')return CANDIDATE.amplitude*Math.sin(years*w);
  if(model==='alternative')return 2.7*Math.tanh(years*w*CANDIDATE.amplitude/2.7);
  return 0;
};
export function buildWindow(duration=1,cadence='season',model='compare'){
  const years=Math.max(1,Math.min(10,Number(duration)||1));
  const xs=Array.from({length:151},(_,i)=>(i/150-.5)*years);
  const regular=Array.from({length:Math.floor(years*12)+1},(_,i)=>-years/2+i/12);
  const phases=regular.filter(t=>cadence==='monthly'||((t+.82)%1+1)%1<.53);
  const residual=Math.sqrt(phases.reduce((s,t)=>s+(velocity(t)-velocity(t,'alternative'))**2,0)/phases.length);
  return {years,xs,phases,residual,model,cadence};
}
const archive='https://exoplanet.ipac.caltech.edu/overview/proxima%20centauri';
const paper='https://www.aanda.org/articles/aa/pdf/2025/08/aa53728-25.pdf';
const css=[
'.pc-launch{position:absolute;left:16px;bottom:max(90px,env(safe-area-inset-bottom));z-index:7;min-height:44px;padding:7px 14px;border:1px solid #f1b782;border-radius:9px;background:#182139ef;color:#ffe2c5;pointer-events:auto}',
'#app:is(.hud-hidden,.clean-view,.warp-active) .pc-launch{display:none}',
'#proxima-c-window{color:#eaf3ff;background:linear-gradient(145deg,#182744,#101728 64%);border:1px solid #718cb2;border-radius:17px;padding:16px;width:min(760px,calc(100vw - 24px));max-height:calc(100dvh - 26px);overflow:auto;box-sizing:border-box;box-shadow:0 0 75px #536fa43b}',
'#proxima-c-window::backdrop{background:#080b1acc}',
'#proxima-c-window header{display:flex;align-items:start;justify-content:space-between;gap:12px}',
'#proxima-c-window h2{margin:4px 0;font:720 clamp(18px,4vw,30px)/1.14 system-ui,sans-serif}',
'#proxima-c-window p,#proxima-c-window label{margin:8px 0;font:14px/1.42 system-ui,sans-serif}',
'#proxima-c-window small{color:#ffc586}',
'#proxima-c-window .pc-row{display:flex;gap:7px;flex-wrap:wrap;margin:6px 0}',
'#proxima-c-window button{min-height:44px;color:#eff5ff;background:#263c58;border:1px solid #7692b4;border-radius:8px;padding:5px 11px;touch-action:manipulation}',
'#proxima-c-window button[aria-pressed=true]{background:#4a3d4e;border-color:#ffd199}',
'#proxima-c-window button:focus-visible{outline:2px solid #fff;outline-offset:2px}',
'#proxima-c-window svg{display:block;width:100%;max-height:41vh;margin:8px 0 3px}',
'#proxima-c-window output{display:block;color:#f5d0b1;background:#1e2b45;border-radius:8px;padding:8px 10px;font:600 14px/1.35 system-ui,sans-serif}',
'#proxima-c-window a{color:#a4d9ff}',
'@media(max-width:470px){.pc-launch{left:10px;bottom:calc(146px + env(safe-area-inset-bottom));max-width:58vw}#proxima-c-window{padding:10px}#proxima-c-window button{padding:4px 8px}#proxima-c-window p{font-size:13px}}'
].join('\n');
const options={years:[['1','1 年'],['3','3 年'],['6','6 年'],['10','10 年']],cadence:[['season','季节间隙'],['monthly','每月理想采样']],model:[['compare','两条曲线'],['candidate','仅候选曲线'],['alternative','仅趋势对照']]};
function draw(dialog,state){
  const {years,xs,phases,residual,model}=buildWindow(state.years,state.cadence,state.model);
  const X=t=>82+(t/years+.5)*572,Y=v=>131-v*28;
  const fixed=v=>v.toFixed(2);
  const line=(type,color,dash='')=>'<path d="'+xs.map((t,i)=>(i?'L':'M')+fixed(X(t))+','+fixed(Y(velocity(t,type)))).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="3.8"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const primary=model!=='alternative',secondary=model!=='candidate', sampleModel=primary?'candidate':'alternative';
  const ticks=[-2,-1,0,1,2].map(v=>'<path d="M82 '+Y(v)+'H654" stroke="'+(v===0?'#8095b8':'#354667')+'"/><text x="69" y="'+(Y(v)+4)+'" text-anchor="end">'+v+'</text>').join('');
  const quarters=[-.5,-.25,0,.25,.5].map(t=>'<path d="M'+X(t*years)+' 46V214" stroke="#253658"/><text x="'+X(t*years)+'" y="238" text-anchor="middle">'+(t*years).toLocaleString('en-US',{maximumFractionDigits:2})+'</text>').join('');
  const dots=phases.map(t=>'<circle cx="'+fixed(X(t))+'" cy="'+fixed(Y(velocity(t,sampleModel)))+'" r="2.9" fill="#fdedf0" stroke="#131c2d" stroke-width="1"/>').join('');
  dialog.querySelector('svg').innerHTML='<rect width="680" height="266" rx="14" fill="#0d192e"/><g fill="#c0d2ea" font-size="14">'+
    '<text x="17" y="27">模型径向速度 · m/s</text>'+ticks+quarters+'<text x="367" y="259" text-anchor="middle">距示例窗口中心 · 年</text>'+
    (primary?'<text x="248" y="27" fill="#ffc477">实线 · 1900 天候选</text>':'')+(secondary?'<text x="462" y="27" fill="#8fe4ff">虚线 · 教学趋势</text>':'')+
    '</g>'+(primary?line('candidate','#ffb878'):'')+(secondary?line('alternative','#85ddff','8 7'):'')+dots;
  dialog.querySelector('output').textContent='窗口 '+years+' 年 · 约 '+(years*365.25/CANDIDATE.days).toFixed(2)+' 个候选周期 · '+phases.length+' 个合成采样点 · 两模型 RMS 差 '+residual.toFixed(2)+' m/s';
  dialog.querySelectorAll('[data-pc-value]').forEach(b=>b.setAttribute('aria-pressed',String(state[b.dataset.pcGroup]===b.dataset.pcValue)));
}
function makePanel(doc){
  const box=doc.createElement('dialog');box.id=PANEL;box.setAttribute('aria-labelledby','pc-title');
  const rows=Object.entries(options).map(([group,items])=>'<div class="pc-row" role="group" aria-label="'+({years:'观测时间窗',cadence:'采样方式',model:'模型显示'})[group]+'">'+items.map(([v,l])=>'<button type="button" data-pc-group="'+group+'" data-pc-value="'+v+'">'+l+'</button>').join('')+'</div>').join('');
  box.innerHTML='<header><div><small>比邻星 c · 候选信号 / 未确认行星</small><h2 id="pc-title">时间窗太短，会错过什么？</h2></div><button type="button" data-pc-close>关闭</button></header>'+
  '<p>NASA 档案列作候选。原研究的径向速度拟合：<b>1900⁺⁹⁶₋₈₂ 天</b>，半振幅 <b>1.2 ± 0.4 m/s</b>。2025 年的进一步研究讨论了相近周期长信号，不能把它当作确认。</p>'+
  '<svg viewBox="0 0 680 266" role="img" aria-label="相同中心斜率的候选周期曲线与教学趋势随时间窗分离"></svg>'+rows+
  '<output aria-live="polite"></output><p>白点为合成采样，不是望远镜数据。虚线是起始斜率相近的非周期教学对照，不是恒星活动拟合。RMS 仅比较两条假设曲线，未计噪声，不代表显著性、发现或排除。游戏中的冰面、半径和外观并非实测。</p>'+
  '<p><a href="'+archive+'" target="_blank" rel="noreferrer">NASA 候选参数</a> · <a href="'+paper+'" target="_blank" rel="noreferrer">Suárez Mascareño 等 2025</a></p>';
  const state={years:'1',cadence:'season',model:'compare'};
  box.querySelectorAll('[data-pc-value]').forEach(b=>b.addEventListener('click',()=>{state[b.dataset.pcGroup]=b.dataset.pcValue;draw(box,state)}));
  box.querySelector('[data-pc-close]').addEventListener('click',()=>box.close());
  box.addEventListener('keydown',e=>e.stopPropagation());draw(box,state);return box;
}
export function syncProximaCObservation(app,system,id,reset){
  if(!app)return;
  const old=panels.get(app);
  if(!isProximaC(system,id)){if(old){old.panel?.remove();old.launch.remove();panels.delete(app)}return;}
  if(old)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('pc-window-style')){const style=doc.createElement('style');style.id='pc-window-style';style.textContent=css;doc.head.append(style);}
  const launch=doc.createElement('button');launch.type='button';launch.className='pc-launch';launch.dataset.proximaCObservation=id;
  launch.textContent='比邻星 c · 候选观测窗';launch.setAttribute('aria-haspopup','dialog');
  const row={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation()});
  launch.addEventListener('click',()=>{if(row.panel?.open)return;reset?.();const panel=makePanel(doc);row.panel=panel;doc.body.append(panel);
    panel.addEventListener('close',()=>{panel.remove();row.panel=null;if(launch.isConnected)launch.focus()},{once:true});panel.showModal();});
  panels.set(app,row);app.append(launch);
}
