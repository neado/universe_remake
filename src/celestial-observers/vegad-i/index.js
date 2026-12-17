import { stations, illuminated, makeTerrain } from './terrain.js';
import { makeRenderer } from './renderer.js';
import styles from './style.js';

export const target = Object.freeze({ id:'vegad-i', route:'atlas-orbit:vegad-i', name:'Vega-D1', parentId:'vega-d', systemId:'vega' });
const mark = '<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="12"/><ellipse cx="20" cy="20" rx="20" ry="5" transform="rotate(-34 20 20)"/><path d="M20 3v8M16 7h8"/></svg>';
const format = value => String(value).padStart(2,'0');
const clamp = (v, min, max) => Math.max(min,Math.min(max,v));

// Mount in a dedicated overlay, not in the shared Atlas scene canvas. No global input hooks.
export function mountObserver(container, { onExit, onSample } = {}) {
  const host=document.createElement('div');
  const focusBefore=document.activeElement;
  const root=host.attachShadow({mode:'open'});
  root.innerHTML = `<style>${styles}</style>
    <section aria-label="Vega-D1 光影观测站">
      <canvas aria-label="虚构的 Vega-D1 地貌。拖动旋转，滚轮缩放，方向键微调。" tabindex="0"></canvas>
      <div class="shade"></div>
      <header>
        <div class="brand">${mark}<div><b>VEGA-D1</b><small>织女星系　/　外环气态巨星的卫星</small></div></div>
        <div class="right"><span class="micro">ATLAS　/　光影巡测</span><button type="button" id="guide" aria-haspopup="dialog">观测说明</button><button type="button" class="exit">退出观测　×</button></div>
      </header>
      <article>
        <div class="micro">FIELD　<span id="index"></span> / 08　・　虚构地貌</div>
        <h1></h1><p></p><div class="coordinates mono"></div>
        <div class="exposure">
          <div class="meter"><label for="phase">相角</label><output id="light"></output></div>
          <input id="phase" type="range" min="0" max="165" step="1">
          <div class="capture"><button id="sample" type="button">记录光照</button><span><span id="hint" aria-live="polite"></span><button type="button" id="again" hidden>重测</button></span></div>
        </div>
      </article>
      <div class="zoom">
        <button type="button" id="plus" aria-label="放大">+</button><output id="zoom"></output>
        <button type="button" id="minus" aria-label="缩小">−</button><button id="reset" type="button" title="重置机位" aria-label="重置机位">◎</button>
      </div>
      <footer>
        <div class="help">拖动旋转　·　滚轮缩放<br><span id="count"></span>　组光照对比</div>
        <nav aria-label="选择观测区">${stations.map((s,i)=>'<button type="button" data-site="'+i+'"><b>'+format(i+1)+'</b>'+s.label+'</button>').join('')}</nav>
      </footer>
      <dialog aria-labelledby="guide-title"><form method="dialog">
        <h2 id="guide-title">把同一处坑缘放在两种光照下</h2>
        <p>先记录当前月面，再拖动相角滑杆，改变至少 30°。记录对照后，点“切换光照”来回看同一机位。</p>
        <p><strong>观测</strong>　哈勃与韦布拍到织女星周围的碎屑盘。它们并未在这些影像中发现这里描绘的母星与卫星。</p>
        <p><strong>推演</strong>　受光比例是理想球体的可见亮面占比，不是亮度。相角越大，亮面通常越窄。坑影取自简化的局部地形模型。</p>
        <p><strong>虚构</strong>　Vega d、Vega-D1、地貌、位置和灯光均为游戏演示，不代表真实观测。</p>
        <button type="submit" id="dismiss">返回观测</button>
      </form></dialog>
      <div role="status" class="loading">正在构建月面…</div>
    </section>`;
  container.append(host);
  const el = s => root.querySelector(s);
  const canvas=el('canvas'), phase=el('#phase'), sample=el('#sample');
  const buttons=[...root.querySelectorAll('[data-site]')];
  const session = new AbortController();
  const listen=(node,event,func,opts={})=>node.addEventListener(event,func,{ ...opts,signal:session.signal });
  const log = new Map();
  let camera, selected=0, pending, renderer, pointer;
  function draw() {
    if(!renderer || pending || session.signal.aborted) return;
    pending=requestAnimationFrame(()=>{
      pending=0;
      renderer.render(camera);
    });
  }
  function update() {
    const shot=log.get(selected);
    const fixed = shot && ['lon','lat','zoom'].every(key=>Math.abs(shot[key]-camera[key])<.01);
    const done = shot?.comparison !== undefined;
    const delta=shot ? Math.abs(camera.phase-shot.phase) : 0;
    const pct=Math.round(illuminated(camera.phase)*100);
    phase.value = camera.phase;
    el('#light').textContent=camera.phase+'°　/　受光 '+pct+'%';
    el('#zoom').textContent=camera.zoom.toFixed(1)+'×';
    el('.coordinates').textContent='λ '+camera.lon.toFixed(1)+'°　 φ '+camera.lat.toFixed(1)+'°　 /　模拟坐标';
    el('#hint').textContent=done ? '已对照 '+shot.phase+'° 与 '+shot.comparison+'°' :
      !shot ? '同一机位记录两次，比较阴影。' :
      !fixed ? '已换机位，点击返回首张。' :
      delta<30 ? '首张 '+shot.phase+'°，请调节相角，至少相差 30°。' : '相差 '+delta+'°，可以对照。';
    el('#again').hidden=!done;
    sample.textContent=done ? '切换光照' : !shot ? '记录光照' : !fixed ? '返回机位' : '记录对照';
    sample.classList.toggle('done',done);
    sample.disabled=!renderer;
    buttons.forEach((b,i)=>{
      b.setAttribute('aria-pressed', String(selected===i));
      b.classList.toggle('saved',log.get(i)?.comparison!==undefined);
    });
    el('#count').textContent=format([...log.values()].filter(x=>x.comparison!==undefined).length)+' / 08';
    draw();
  }
  function go(i) {
    const s=stations[i];
    pointer=null;
    selected=i;
    camera={ lon:s.lon,lat:s.lat,zoom:s.zoom,phase:s.phase,roll:s.roll };
    el('h1').textContent=s.title;
    el('#index').textContent=format(i+1);
    el('p').textContent=s.note;
    update();
  }
  function record() {
    const previous=log.get(selected);
    if(previous?.comparison!==undefined) {
      const {comparison,...pose}=previous;
      camera={...pose,phase:camera.phase===pose.phase ? comparison : pose.phase};
    }
    else if(!previous) log.set(selected,{...camera});
    else if(['lon','lat','zoom'].some(k=>Math.abs(camera[k]-previous[k])>=.01)) {
      camera={...previous};
    } else if(Math.abs(previous.phase-camera.phase)>=30) {
      previous.comparison=camera.phase;
      onSample?.({id:target.id,station:selected,...previous});
    } else {
      phase.focus();
    }
    update();
  }
  function spin(x,y) {
    camera.lon=((camera.lon+x)%360+540)%360-180;
    camera.lat=clamp(camera.lat+y,-85,85);
    update();
  }
  function zoom(factor) {
    camera.zoom=clamp(camera.zoom*factor,.65,7.5);
    update();
  }
  function close() {
    if(session.signal.aborted)return;
    session.abort();
    resize.disconnect();
    if(pending) cancelAnimationFrame(pending);
    renderer?.dispose();
    host.remove();
    focusBefore?.focus?.({preventScroll:true});
    onExit?.();
  }
  const resize=new ResizeObserver(draw);
  resize.observe(canvas);
  listen(el('.exit'),'click',close);
  listen(el('#again'),'click',()=>{log.delete(selected);update();});
  listen(el('#guide'),'click',()=>el('dialog').showModal());
  listen(el('#reset'),'click',()=>go(selected));
  listen(el('#plus'),'click',()=>zoom(1.22));
  listen(el('#minus'),'click',()=>zoom(1/1.22));
  listen(phase,'input',()=>{camera.phase=Number(phase.value);update();});
  listen(sample,'click',record);
  buttons.forEach((b,i)=>listen(b,'click',()=>go(i)));
  listen(canvas,'wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-240,240)*.0017));},{passive:false});
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  listen(canvas,'pointermove',e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    const rate=115/(Math.min(canvas.clientWidth,canvas.clientHeight)*camera.zoom);
    spin((pointer.x-e.clientX)*rate,(e.clientY-pointer.y)*rate);
    pointer.x=e.clientX; pointer.y=e.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']) {
    listen(canvas,name,e=>{if(pointer?.id===e.pointerId)pointer=null;});
  }
  listen(root,'keydown',e=>{
    e.stopPropagation();
    if(el('dialog').open)return;
    if(e.key==='Escape') {e.preventDefault();close();return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(/^[1-8]$/.test(e.key))go(Number(e.key)-1);
    if(e.target===canvas) {
      if(e.key.startsWith('Arrow'))e.preventDefault();
      if(e.key==='ArrowLeft')spin(-3,0);
      if(e.key==='ArrowRight')spin(3,0);
      if(e.key==='ArrowUp')spin(0,3);
      if(e.key==='ArrowDown')spin(0,-3);
      if(e.key==='+'||e.key==='=')zoom(1.2);
      if(e.key==='-')zoom(1/1.2);
    }
  });
  listen(root,'keyup',e=>e.stopPropagation());
  go(0);
  canvas.focus({preventScroll:true});
  const ready=(async()=>{
    try {
      const map=await makeTerrain(2048,async()=>{
        if(session.signal.aborted)throw new DOMException('closed','AbortError');
        await new Promise(done=>setTimeout(done,0));
      });
      if(session.signal.aborted)return false;
      renderer=makeRenderer(canvas,map);
      renderer.render(camera);
      el('.loading').hidden=true;
      host.dataset.ready='true';
      update();
      return true;
    } catch(e) {
      if(session.signal.aborted)return false;
      el('.loading').textContent='月面加载失败：'+e.message;
      throw e;
    }
  })();
  return { ready, close };
}
