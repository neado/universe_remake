import { camera, litFraction, target, turn, views } from './world.mjs';
import { render } from './render.mjs';
import { panel, panelStyle } from './panel.mjs';

export { target };
const pad = n => String(n).padStart(2, '0');

export function mountFrostbite(container, { onExit = () => {}, initialView = 0 } = {}) {
  if (!container || typeof container.append !== 'function' || typeof onExit !== 'function') {
    throw new TypeError('Frostbite needs a host element and an exit callback');
  }
  let state = camera(initialView);
  const previous = document.activeElement;
  const host = document.createElement('div');
  host.dataset.observer = target.id;
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>' + panelStyle + '</style>' + panel;
  const $ = selector => shadow.querySelector(selector);
  const canvas = $('canvas');
  const select = index => {
    if (closed) return;
    state = camera((index+views.length)%views.length);
    paint();
  };
  const buttons = views.map((v,i) => {
    const button = document.createElement('button');
    button.textContent = pad(i+1);
    button.setAttribute('aria-label',v.name);
    button.addEventListener('click',()=>select(i));
    $('.steps').append(button);
    return button;
  });
  let closed = false, drag = null, frame = 0, size = '';
  function paint(preview=false) {
    if (closed || !canvas.clientWidth || !canvas.clientHeight) return;
    const { name, label, note, phase, lon, lat, radius, index, fractures } = state;
    $('#counter').textContent = pad(index+1)+' / '+pad(views.length);
    $('#label').textContent = label;
    $('h2').textContent = name;
    $('.copy').textContent = note;
    $('#angle').value = phase;
    $('#value').textContent = phase+'°';
    $('#percent').textContent = '亮面 '+Math.round(100*litFraction(phase))+'%';
    $('#map').setAttribute('aria-pressed',String(fractures));
    $('#mode').textContent = fractures ? '裂隙增强 · 伪彩色' : '可见光 · 模拟';
    const coordinate = (value, negative, positive) => Math.abs(value).toFixed(1)+'°'+(value<0?negative:positive);
    $('#position').textContent = coordinate(lat,'S','N')+'   '+coordinate(lon,'W','E');
    $('#field').textContent = 'ZOOM '+(radius/.32).toFixed(2)+'×';
    const t = Math.cos(phase*Math.PI/180);
    $('#lit').setAttribute('d','M0 -20 A20 20 0 0 1 0 20 A'+Math.abs(20*t)+' 20 0 0 '+(t>=0?1:0)+' 0 -20Z');
    $('#dial').style.transform = 'rotate('+(-state.az)+'deg)';
    buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i===index)));
    render(canvas,state,preview);
    size = canvas.clientWidth+':'+canvas.clientHeight;
    host.dataset.frame = preview ? 'preview' : 'ready';
    host.dataset.scene = String(index+1);
  }
  function requestPreview() {
    if (!frame) frame=requestAnimationFrame(()=>{frame=0; paint(true);});
  }
  function settle() {
    cancelAnimationFrame(frame); frame = 0;
    paint();
  }
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    drag=null;
    settle();
  }
  const resize = new ResizeObserver(()=>{
    if (size !== canvas.clientWidth+':'+canvas.clientHeight) settle();
  });
  function dispose() {
    if (closed) return;
    closed = true;
    resize.disconnect();
    cancelAnimationFrame(frame);
    host.remove();
    if (previous?.isConnected) previous.focus({preventScroll:true});
  }
  function exit() {
    if (closed) return;
    dispose();
    onExit({ id: target.id, route:target.route });
  }

  $('#exit').onclick = exit;
  $('#prev').onclick = () => select(state.index-1);
  $('#next').onclick = () => select(state.index+1);
  $('#flip').onclick = () => { state.az=(state.az+180)%360; settle(); };
  $('#map').onclick = () => { state.fractures=!state.fractures; settle(); };
  $('#angle').oninput = event => { state.phase=Number(event.target.value); requestPreview(); };
  $('#angle').onchange = settle;
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button!==0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId, x:event.clientX, y:event.clientY, start:state};
  };
  canvas.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    const deg = 57.3/(Math.min(canvas.clientWidth,canvas.clientHeight)*state.radius);
    state = turn(drag.start,(event.clientX-drag.x)*deg,(event.clientY-drag.y)*deg);
    requestPreview();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finishDrag;
  shadow.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key==='Escape') { event.preventDefault(); exit(); return; }
    if (event.target!==canvas) return;
    const step = {ArrowRight:[-8,0], ArrowLeft:[8,0], ArrowUp:[0,8], ArrowDown:[0,-8]}[event.key];
    if (step) { event.preventDefault(); state=turn(state,...step); settle(); }
  });
  // Suppress game hotkeys and pointer picking only while interacting here.
  for (const type of ['keyup','pointerdown','pointermove','pointerup','click','wheel']) {
    shadow.addEventListener(type, event=>event.stopPropagation());
  }
  container.append(host);
  resize.observe(canvas);
  paint();
  canvas.focus({preventScroll:true});
  return { dispose, exit, getState: () => ({ ...state }) };
}
