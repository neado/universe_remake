import { profileAt, normalDepth, ringMu, RING_MODEL as M, STOPS, ANGLES } from './model.js';
import { chartX, chartY, ringArt, samplePoint } from './render.js';

export const CARINA_D_SOURCE = 'https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=CO-SR-UVIS-HSP-2%2F4-OCC-V2.0';
export const CARINA_D_UVIS = 'https://science.nasa.gov/mission/cassini/spacecraft/cassini-orbiter/ultraviolet-imaging-spectrograph/';
export const CARINA_D_BOUNDARY = 'Carina d 是虚构行星。环纹、光学深度和背景星为模型示意；卡西尼 UVIS 实测的是土星环，不是这里。';
export const isCarinaDOrbit=(system,body)=>system==='carina'&&body==='carina-d';
const slots=new WeakMap();
const pct=t=>t>=.001?(100*t).toFixed(1)+'%':t<.0001?'< 0.01%':(100*t).toFixed(2)+'%';
const P=(r,t)=>chartX(r).toFixed(2)+' '+chartY(t).toFixed(2);

const profilePath=angle=>{
  const mu=ringMu(angle);
  return Array.from({length:286},(_,i)=>{
    const r=M.minRadius+(M.maxRadius-M.minRadius)*i/285;
    return P(r,Math.exp(-normalDepth(r)/mu));
  }).join(' L ');
};
const regularPath=profilePath(90);

function openSurvey(slot,reset){
  const {launch}=slot,doc=launch.ownerDocument,win=doc.defaultView;
  reset?.();
  const dialog=doc.createElement('dialog');
  dialog.className='card-survey';
  dialog.setAttribute('aria-label','Carina d · 星掩环测');
  dialog.innerHTML=`
    <header><div><small>CARINA d / 多环巨星</small><h2>星光穿过星环时，还剩多少？</h2></div>
    <button type="button" data-card-close autofocus>关闭</button></header>
    <p class="card-boundary" data-card-boundary>${CARINA_D_BOUNDARY}</p>
    <div class="card-views">
      <section aria-label="环面斜视模型">
        <div class="card-overline"><span>01 / 环面斜视示意</span><span data-card-angle-label></span></div>
        <div class="card-rings">
          <canvas width="620" height="302" role="img"></canvas>
          <span class="card-marker" aria-hidden="true"><i></i></span>
          <span class="card-sightline" aria-hidden="true">⊙ 星光采样位置</span>
        </div>
        <div class="card-meters" aria-label="相对星光强度示意">
          <span><i></i> 环外基准</span><span><i data-card-dim></i> 穿环后 <strong data-card-flux></strong></span>
        </div>
      </section>
      <section aria-label="掩星透过率曲线">
        <div class="card-overline"><span>02 / 星光透过率</span><span data-card-radius-label></span></div>
        <svg class="card-chart" viewBox="0 0 610 151" role="img" aria-label="透过率随径向采样位置变化">
          <rect x="${chartX(M.gapStart)}" y="20" width="${chartX(M.gapEnd)-chartX(M.gapStart)}" height="100" class="card-gap"/>
          <path class="card-grid" d="M36 21 H585 M36 70 H585 M36 119 H585" />
          <text x="3" y="25">100</text><text x="10" y="74">50</text><text x="19" y="122">0</text>
          <text x="3" y="13">%</text>
          <text x="36" y="142">1.16</text><text x="555" y="142">2.40</text>
          <text x="249" y="142">半径 / 行星半径</text>
          <path data-card-normal class="card-reference" d="M ${regularPath}" />
          <path data-card-active class="card-trace" />
          <line data-card-cursor y1="17" y2="121" class="card-cursor" />
          <circle r="5" data-card-dot class="card-dot" />
        </svg>
        <div class="card-chart-key"><span>实线：当前角度</span><span data-card-normal-key>虚线：正视 90°</span><span>淡蓝区：环缝</span></div>
        <button type="button" data-card-reference aria-pressed="true">叠加正视曲线</button>
      </section>
    </div>
    <div class="card-controls">
      <label>视线离环面 <input data-card-angle type="range" min="${M.minAngle}" max="${M.maxAngle}" value="${M.defaultAngle}" step="1"></label>
      <div role="group" aria-label="选择示意视线角度">${ANGLES.map(a=>`<button type="button" data-card-set-angle="${a}">${a}°</button>`).join('')}</div>
      <label>移动径向采样 <input data-card-radius type="range" min="${M.minRadius}" max="${M.maxRadius}" value="${M.defaultRadius}" step=".01"></label>
      <div role="group" aria-label="选择虚构环带">${STOPS.map(({value,label})=>`<button type="button" data-card-band="${value}">${label}</button>`).join('')}</div>
    </div>
    <output data-card-summary aria-live="polite"></output>
    <footer>
      <p>同一环带，斜着穿越的路径更长。近侧视角下，密环的透过率接近零，不代表两处的物质同样多。</p>
      <p><strong>真实参照 · 土星</strong>　卡西尼 UVIS 观测背景星穿过土星环时的亮度变化，再求光学深度。这里用均匀薄层近似：透过率 = exp(−法向光学深度 ÷ sin(视线角))，不拟合土星或 Carina d。</p>
      <div><a href="${CARINA_D_UVIS}" target="_blank" rel="noopener noreferrer">NASA / UVIS 掩星方法</a>
      <a href="${CARINA_D_SOURCE}" target="_blank" rel="noopener noreferrer">NASA PDS / 土星环观测归档</a></div>
    </footer>`;
  const $=s=>dialog.querySelector(s);
  const canvas=$('canvas'), ctx=canvas.getContext('2d');
  if(!ctx)return;
  const angle=$('[data-card-angle]'),radius=$('[data-card-radius]'),ref=$('[data-card-reference]');
  const marker=$('.card-marker'),star=$('[data-card-dim]');
  let prevAngle=null,frame=0;
  function draw(){
    frame=0;
    const state=profileAt(Number(radius.value),Number(angle.value));
    if(state.angle!==prevAngle){
      ringArt(ctx,state.angle);
      $('[data-card-active]').setAttribute('d','M '+profilePath(state.angle));
      prevAngle=state.angle;
    }
    const {x,y}=samplePoint(canvas,state.radius);
    marker.style.left=x+'%';marker.style.top=y+'%';
    star.style.opacity=String(state.transmission);
    const flux=pct(state.transmission);
    $('[data-card-flux]').textContent=flux;
    const visibleRef=ref.getAttribute('aria-pressed')==='true';
    $('[data-card-normal]').style.display=visibleRef?'':'none';
    $('[data-card-normal-key]').hidden=!visibleRef;
    const dot=$('[data-card-dot]'), cursor=$('[data-card-cursor]'), vx=String(chartX(state.radius));
    dot.setAttribute('cx',vx);dot.setAttribute('cy',String(chartY(state.transmission)));
    cursor.setAttribute('x1',vx);cursor.setAttribute('x2',vx);
    $('[data-card-angle-label]').textContent=state.angle+'° 离环面';
    $('[data-card-radius-label]').textContent=state.radius.toFixed(2)+' R';
    const selectedBand=STOPS.find(stop=>Math.abs(stop.value-state.radius)<.004)?.label;
    $('[data-card-summary]').textContent=(selectedBand?selectedBand+' · ':'')+'星光剩余 '+flux
      +'　/　法向光学深度 '+state.tau.toFixed(2)+'　/　斜穿路径 ×'+(1/state.mu).toFixed(2);
    angle.setAttribute('aria-valuetext',state.angle+' 度离环面');
    radius.setAttribute('aria-valuetext',state.radius.toFixed(2)+' 倍行星半径');
    canvas.setAttribute('aria-label','虚构星环视图，离环面 '+state.angle+' 度；投影颜色不是透过率');
    for(const b of dialog.querySelectorAll('[data-card-set-angle]'))b.setAttribute('aria-pressed',String(Number(b.dataset.cardSetAngle)===state.angle));
    for(const b of dialog.querySelectorAll('[data-card-band]'))b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.cardBand)-state.radius)<.004));
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(draw);}
  // Button choices are discrete and must not wait for a game view frame.
  // Only continuous slider input is coalesced.
  function commit(){if(frame)win.cancelAnimationFrame(frame);draw();}
  for(const a of dialog.querySelectorAll('[data-card-set-angle]'))
    a.addEventListener('click',()=>{angle.value=a.dataset.cardSetAngle;commit();});
  for(const r of dialog.querySelectorAll('[data-card-band]'))
    r.addEventListener('click',()=>{radius.value=r.dataset.cardBand;commit();});
  $('.card-chart').addEventListener('pointerdown',event=>{
    const svg=event.currentTarget, transformed=svg.getScreenCTM();
    if(!transformed)return;
    const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;
    const t=Math.max(0,Math.min(1,(p.matrixTransform(transformed.inverse()).x-36)/548));
    radius.value=(M.minRadius+t*(M.maxRadius-M.minRadius)).toFixed(2);
    commit();
  });
  angle.addEventListener('input',schedule);
  radius.addEventListener('input',schedule);
  ref.addEventListener('click',()=>{
    ref.setAttribute('aria-pressed',String(ref.getAttribute('aria-pressed')!=='true'));commit();
  });
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  $('[data-card-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    if(frame)win.cancelAnimationFrame(frame);
    dialog.remove();slot.panel=null;
    if(launch.isConnected)launch.focus({preventScroll:true});
  },{once:true});
  doc.body.append(dialog);slot.panel=dialog;dialog.showModal();draw();
}

export function syncCarinaDObservation(app,systemId,bodyId,reset){
  if(!app)return;
  const old=slots.get(app);
  if(!isCarinaDOrbit(systemId,bodyId)){
    if(old){old.panel?.close();old.launch.remove();slots.delete(app);}
    return;
  }
  if(old)return;
  const launch=app.ownerDocument.createElement('button');
  launch.className='card-occultation-launch';
  launch.type='button';launch.dataset.carinaDObservation='carina-d';launch.textContent='星掩环测';
  launch.setAttribute('aria-haspopup','dialog');
  const slot={launch,panel:null};
  launch.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation();});
  launch.addEventListener('click',()=>{if(!slot.panel)openSurvey(slot,reset);});
  slots.set(app,slot);app.append(launch);
}
