import { stations, observerId, sample, clamp } from './model.mjs';
import { terrain } from './terrain.mjs';
import { render } from './render.mjs';
import { style } from './styles.mjs';
export { observerId, routes } from './model.mjs';

const sequence = n => String(n+1).padStart(2,'0');
const labels = ['地貌合成', '1.6 µm', '4.8 µm', '划屏'];

export function mountObserver(host, {onExit}={}) {
  if (!host?.isConnected) throw TypeError('Mount on a connected host.');
  const doc=host.ownerDocument, win=doc.defaultView, previous=doc.activeElement;
  const frame=doc.createElement('div');
  frame.dataset.observer=observerId;
  const root=frame.attachShadow({mode:'open'});
  const $=selector=>root.querySelector(selector);
  root.innerHTML=`<style>${style}</style>
    <section lang="zh-CN" aria-label="穆斯塔法裂壳星双波段观测">
      <main>
        <canvas tabindex="0" aria-label="点选星面采样，方向键移动光圈，按住 Shift 快移"></canvas>
        <canvas class="leftBand" aria-hidden="true" hidden></canvas>
        <div class="split" hidden>
          <div class="hair"></div>
          <label><span>1.6 µm</span><input id="curtain" type="range" min="5" max="95" value="50" aria-label="调节双波段分界"><span>4.8 µm</span></label>
        </div>
        <div class="spot" hidden></div>
        <header>
          <div>
            <small><b></b> GARGANTUA &nbsp; / &nbsp; BH-LAVA</small>
            <h1>穆斯塔法裂壳星</h1>
            <span class="tag">虚构天体 &nbsp; · &nbsp; 双波段热测</span>
          </div>
          <div class="actions">
            <button id="help" aria-expanded="false" aria-controls="science">科学边界</button>
            <button id="exit" aria-label="退出观测">退出 ↗</button>
          </div>
        </header>
        <aside id="science" hidden>
          <strong>为什么两次读数不同？</strong>
          <p>把光圈从明亮的裂缝扩大到周围冷壳。热浆只占一小片时，短波辐亮度仍可由它主导。相同光圈在两个波段会给出不同亮温。</p>
          <p>观测类比 · 朱诺号在木卫一 Chors Patera 看到了明亮热边。中央冷壳、边缘熔岩是对影像的解释。</p>
          <p>推演 · 这里只把 360 K 冷壳和 1470 K 热浆视为黑体。先按投影面积混合辐亮度，再反演亮温。两波段皆为理想单色采样。</p>
          <p>虚构 · 此星、裂壳成因及远景均非实测。合成色与辉光不计入仪器。亮温不等于物质的平均温度。</p>
        </aside>
        <div class="view"><span id="where"></span><span id="zoom"></span></div>
        <div class="legend" hidden><span>360 K</span><i></i><span>1470 K</span></div>
        <article aria-live="polite">
          <small>亮温 &nbsp; / &nbsp; BRIGHTNESS T</small>
          <div class="band"><span>1.6 µm</span><strong id="short"></strong></div>
          <div class="band"><span>4.8 µm</span><strong id="long"></strong></div>
          <div class="area">热浆占比 <output id="area"></output></div>
          <button id="pin" aria-pressed="false">固定对照 +</button><span id="delta"></span>
        </article>
      </main>
      <footer>
        <div class="stations">
          <small>观测位 &nbsp; / &nbsp; TRANSECT</small>
          <nav>${stations.map((s,i)=>`<button data-site="${i}"><em>${sequence(i)}</em>${s.name}</button>`).join('')}</nav>
        </div>
        <div class="modes">
          <small>通道 &nbsp; / &nbsp; MODE</small>
          <nav>${labels.map((s,i)=>`<button data-mode="${i}">${s}</button>`).join('')}</nav>
        </div>
        <div class="probe">
          <label for="radius">光圈半径 <output id="size"></output></label>
          <input id="radius" type="range" min="5" max="80" value="23" step="1">
          <span>点按或拖动星面取样 · 方向键微调</span>
        </div>
      </footer>
    </section>`;
  host.append(frame);
  const canvas=$('canvas'), spot=$('.spot'), radius=$('#radius');
  let site=0,mode=0,plate,px,py,pin=null,reading,closed=false,raf=0;
  const signal=new win.AbortController();
  const listen=(el,type,cb)=>el.addEventListener(type,cb,{signal:signal.signal});

  function update() {
    if (!plate) return;
    const ratio=plate.width / canvas.clientWidth;
    const r=+radius.value;
    reading=sample(plate,px,py,r*ratio);
    if (!reading) return;
    spot.hidden=false;
    Object.assign(spot.style,{left:(px+.5)/plate.width*100+'%',top:(py+.5)/plate.height*100+'%',
      width:r*2+'px',height:r*2+'px'});
    $('#size').textContent=r+' px';
    $('#area').textContent=(reading.fraction*100).toFixed(2)+' %';
    for (const [i,name] of ['short','long'].entries())
      $('#'+name).textContent=reading.bands[i].T.toFixed(1)+' K';
    $('#pin').textContent=pin ? '取消对照' : '固定对照 +';
    $('#pin').setAttribute('aria-pressed',!!pin);
    $('#delta').textContent=pin ? 'Δ 1.6 / 4.8 µm：'+reading.bands.map(({T},i)=>{
      const d=T-pin.bands[i].T;
      return (d>0?'+':'')+d.toFixed(0);
    }).join(' / ')+' K' : '';
  }
  function resize() {
    if (closed || !canvas.clientHeight || !canvas.clientWidth) return;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const ratio=Math.min(1,1600/w,1000/h);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if (width===plate?.width && height===plate?.height) return;
    const old=plate;
    plate=terrain(width,height,stations[site]);
    px=old ? Math.round((px-old.cx)*plate.scale/old.scale+plate.cx) : plate.px;
    py=old ? Math.round((py-old.cy)*plate.scale/old.scale+plate.cy) : plate.py;
    if (!inside(px,py)) {px=plate.px;py=plate.py;}
    draw();
  }
  function draw() {
    if (plate) {
      render(canvas,plate,mode===3 ? 2 : mode);
      if (mode===3) render($('.leftBand'),plate,1);
    }
    $('.leftBand').hidden=$('.split').hidden=mode!==3;
    for(const el of root.querySelectorAll('[data-site]')) el.setAttribute('aria-pressed', +el.dataset.site===site);
    for(const el of root.querySelectorAll('[data-mode]')) el.setAttribute('aria-pressed', +el.dataset.mode===mode);
    const station=stations[site];
    $('#where').textContent=sequence(site)+' / '+station.en;
    $('#zoom').textContent=station.zoom.toFixed(2)+'×';
    $('.legend').hidden=!mode;
    $('.legend').dataset.band=mode;
    update();
  }
  function inside(i,j) {
    return plate && i>=0 && j>=0 && i<plate.width && j<plate.height && plate.field[i+j*plate.width]>=0;
  }
  function move(i,j) {
    if (!inside(i,j)) return;
    px=i;py=j;
    update();
  }
  function point(e) {
    if (!plate) return;
    const box=canvas.getBoundingClientRect();
    move(Math.floor(clamp((e.clientX-box.left)/box.width)*plate.width),
      Math.floor(clamp((e.clientY-box.top)/box.height)*plate.height));
  }
  function help(open) {
    $('#science').hidden=!open;
    $('#help').setAttribute('aria-expanded',open);
  }
  function destroy() {
    if (closed) return;
    closed=true; signal.abort(); ro.disconnect();win.cancelAnimationFrame(raf);
    const restore=doc.activeElement===frame;
    frame.remove();
    canvas.width=canvas.height=$('.leftBand').width=$('.leftBand').height=0;plate=reading=pin=null;
    if (restore && previous?.isConnected) previous.focus({preventScroll:true});
  }
  function exit() {
    if (closed) return;
    destroy(); onExit?.(observerId);
  }
  listen($('#help'),'click',()=>help($('#science').hidden));
  listen($('#exit'),'click',exit);
  listen($('#pin'),'click',()=>{pin=pin?null:reading;update();});
  listen($('#curtain'),'input',e=>$('main').style.setProperty('--split',e.target.value+'%'));
  listen(radius,'input',update);
  for (const el of root.querySelectorAll('[data-site]')) listen(el,'click',()=>{
    site=+el.dataset.site;plate=null;resize();
  });
  for (const el of root.querySelectorAll('[data-mode]')) listen(el,'click',()=>{
    mode=+el.dataset.mode;draw();
  });
  listen(canvas,'pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);point(e);
  });
  listen(canvas,'pointermove',e=>{ if (canvas.hasPointerCapture(e.pointerId)) point(e); });
  listen(root,'keydown',e=>{
    e.stopPropagation();
    if (e.key==='Escape') { e.preventDefault(); if ($('#science').hidden) exit(); else help(false); }
    if (e.target!==canvas) return;
    const d=e.shiftKey?24:2;
    const vector={ArrowUp:[0,-d],ArrowDown:[0,d],ArrowLeft:[-d,0],ArrowRight:[d,0]}[e.key];
    if (vector) {e.preventDefault();move(px+vector[0],py+vector[1]);}
  });
  listen(root,'keyup',e=>e.stopPropagation());
  const ro=new win.ResizeObserver(()=>{win.cancelAnimationFrame(raf);raf=win.requestAnimationFrame(resize);});
  ro.observe(canvas);resize();canvas.focus({preventScroll:true});
  return Object.freeze({destroy, snapshot:()=>reading && {site,mode,px,py,radius:+radius.value,
    fraction:reading.fraction,temperatures:reading.bands.map(b=>b.T)}});
}
