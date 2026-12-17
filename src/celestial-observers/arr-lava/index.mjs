import { stations, openSurvey } from './survey.mjs';
import { layout, panel } from './panel.mjs';
import { createNativeStudyLauncher } from './native-study.mjs';

export const target = 'arr-lava';
export const system = 'arrakis-dune';
export const route = 'deep-approach:arr-lava';
const live = new WeakMap();
const captions = [
  '看光越过断崖，再沿着谷底寻找熔岩的汇流处。',
  '短波突出高温细流。点按两岸，对比发射峰。',
  '暗色浮筏割开亮流，细褶沿着流向弯曲。',
  '当暖橙主星落到背后，裂隙还在发光。',
  '切到长波，看较冷的古老陆块如何显现。',
  '沿低角度掠过背光的山脊，辨认被遮挡的支流。',
  '拖动热阈，追踪哪些孤立熔池会连成一片。',
  '侧光照出冷却褶皱。拖动星球，点按地表测温。',
];

export function arrived(scene) {
  const flight = scene?.flightController?.autopilot;
  if (scene?.currentSystemId !== system || scene.lockedWonderId !== target ||
      flight?.targetId !== target || !flight.arrived || flight.active || !scene.canSteerShip?.()) return false;
  const item = scene.wonderMeshes.find(entry => entry.spec.id === target);
  if (item?.spec.planetType !== 'lava') return false;
  // An arrival flag may survive manual steering. Use the current body position.
  const center = item.mesh.getWorldPosition(scene.shipPos.clone());
  return center.distanceTo(scene.shipPos) <= flight.standOff + item.spec.radius * 2;
}

// Planck B_lambda shape (µm, K). Absolute calibration is neither used nor claimed.
export function relativeFlux(wavelength, kelvin) {
  return 1 / (wavelength ** 5 * Math.expm1(14387.77 / (wavelength * kelvin)));
}

// Don't pass a held Escape through to the underlying flight as soon as the
// modal closes. Stop suppressing it on release, blur or a fresh Escape press.
function fenceEscapeRelease(win) {
  const controller = new win.AbortController();
  const opts = {capture:true, signal:controller.signal};
  win.addEventListener('blur', () => controller.abort(), opts);
  win.addEventListener('keyup', event => {
    if (event.code === 'Escape') controller.abort();
  }, opts);
  win.addEventListener('keydown', event => {
    if (event.code !== 'Escape') return;
    if (!event.repeat) { controller.abort(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, opts);
}

function mount(doc, reset, { onUserExit } = {}) {
  const host = doc.createElement('div');
  host.dataset.atlasObserver = target;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + layout + '</style>' + panel;
  doc.body.append(host);
  const $ = key => root.querySelector(key);
  const canvas = $('canvas'), dialog = $('dialog'), launch = $('.open');
  if (onUserExit) {
    launch.hidden = true; // Launch is owned by Explore, not the legacy approach fixture.
    dialog.dataset.nativeStudy = target;
    dialog.dataset.renderChannel = 'instrument-renderer';
  }
  const modes = [...root.querySelectorAll('.modes button')];
  const slider = $('input'), notes = $('.notes'), cross = $('.cross');
  const rail = stations.map(() => $('.rail').appendChild(doc.createElement('span')));
  const win = doc.defaultView;
  let engine, resize, state, drag, raf, triedContext = false, disposed = false;
  function readout() {
    if (!engine || !dialog.open) return;
    const { mode, x, y } = state;
    cross.hidden = $('.aside').hidden = mode === 0;
    if (!mode) return;
    cross.style.left = (x * 100) + '%';
    cross.style.top = (y * 100) + '%';
    const kelvin = engine.read(x, y);
    $('.aside strong').textContent = kelvin ? '≈ ' + kelvin + ' K' : '指向深空';
    $('.threshold').hidden = mode !== 3;
    $('.spectrum').hidden = mode === 3 || !kelvin;
    $('.value').textContent = state.cutoff + ' K';
    $('.hint').textContent = mode === 3 ? '模型等温区 · 非熔点' :
      (mode === 1 ? '2 μm 短波伪色' : '4.5 μm 长波伪色') + ' · 点按地形采样';
    if (!kelvin || mode === 3) return;
    const peak = 2897.77 / kelvin, max = relativeFlux(peak, kelvin);
    $('.peak').textContent = 'λₚ ' + peak.toFixed(2) + ' μm';
    const path = [];
    for (let i = 0; i <= 122; ++i) {
      const wave = .5 + i * 6.5 / 122;
      path.push((i ? 'L' : 'M') + i * 2 + ' ' + (57 - relativeFlux(wave, kelvin) / max * 52).toFixed(2));
    }
    $('.curve').setAttribute('d', path.join(' '));
    $('.band').setAttribute('transform', 'translate(' + ((mode === 1 ? 2 : 4.5) - .5) * 244 / 6.5 + ' 0)');
  }
  function draw() {
    if (!engine || !dialog.open) return;
    const { view, mode } = state;
    const [label, r] = stations[view];
    $('.num').textContent = '0' + (view + 1) + ' / 08';
    $('.scale').textContent = 'H ' + (r - 1).toFixed(3) + ' R';
    $('h2').textContent = label;
    $('.sub').textContent = captions[view];
    rail.forEach((el, i) => el.setAttribute('aria-current', String(view === i)));
    modes.forEach((el, i) => el.setAttribute('aria-pressed', String(i === mode)));
    try {
      engine.draw(state);
      readout();
      dialog.dataset.frame = String(Number(dialog.dataset.frame || 0) + 1);
      if (onUserExit) dialog.dataset.drawnMode = String(mode);
    } catch (error) {
      $('.warning').hidden = false;
      console.error(error);
    }
  }
  function select(step) {
    state.view = (state.view + stations.length + step) % stations.length;
    state.dx = state.dy = 0;
    state.x = state.y = .5;
    draw();
  }
  function quiet(value) {
    dialog.classList.toggle('clean', value);
    $('.back').hidden = !value;
    (value ? $('.back') : $('.quiet')).focus();
  }
  function explain(value) {
    notes.hidden = !value;
    $('.info').setAttribute('aria-expanded', String(value));
    (value ? $('.return') : $('.info')).focus();
  }
  function close() {
    if (!dialog.open && !engine) return;
    win.cancelAnimationFrame(raf);
    resize?.disconnect();
    engine?.destroy();
    engine = drag = null;
    if (dialog.open) dialog.close();
    reset?.();
    if (!disposed && !onUserExit) launch.focus({ preventScroll: true });
  }
  function open() {
    if (dialog.open || disposed) return;
    reset?.();
    state = { view: 0, mode: 0, dx: 0, dy: 0, x: .5, y: .5, cutoff: 1600 };
    slider.value = state.cutoff;
    dialog.classList.remove('clean');
    $('.back').hidden = notes.hidden = $('.warning').hidden = true;
    $('.info').setAttribute('aria-expanded', 'false');
    // Close releases programs, buffers and textures. The canvas context is reused.
    dialog.showModal();
    try {
      triedContext = true;
      engine = openSurvey(canvas);
      canvas.focus({ preventScroll: true });
      draw();
      resize = new win.ResizeObserver(() => {
        const scale = Math.min(1, 1920 / Math.max(canvas.clientWidth, canvas.clientHeight));
        if (canvas.width !== Math.round(canvas.clientWidth * scale) || canvas.height !== Math.round(canvas.clientHeight * scale)) draw();
      });
      resize.observe(canvas);
    } catch {
      $('.warning').hidden = false;
      $('.exit').focus();
    }
  }
  const dismiss = onUserExit ? () => onUserExit() : close;
  if (onUserExit) dialog.onclose = () => { if (!disposed) onUserExit(); };
  launch.onclick = open;
  launch.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); };
  $('.exit').onclick = dismiss;
  $('.quiet').onclick = () => quiet(true);
  $('.back').onclick = () => quiet(false);
  $('.info').onclick = () => explain(notes.hidden);
  $('.return').onclick = () => explain(false);
  $('.steps button:first-child').onclick = () => select(-1);
  $('.steps button:last-child').onclick = () => select(1);
  modes.forEach((el, index) => el.onclick = () => {
    state.mode = index;
    draw();
  });
  slider.oninput = () => {
    state.cutoff = +slider.value;
    $('.value').textContent = state.cutoff + ' K';
    win.cancelAnimationFrame(raf);
    raf = win.requestAnimationFrame(draw);
  };
  dialog.oncancel = e => { e.preventDefault(); dismiss(); };
  dialog.onkeyup = e => e.stopPropagation();
  dialog.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (onUserExit && e.repeat) return;
      if (!notes.hidden) explain(false);
      else {
        if (onUserExit && e.code === 'Escape') fenceEscapeRelease(win);
        dismiss();
      }
    } else if (e.target !== slider && notes.hidden && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) select(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || !notes.hidden) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = null;
    if (Math.hypot(dx,dy) > 5) {
      state.dx -= 80 * dx / canvas.clientWidth;
      state.dy += 60 * dy / canvas.clientHeight;
      draw();
    } else if (!dialog.classList.contains('clean')) {
      state.x = e.clientX / canvas.clientWidth;
      state.y = e.clientY / canvas.clientHeight;
      if (!state.mode) { state.mode = 1; draw(); } else readout();
    }
  };
  return {
    open,
    remove() {
      if (disposed) return;
      disposed = true;
      try {
        close();
      } finally {
        // The modal has its own canvas. Never release the native flight context.
        try {
          if (triedContext) canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
        } finally {
          host.remove();
        }
      }
    },
  };
}

export function syncArrLava(doc, scene, resetFlightInput) {
  const prior = live.get(doc);
  if (!arrived(scene)) {
    if (prior) { live.delete(doc); prior.remove(); }
  } else if (!prior) live.set(doc, mount(doc, resetFlightInput));
}

// Opens the published survey controls and original WebGL study on a game-owned entry.
// This remains an instrument renderer; the separate native flight skin is not mutated.
export const openNativeStudy = createNativeStudyLauncher((doc, onUserExit) =>
  mount(doc, undefined, { onUserExit }));
