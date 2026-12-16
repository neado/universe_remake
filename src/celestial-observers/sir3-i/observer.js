import { drawCanis, views } from './render.js';
import { styles } from './styles.js';

export const targetId = 'sir3-i';
export const routes = Object.freeze(['atlas-orbit:sir3-i']);

/**
 * Standalone DOM observation overlay. Host owns game input/pause and return
 * context. This component owns only its shadow subtree, events and renders.
 */
export function mountCanisObserver(host, { route = routes[0], onExit = () => {} } = {}) {
  if (!routes.includes(route)) throw new RangeError(`Unknown Canis I route: ${route}`);
  if (!host?.ownerDocument) throw new TypeError('An observation host element is required');
  const previous = host.ownerDocument.activeElement;
  const shell = host.ownerDocument.createElement('section');
  shell.setAttribute('aria-label', 'Canis I observation station');
  const root = shell.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${styles}</style>
    <div class="frame" data-route="${route}" data-state="ready">
      <canvas aria-label="Canis I procedural orbit illustration" role="img" hidden></canvas>
      <div class="fade"></div>
      <header><span>ATLAS DRIFT <i></i> 近轨观测</span><span>SI-03 / M01</span></header>
      <div class="track"></div>
      <main>
        <p class="index">SIRIUS SYSTEM / 03—01</p>
        <h1>CANIS <em>I</em></h1>
        <p class="base">天狼星 III · 内侧冰质卫星</p>
        <p class="disclaimer">虚构天体 · 视角与尺度为示意</p>
        <button class="start" type="button">进入近轨观测 <span>↗</span></button>
      </main>
      <section class="readout" hidden>
        <p class="index">观察记录 / <span class="count"></span></p>
        <h2></h2><p class="detail"></p>
      </section>
      <div class="instrument" hidden aria-hidden="true"><b></b><i></i><u></u></div>
      <div class="actions" hidden>
        <div class="arrows"><button type="button" data-step="-1" aria-label="上一机位">←</button><button type="button" data-step="1" aria-label="下一机位">→</button></div>
        <button type="button" class="exit">退出观测 <span>ESC</span></button>
      </div>
      <footer>
        <div class="source">虚构目标　/　冰卫星与星环现象类比推演</div>
        <nav hidden aria-label="观测机位">${views.map((v,i)=>`<button type="button" data-view="${i}" aria-label="${v.title}" aria-pressed="false">${String(i+1).padStart(2,'0')} <span>${v.short}</span></button>`).join('')}</nav>
      </footer>
      <div class="sr" aria-live="polite"></div>
    </div>`;
  host.append(shell);
  const el = (selector) => root.querySelector(selector);
  const frame = el('.frame'), canvas = el('canvas'), live = el('.sr'), start = el('.start');
  const controls = ['.readout','.actions','nav','.instrument'].map(el);
  const buttons = Array.from(root.querySelectorAll('[data-view]'));
  const win = host.ownerDocument.defaultView;
  const abort = new win.AbortController();
  let closed = false, active = false, current = 0, queued = 0;
  const render = () => {
    if (active && !closed) {
      drawCanis(canvas, views[current]);
      frame.dataset.rendered = views[current].id;
    }
  };
  function requestRender(){
    win.cancelAnimationFrame(queued);
    queued = win.requestAnimationFrame(render);
  }
  const resized = new win.ResizeObserver(requestRender);
  resized.observe(frame);
  function show(index, announce = true) {
    if (!active || closed) return;
    current = (index + views.length) % views.length;
    const view = views[current];
    frame.dataset.view = view.id;
    frame.dataset.instrument = view.instrument ? 'on' : 'off';
    el('h2').textContent = view.title;
    el('.detail').textContent = view.description;
    el('.count').textContent = `${String(current+1).padStart(2,'0')} / ${views.length}`;
    buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(i===current)));
    requestRender();
    if (announce) live.textContent = view.title;
  }
  function enter() {
    if (active || closed) return;
    active = true;
    frame.dataset.state = 'observing';
    el('main').hidden = true;
    canvas.hidden = false;
    controls.forEach(x => { x.hidden = false; });
    show(0);
    buttons[0].focus({preventScroll:true});
  }
  function destroy() {
    if (closed) return;
    closed = true;
    const restoreFocus = host.ownerDocument.activeElement === shell;
    abort.abort();
    resized.disconnect();
    win.cancelAnimationFrame(queued);
    shell.remove();
    if (restoreFocus && previous?.isConnected) previous.focus({preventScroll:true});
  }
  function exit() {
    if (closed) return;
    destroy();
    onExit({ route, targetId });
  }
  const listen = (node, event, fn) => node.addEventListener(event, fn, {signal:abort.signal});
  listen(start,'click',enter);
  listen(el('.exit'),'click',exit);
  buttons.forEach((button,i)=>listen(button,'click',()=>show(i)));
  root.querySelectorAll('[data-step]').forEach(b=>listen(b,'click',()=>show(current+Number(b.dataset.step))));
  listen(shell,'keydown',(event)=>{
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); exit(); }
    if (active && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation(); show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  start.focus({preventScroll:true});
  return { destroy };
}
