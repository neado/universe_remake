import { buildCarinaCMap, cutCarinaC, rasterCarinaC, MODES, CUTS } from './model.js';

export const CARINA_C_SOURCES = Object.freeze({
  hrsc: 'https://www.esa.int/articles/about-us/directorates/science/mars-express/mars-express-peers-into-mars-grand-canyon',
  mola: 'https://science.nasa.gov/photojournal/maps-of-mars-global-topography/',
  hirise: 'https://science.nasa.gov/photojournal/exposed-layers-in-central-valles-marineris/',
});
export const CARINA_C_BOUNDARY = 'Carina c 是虚构行星。地图和剖面是程序示意，并非实测，也不是游戏星球的精确地形。';
export const isCarinaCOrbit = (systemId, bodyId) => systemId === 'carina' && bodyId === 'carina-c';
const mounts = new WeakMap();
const px = t => (20+580*t).toFixed(1);
const py = h => (107-102*h).toFixed(1);
const keyButton = ([mode,title])=>`<button type="button" data-carc-mode="${mode}">${title}</button>`;
const cutButton = ({value,title})=>`<button type="button" data-carc-cut="${value}">${title}</button>`;
let field = null;
const cachedRasters=new Map();

function openSurvey(slot, reset) {
  const { launch } = slot, doc=launch.ownerDocument;
  reset?.();
  const panel=doc.createElement('dialog');
  panel.className='carc-survey';
  panel.setAttribute('aria-label','Carina c 峡谷判读台');
  panel.innerHTML=`
    <header>
      <div><small>CARINA c / 近轨地形对照</small><h2>暗纹是阴影，还是暗沙？</h2></div>
      <button type="button" data-carc-close autofocus>关闭</button>
    </header>
    <p class="carc-boundary" data-carc-boundary>${CARINA_C_BOUNDARY}</p>
    <nav aria-label="观测图层">${MODES.map(keyButton).join('')}</nav>
    <div class="carc-grid">
      <section aria-label="俯视地形">
        <div class="carc-label"><span>同一区域 · 俯视</span><span data-carc-camera>左侧 27° 来光</span></div>
        <div class="carc-map">
          <canvas width="620" height="252" role="img"></canvas>
          <div class="carc-transect" aria-hidden="true"><b>剖线</b></div>
        </div>
        <div class="carc-legend" data-carc-legend>色调 × 光照</div>
      </section>
      <section class="carc-profile" aria-label="相对高程剖面">
        <div class="carc-label"><span>沿剖线 · 相对高程</span><span>无物理单位</span></div>
        <svg viewBox="0 0 620 128" role="img" preserveAspectRatio="none">
          <path d="M 20 27 H 600 M 20 59 H 600 M 20 91 H 600" class="carc-gridline"/>
          <path d="" class="carc-area" data-carc-area />
          <path d="" class="carc-line" data-carc-line />
          <circle r="6" class="carc-canyon" data-carc-canyon />
          <circle r="6" class="carc-sand" data-carc-sand />
        </svg>
        <div class="carc-point-key"><span>蓝点：峡底</span><span data-carc-sand-key>金点：暗沙</span></div>
        <div class="carc-points" data-carc-heights></div>
      </section>
    </div>
    <div class="carc-controls">
      <label>沿峡谷移动剖线 <input type="range" min="5" max="95" step="1" value="${CUTS[1].value}" data-carc-station></label>
      <div role="group" aria-label="选择固定剖线">${CUTS.map(cutButton).join('')}</div>
    </div>
    <output data-carc-note aria-live="polite"></output>
    <footer>
      <p><strong>真实参照 · 火星</strong>　火星快车在 Tithonium Chasma 拍到暗沙，也用立体地形图显示深槽。两者不能只靠影像明暗区分。</p>
      <div><a href="${CARINA_C_SOURCES.hrsc}" target="_blank" rel="noopener noreferrer">ESA / 暗沙与峡谷</a>
      <a href="${CARINA_C_SOURCES.mola}" target="_blank" rel="noopener noreferrer">NASA / MOLA 高程</a>
      <a href="${CARINA_C_SOURCES.hirise}" target="_blank" rel="noopener noreferrer">NASA / HiRISE 峡壁</a></div>
    </footer>`;
  const $=sel=>panel.querySelector(sel);
  const canvas=$('canvas'), ctx=canvas.getContext('2d'), station=$('input');
  if (!ctx) return;
  const win=doc.defaultView;
  let layer='image',lastLayer=null,frame=0;
  function draw(){
    frame=0;
    const [,,hint]=MODES.find(([mode])=>mode===layer);
    const cut=cutCarinaC(Number(station.value));
    const profile=$('svg');
    if(lastLayer!==layer){
      if(!field)field=buildCarinaCMap(canvas.width,canvas.height);
      if(!cachedRasters.has(layer)){
        const image=ctx.createImageData(canvas.width,canvas.height);
        image.data.set(rasterCarinaC(field,layer));cachedRasters.set(layer,image);
      }
      ctx.putImageData(cachedRasters.get(layer),0,0);
      lastLayer=layer;
    }
    const points=cut.vertices.map((h,i)=>px(i/(cut.vertices.length-1))+' '+py(h)).join(' L ');
    $('[data-carc-line]').setAttribute('d','M '+points);
    $('[data-carc-area]').setAttribute('d','M '+points+' L 600 108 L 20 108 Z');
    const cyan=$('[data-carc-canyon]'),sand=$('[data-carc-sand]');
    cyan.setAttribute('cx',px(cut.centre));cyan.setAttribute('cy',py(cut.canyon.z));
    sand.setAttribute('cx',px(cut.sandX));sand.setAttribute('cy',py(cut.sand.z));
    sand.style.display=cut.sand.sand>.37?'':'none';
    $('[data-carc-sand-key]').textContent=cut.sand.sand>.37?'金点：暗沙':'此剖线未穿过主要暗沙';
    $('.carc-transect').style.top=(cut.y*100)+'%';
    const canyon=cut.canyon.z.toFixed(2), dark=cut.sand.z.toFixed(2);
    $('[data-carc-heights]').textContent='峡底 '+canyon+(cut.sand.sand>.37?'  /  暗沙 '+dark:'');
    profile.setAttribute('aria-label','模型剖面；峡底相对高程 '+canyon+(cut.sand.sand>.37?'，暗沙 '+dark:''));
    const lightText=layer==='right'?'右侧 27° 来光':layer==='left'||layer==='image'?'左侧 27° 来光':'不使用光照';
    $('[data-carc-camera]').textContent=lightText;
    const legend=layer==='height'?'低　↔　高（伪彩）':layer==='albedo'?'暗　↔　亮（模型色调）'
      :layer==='image'?'色调 × 光照':'仅地形照明，色调已移除';
    const legendNode=$('[data-carc-legend]');
    legendNode.textContent=legend;legendNode.dataset.legend=layer;
    $('[data-carc-note]').textContent=hint;
    canvas.setAttribute('aria-label',MODES.find(([id])=>id===layer)[1]+'，'+lightText+'；虚构峡谷的模型图层');
    station.setAttribute('aria-valuetext','沿峡谷 '+station.value+'%');
    for(const b of panel.querySelectorAll('[data-carc-mode]'))b.setAttribute('aria-pressed',String(b.dataset.carcMode===layer));
    for(const b of panel.querySelectorAll('[data-carc-cut]'))b.setAttribute('aria-pressed',String(Number(b.dataset.carcCut)===Number(station.value)));
  }
  function schedule(){
    if(!frame)frame=win.requestAnimationFrame(draw);
  }
  panel.addEventListener('click',event=>{
    const select=event.target.closest('[data-carc-mode]'), preset=event.target.closest('[data-carc-cut]');
    if(select){layer=select.dataset.carcMode;schedule();}
    if(preset){station.value=preset.dataset.carcCut;schedule();}
  });
  canvas.addEventListener('pointerdown',event=>{
    const box=canvas.getBoundingClientRect();
    station.value=String(Math.round((event.clientY-box.top)*100/box.height));
    schedule();
  });
  station.addEventListener('input',schedule);
  panel.addEventListener('keydown',event=>event.stopPropagation());
  $('[data-carc-close]').addEventListener('click',()=>panel.close());
  panel.addEventListener('close',()=>{
    if(frame)win.cancelAnimationFrame(frame);
    panel.remove();
    slot.panel=null;
    if(launch.isConnected)launch.focus({preventScroll:true});
  },{once:true});
  doc.body.append(panel);
  slot.panel=panel;
  panel.showModal();
  draw();
}

export function syncCarinaCObservation(app, systemId, bodyId, reset) {
  if(!app)return;
  const old=mounts.get(app), selected=isCarinaCOrbit(systemId,bodyId);
  if(!selected){
    if(old){old.panel?.close();old.launch.remove();mounts.delete(app);}
    return;
  }
  if(old)return;
  const launch=app.ownerDocument.createElement('button');
  launch.type='button';
  launch.className='carc-launch';
  launch.dataset.carinaCObservation='carina-c';
  launch.textContent='峡谷判读台';
  launch.setAttribute('aria-haspopup','dialog');
  const slot={launch,panel:null};
  launch.addEventListener('keydown',event=>{if(event.code==='Enter'||event.code==='Space')event.stopPropagation();});
  launch.addEventListener('click',()=>{if(!slot.panel)openSurvey(slot,reset);});
  mounts.set(app,slot);
  app.append(launch);
}
