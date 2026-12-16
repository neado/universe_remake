import { ANGLES, HEIGHTS, SHADOW, ringRidgeExperiment } from './model.js';
import { drawRingStrip, sectionProjection } from './render.js';

export const CRAB_TITAN_SOURCE='https://science.nasa.gov/resource/new-heights-for-edge-waves/';
export const CRAB_TITAN_THICKNESS='https://science.nasa.gov/resource/the-tallest-peaks/';
export const CRAB_TITAN_BOUNDARY='遗迹尘环巨星是虚构行星，不是土星的泰坦，也不是蟹状星云 M1。尘环和光照是程序示意，不是脉冲星或土星实测。';
export const isCrabTitanOrbit=(system,id)=>system==='crab-nebula'&&id==='crab-titan';
const slots=new WeakMap();
const angleText=v=>v.toFixed(2)+'°';
const heightText=v=>v===0?'压平':v.toFixed(2)+' km';

function openSurvey(slot,reset){
  const {launch}=slot,doc=launch.ownerDocument,win=doc.defaultView;
  reset?.();
  const panel=doc.createElement('dialog');
  panel.className='crabt-survey';
  panel.setAttribute('aria-label','遗迹尘环巨星 · 掠光测高');
  panel.innerHTML=`
    <header><div><small>CRAB TITAN / 遗迹尘环巨星</small><h2>一抹影子，量出环脊有多高</h2></div>
      <button type="button" data-crabt-close autofocus>关闭</button></header>
    <p data-crabt-boundary class="crabt-boundary">${CRAB_TITAN_BOUNDARY}</p>
    <div class="crabt-views">
      <section aria-label="环面俯视">
        <div class="crabt-label"><span>01 / 尘环局部俯视</span><span data-crabt-light></span></div>
        <div class="crabt-map">
          <canvas width="702" height="275" role="img"></canvas>
          <span class="crabt-cut" aria-hidden="true"><b>剖面线</b></span>
          <span class="crabt-scale">局部窗口 300 km</span>
        </div>
        <div class="crabt-key">环带纹理固定不动；变长或换边的是环脊投影。</div>
      </section>
      <section aria-label="同一剖面的点光源几何">
        <div class="crabt-label"><span>02 / 同一剖面</span><span>高度夸张显示</span></div>
        <svg viewBox="0 0 580 176" role="img" class="crabt-section">
          <clipPath id="crabt-plot-clip"><rect x="12" y="5" width="556" height="124"/></clipPath>
          <path d="M36 129H544 M290 14V129" class="crabt-rule"/>
          <path d="M36 129H544V150H36Z" class="crabt-deck"/>
          <line class="crabt-railline" x1="36" y1="129" x2="544" y2="129"/>
          <g clip-path="url(#crabt-plot-clip)">
            <line data-crabt-solid class="crabt-ridge" x1="290" x2="290" y1="129"/>
            <path data-crabt-ray class="crabt-ray"/>
          </g>
          <line data-crabt-arrow class="crabt-arrow" x1="290" y1="143" y2="143"/>
          <circle data-crabt-tip r="5" class="crabt-tip"/>
          <text x="36" y="165">−150 km</text><text x="277" y="165">0</text><text x="477" y="165">+150 km</text>
        </svg>
        <div class="crabt-key"><span>金线：入射光</span><span>青线：影长</span><span data-crabt-edge></span></div>
        <div class="crabt-equation">影长 L = 高度 H ÷ tan(入射高度角)</div>
      </section>
    </div>
    <div class="crabt-controls">
      <label>光线离环面 <input data-crabt-angle type="range" min="${SHADOW.angleMin}" max="${SHADOW.angleMax}" step=".05" value="${SHADOW.initialAngle}"></label>
      <div role="group" aria-label="选择入射高度角">${ANGLES.map(v=>`<button type="button" data-crabt-set-angle="${v}">${angleText(v)}</button>`).join('')}</div>
      <label>环脊模型高度 <input data-crabt-height type="range" min="0" max="${SHADOW.heightMax}" step=".05" value="${SHADOW.initialHeight}"></label>
      <div role="group" aria-label="选择模型高度">${HEIGHTS.map(v=>`<button type="button" data-crabt-set-height="${v}">${heightText(v)}</button>`).join('')}</div>
    </div>
    <div class="crabt-results"><output data-crabt-sample aria-live="polite"></output>
      <button type="button" data-crabt-flip aria-pressed="false">调换来光方向</button>
    </div>
    <footer><p><strong>真实参照 · 土星</strong>　卡西尼在土星春分前拍到基勒环缝边的高耸环物质投下长影。已知太阳高度角，可从影长估算局部隆起高度；这不是整片星环的厚度。</p>
      <p>这里只用理想点光、局部平面和示意尺度，不模拟尘粒散射或真实尘环厚度。</p>
      <div><a href="${CRAB_TITAN_SOURCE}" target="_blank" rel="noopener noreferrer">NASA / 卡西尼 PIA11677</a><a href="${CRAB_TITAN_THICKNESS}" target="_blank" rel="noopener noreferrer">NASA / 局部隆起与环厚</a></div></footer>`;
  const $=sel=>panel.querySelector(sel), canvas=$('canvas'), ctx=canvas.getContext('2d');
  if(!ctx)return;
  const slider=$('[data-crabt-angle]'),height=$('[data-crabt-height]'),switchLight=$('[data-crabt-flip]');
  let direction=1,frame=0;
  function draw(){
    frame=0;
    const s=ringRidgeExperiment({angle:Number(slider.value),height:Number(height.value),direction});
    const p=sectionProjection(s), isRaised=s.height>0;
    drawRingStrip(ctx,s);
    const crest=$('[data-crabt-solid]'),ray=$('[data-crabt-ray]'),tip=$('[data-crabt-tip]'),arrow=$('[data-crabt-arrow]');
    crest.setAttribute('y2',String(p.top));crest.style.display=isRaised?'':'none';
    ray.setAttribute('d',`M ${p.source} ${p.sourceY} L ${p.zeroX} ${p.top} L ${p.tip} ${p.tipY}`);
    ray.style.display=isRaised?'':'none';
    tip.setAttribute('cx',String(p.tip));tip.setAttribute('cy',String(p.tipY));
    tip.style.display=isRaised&&!p.clipped?'':'none';
    arrow.setAttribute('x2',String(p.tip));arrow.style.display=isRaised?'':'none';
    const directionText=direction===1?'左侧来光':'右侧来光', length=s.shadow.toFixed(1)+' km';
    $('[data-crabt-light]').textContent=directionText+' · '+angleText(s.angle);
    $('[data-crabt-sample]').textContent='环脊 '+s.height.toFixed(2)+' km　/　影长 '+length
      +(isRaised?'　/　影子向'+(direction===1?'右':'左'):'　/　平坦对照');
    $('[data-crabt-edge]').textContent=p.clipped?'影子超出画面':'';
    switchLight.setAttribute('aria-pressed',String(direction===-1));
    slider.setAttribute('aria-valuetext',angleText(s.angle));
    height.setAttribute('aria-valuetext',heightText(s.height));
    canvas.setAttribute('aria-label','模型环面，'+directionText+'，剖面上的影长 '+length);
    $('svg').setAttribute('aria-label','模型截面，高度 '+heightText(s.height)+'，影长 '+length);
    for(const b of panel.querySelectorAll('[data-crabt-set-angle]')) b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.crabtSetAngle)-s.angle)<.0001));
    for(const b of panel.querySelectorAll('[data-crabt-set-height]')) b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.crabtSetHeight)-s.height)<.0001));
  }
  function schedule(){if(!frame)frame=win.requestAnimationFrame(draw);}
  function commit(){if(frame)win.cancelAnimationFrame(frame);draw();}
  slider.addEventListener('input',schedule);height.addEventListener('input',schedule);
  switchLight.addEventListener('click',()=>{direction*=-1;commit();});
  for(const b of panel.querySelectorAll('[data-crabt-set-angle]')) b.addEventListener('click',()=>{slider.value=b.dataset.crabtSetAngle;commit();});
  for(const b of panel.querySelectorAll('[data-crabt-set-height]')) b.addEventListener('click',()=>{height.value=b.dataset.crabtSetHeight;commit();});
  panel.addEventListener('keydown',event=>event.stopPropagation());
  $('[data-crabt-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('close',()=>{
    if(frame)win.cancelAnimationFrame(frame);
    panel.remove();slot.panel=null;
    if(launch.isConnected)launch.focus({preventScroll:true});
  },{once:true});
  doc.body.append(panel);slot.panel=panel;panel.showModal();draw();
}

export function syncCrabTitanObservation(app,systemId,bodyId,reset){
  if(!app)return;
  const old=slots.get(app);
  if(!isCrabTitanOrbit(systemId,bodyId)){
    if(old){old.panel?.close();old.launch.remove();slots.delete(app);}
    return;
  }
  if(old)return;
  const button=app.ownerDocument.createElement('button');
  button.type='button';button.className='crabt-launch';button.dataset.crabTitanObservation='crab-titan';
  button.textContent='掠光测环脊';button.setAttribute('aria-haspopup','dialog');
  const slot={launch:button,panel:null};
  button.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation();});
  button.addEventListener('click',()=>{if(!slot.panel)openSurvey(slot,reset);});
  slots.set(app,slot);app.append(button);
}
