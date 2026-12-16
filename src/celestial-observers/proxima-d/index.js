export const PROXIMA_D = Object.freeze({
  periodDays: 5.12, periodErrorDays: 0.04, amplitude: 0.39, amplitudeError: 0.07,
  minimumEarthMass: 0.26, illustrativeLineNm: 700, speedOfLight: 299792458
});
const lid='proxima-d-rv-panel';
const F=PROXIMA_D;
const mounted=new WeakMap();
export const isProximaD=(system,id)=>system==='alpha-centauri'&&id==='proxima-d';
export function proximaDModel(phase, signal=true) {
  const p=Number.isFinite(phase)?Math.max(0,Math.min(1,phase)):0;
  const f=signal ? Math.sin(2*Math.PI*p) : 0;
  const velocity=Math.abs(f)<1e-12?0:F.amplitude*f;
  return {phase:p,days:p*F.periodDays,velocity,shiftFemtoM:F.illustrativeLineNm*velocity/F.speedOfLight*1e6};
}
const css=[
  '.proxima-d-launch{position:absolute;left:16px;bottom:max(92px,env(safe-area-inset-bottom));z-index:7;min-height:44px;padding:7px 12px;border:1px solid #d8a777;border-radius:8px;background:#181a2aee;color:#ffebd4;pointer-events:auto}',
  '#app:is(.hud-hidden,.clean-view,.warp-active) .proxima-d-launch{display:none}',
  '#proxima-d-rv-panel{color:#f3f1fa;background:#161a2b;border:1px solid #a27d7c;border-radius:16px;padding:16px;width:min(720px,calc(100vw - 24px));max-height:calc(100dvh - 28px);overflow:auto;box-sizing:border-box}',
  '#proxima-d-rv-panel::backdrop{background:#080914b8}',
  '#proxima-d-rv-panel header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}',
  '#proxima-d-rv-panel h2{margin:3px 0;font:700 clamp(19px,4vw,28px)/1.18 system-ui,sans-serif}',
  '#proxima-d-rv-panel p{margin:8px 0;font:14px/1.45 system-ui,sans-serif}',
  '#proxima-d-rv-panel small{color:#f9b97e}',
  '#proxima-d-rv-panel button{min-height:44px;color:#fff5ea;background:#292e46;border:1px solid #626681;border-radius:8px;padding:5px 12px;touch-action:manipulation}',
  '#proxima-d-rv-panel button[aria-pressed=true]{background:#713f43;border-color:#ffc48e}',
  '#proxima-d-rv-panel button:focus-visible,#proxima-d-rv-panel input:focus-visible{outline:2px solid #ffc48e;outline-offset:2px}',
  '#proxima-d-rv-panel svg{display:block;width:100%;max-height:44vh;margin:9px 0 2px}',
  '#proxima-d-rv-panel .pdrv-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
  '#proxima-d-rv-panel input{width:100%;min-height:32px;accent-color:#ffb27c}',
  '#proxima-d-rv-panel a{color:#abe7ff;overflow-wrap:anywhere}',
  '@media(max-width:470px){.proxima-d-launch{left:10px;bottom:calc(145px + env(safe-area-inset-bottom));max-width:55vw}#proxima-d-rv-panel{padding:11px}#proxima-d-rv-panel button{padding:4px 8px}}'
].join('\n');
const archive='https://exoplanetarchive.ipac.caltech.edu/overview/Proxima%20Centauri%20d';
const paper='https://www.aanda.org/articles/aa/full_html/2022/02/aa42337-21/aa42337-21.html';
const confirm='https://www.aanda.org/articles/aa/pdf/2025/08/aa53728-25.pdf';
const signed=(x,n)=> (x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(n);
function chart(panel, phase, signal) {
  const x=t=>48+t*475, y=v=>116-v*132;
  const line=(mul)=>Array.from({length:97},(_,i)=>{const p=i/96;return (i?'L':'M')+x(p).toFixed(1)+','+y(proximaDModel(p,signal).velocity*mul).toFixed(1)}).join(' ');
  const upper=[],lower=[];
  for(let i=0;i<=96;i++){
    const t=i/96,v=proximaDModel(t,signal).velocity,d=signal?Math.abs(Math.sin(t*Math.PI*2))*F.amplitudeError:0;
    upper.push(x(t).toFixed(1)+','+y(v+d).toFixed(1));lower.unshift(x(t).toFixed(1)+','+y(v-d).toFixed(1));
  }
  const sample=proximaDModel(phase,signal), ticks=[-.5,-.25,0,.25,.5];
  const grid=ticks.map(v=>'<path d="M48 '+y(v)+'H523" stroke="'+(v===0?'#8d91aa':'#3a4059')+'" stroke-dasharray="'+(v===0?'0':'3 5')+'"/><text x="40" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>').join('');
  panel.querySelector('svg').innerHTML='<rect x="1" y="1" width="549" height="238" rx="12" fill="#101423"/>'+
    '<g fill="#cbd2e8" font-size="13">'+grid+
    '<text x="48" y="29">恒星径向速度（m/s）</text><text x="48" y="218">0 天</text><text x="523" y="218" text-anchor="end">5.12 天</text></g>'+
    '<polygon points="'+upper.concat(lower).join(' ')+'" fill="#fb9a7a" opacity=".18"/>'+
    '<path d="'+line(1)+'" fill="none" stroke="#ffb47f" stroke-width="3"/>'+
    '<path d="M'+x(phase)+' 44V199" stroke="#9ce4ef" stroke-width="1.6" stroke-dasharray="5 4"/>'+
    '<circle cx="'+x(phase)+'" cy="'+y(sample.velocity)+'" r="6" fill="#a6ebef" stroke="#101423" stroke-width="2"/>';
  panel.querySelector('output').textContent='第 '+sample.days.toFixed(2)+' 天｜'+signed(sample.velocity,3)+' m/s｜示例刻线位移 '+signed(sample.shiftFemtoM,2)+' fm';
  panel.querySelector('[data-pdrv-direction]').textContent=sample.velocity===0?'此刻视线分量为零':sample.velocity>0?'正值：远离视线，示例刻线红移':'负值：接近视线，示例刻线蓝移';
}
function build(doc) {
  const panel=doc.createElement('dialog');panel.id=lid;panel.setAttribute('aria-labelledby','pdrv-title');
  panel.innerHTML='<header><div><small>比邻星 d · 已确认行星 / 径向速度</small><h2 id="pdrv-title">让恒星自己“摇摆”</h2></div><button type="button" data-pdrv-close aria-label="关闭">关闭</button></header>'+
    '<p>约 <b>5.12 ± 0.04 天</b> 一圈，Faria 等拟合的恒星半振幅为 <b>0.39 ± 0.07 m/s</b>。测得的是恒星速度；行星最小质量 m·sin i 约 0.26 个地球质量。</p>'+
    '<div class="pdrv-row"><button type="button" data-pdrv-signal="1" aria-pressed="true">示意有信号</button><button type="button" data-pdrv-signal="0" aria-pressed="false">示意无信号</button></div>'+
    '<svg viewBox="0 0 552 240" role="img" aria-label="依据已发表周期和振幅构建的教学径向速度曲线，不是原始观测"></svg>'+
    '<label for="pdrv-phase">拖动相位</label><input id="pdrv-phase" type="range" min="0" max="100" step="1" value="0">'+
    '<div class="pdrv-row"><button type="button" data-pdrv-phase="0">过零</button><button type="button" data-pdrv-phase=".25">远离最快</button><button type="button" data-pdrv-phase=".5">半圈</button><button type="button" data-pdrv-phase=".75">接近最快</button></div>'+
    '<p><output aria-live="polite"></output><br><span data-pdrv-direction></span></p>'+
    '<p>只用已发表参数构建圆轨道正弦示意；相位零点任意，阴影仅代表拟合半振幅的不确定度。没有使用原始光谱、噪声或恒星活动数据。700 nm 是示例刻线；游戏所示的半径、温度、大气、地貌及可登陆性均不是实测。</p>'+
    '<p><a href="'+archive+'" target="_blank" rel="noreferrer">NASA 系外行星档案</a> · <a href="'+paper+'" target="_blank" rel="noreferrer">Faria 等 2022</a> · <a href="'+confirm+'" target="_blank" rel="noreferrer">Suárez Mascareño 等 2025</a></p>';
  let phase=0,signal=true;
  const inp=panel.querySelector('input');const draw=()=>chart(panel,phase,signal);
  inp.addEventListener('input',()=>{phase=Number(inp.value)/100;draw()});
  panel.querySelectorAll('[data-pdrv-phase]').forEach(b=>b.addEventListener('click',()=>{phase=Number(b.dataset.pdrvPhase);inp.value=phase*100;draw()}));
  panel.querySelectorAll('[data-pdrv-signal]').forEach(b=>b.addEventListener('click',()=>{signal=b.dataset.pdrvSignal==='1';panel.querySelectorAll('[data-pdrv-signal]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw()}));
  panel.querySelector('[data-pdrv-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('keydown', e=>e.stopPropagation());
  draw();return panel;
}
export function syncProximaDObservation(app,system,id,reset) {
  if(!app)return;
  let prev=mounted.get(app);
  if(!isProximaD(system,id)){
    if(prev){prev.panel?.remove();prev.launch.remove();mounted.delete(app)}
    return;
  }
  if(prev)return;
  const doc=app.ownerDocument;
  if(!doc.getElementById('proxima-d-rv-style')){
    const st=doc.createElement('style');st.id='proxima-d-rv-style';st.textContent=css;doc.head.append(st)
  }
  const launch=doc.createElement('button');launch.type='button';launch.className='proxima-d-launch';
  launch.dataset.proximaDObservation=id;launch.textContent='比邻星 d · 径向速度';launch.setAttribute('aria-haspopup','dialog');
  prev={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation()});
  launch.addEventListener('click',()=>{
    if(prev.panel?.open)return;
    reset?.();const panel=build(doc);prev.panel=panel;doc.body.append(panel);
    panel.addEventListener('close',()=>{panel.remove();prev.panel=null;if(launch.isConnected)launch.focus()},{once:true});
    panel.showModal();
  });
  app.append(launch);mounted.set(app,prev);
}
