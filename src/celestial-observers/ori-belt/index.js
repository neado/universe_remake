import { matches, poses, channels, ROUTE } from './survey.js';
import { style, interfaceFor } from './panel.js';
import { lens } from './lens.js';
import { createNativeStudyOpener } from './native-study.mjs';

const sessions = new WeakMap();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function inspect(doc, finish, { native = false } = {}) {
  const ui = interfaceFor(doc, poses, channels);
  const { panel, canvas } = ui;
  if (native) panel.dataset.nativeInstrument = ROUTE;
  const win = doc.defaultView;
  let view = 0,
    band = 0,
    slide = 0,
    climb = 0,
    zoom = 1;
  let optics,
    observer,
    drag,
    frame,
    timer,
    last,
    destroyed = false;

  function update(draft = false) {
    if (destroyed) return;
    last = optics.draw(view, band, slide, climb, zoom, draft);
    if (!last) return;
    panel.dataset.render = draft ? 'moving' : 'ready';
    ui.numbers.textContent =
      '× ' + zoom.toFixed(2) + '   /   ' + last.fragments.toLocaleString('en-US') + ' 模型碎块';
  }
  function settle() {
    win.cancelAnimationFrame(frame);
    win.clearTimeout(timer);
    frame = 0;
    update();
  }
  function change() {
    if (!frame)
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        update(true);
      });
    win.clearTimeout(timer);
    timer = win.setTimeout(settle, 130);
  }
  function show() {
    ui.views.forEach((button, i) => button.setAttribute('aria-pressed', String(i === view)));
    ui.bands.forEach((button, i) => button.setAttribute('aria-pressed', String(i === band)));
    ui.cue.textContent = (native ? '观测仪 · 虚构重建' : '虚构重建') + '   /   0' + (view + 1) + '   ' + poses[view][0];
    ui.hint.textContent = poses[view][5];
    ui.readout.textContent = channels[band][1];
    ui.zoom.value = String(Math.round(zoom * 100));
    settle();
  }
  function note(open) {
    ui.notes.hidden = !open;
    ui.info.setAttribute('aria-expanded', String(open));
  }
  function choose(i) {
    view = i;
    slide = climb = 0;
    zoom = 1;
    note(false);
    show();
  }
  function magnify(z) {
    zoom = clamp(Math.round(z * 100), 85, 208) / 100;
    ui.zoom.value = String(Math.round(zoom * 100));
    change();
  }
  function pan(x, y) {
    slide = clamp(x, -1.3, 1.3);
    climb = clamp(y, -0.76, 0.76);
    change();
  }
  function dispose() {
    if (destroyed) return;
    destroyed = true;
    observer?.disconnect();
    win.cancelAnimationFrame(frame);
    win.clearTimeout(timer);
    if (panel.open) panel.close();
    panel.remove();
    optics?.dispose();
  }
  ui.info.onclick = () => note(ui.notes.hidden);
  ui.exit.onclick = finish;
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (ui.notes.hidden) finish();
    else note(false);
  });
  panel.addEventListener('close', () => {
    if (!destroyed) finish();
  });
  panel.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target === ui.zoom && e.key.startsWith('Arrow')) return;
    if (/^[1-7]$/.test(e.key)) choose(Number(e.key) - 1);
    else
      switch (e.key) {
        case 'ArrowLeft':
          pan(slide - 0.26, climb);
          break;
        case 'ArrowRight':
          pan(slide + 0.26, climb);
          break;
        case 'ArrowUp':
          pan(slide, climb + 0.18);
          break;
        case 'ArrowDown':
          pan(slide, climb - 0.18);
          break;
        case '+':
        case '=':
          magnify(zoom + 0.14);
          break;
        case '-':
          magnify(zoom - 0.14);
          break;
        case '0':
          choose(view);
          break;
        case 'c':
        case 'C':
          band = (band + 1) % channels.length;
          show();
          break;
        default:
          return;
      }
    e.preventDefault();
  });
  for (const kind of ['keyup', 'pointerdown', 'pointermove', 'pointerup', 'wheel'])
    panel.addEventListener(kind, (e) => e.stopPropagation());
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, slide, climb };
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    pan(
      drag.slide + ((drag.x - e.clientX) * 4) / canvas.clientWidth,
      drag.climb + ((e.clientY - drag.y) * 3) / canvas.clientHeight,
    );
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      magnify(zoom - Math.sign(e.deltaY) * 0.09);
    },
    { passive: false },
  );
  ui.views.forEach((b, i) => {
    b.onclick = () => choose(i);
  });
  ui.bands.forEach((b, i) => {
    b.onclick = () => {
      band = i;
      show();
    };
  });
  ui.zoom.oninput = () => magnify(Number(ui.zoom.value) / 100);
  ui.plus.onclick = () => magnify(zoom + 0.14);
  ui.minus.onclick = () => magnify(zoom - 0.14);
  ui.reset.onclick = () => choose(view);
  try {
    panel.showModal();
    canvas.focus();
    optics = lens(canvas);
    note(false);
    show();
    observer = new win.ResizeObserver(() => {
      if (canvas.clientWidth !== last?.width || canvas.clientHeight !== last?.height) settle();
    });
    observer.observe(canvas);
    return { dispose, probe: () => last };
  } catch (error) {
    dispose();
    throw error;
  }
}

// Coordinator launcher, visible only in the exact game flight. The independent
// study never writes main-renderer camera, mesh or readout state.
export const openNativeStudy = createNativeStudyOpener(inspect, style);

export function getOriBeltProbe(doc) {
  const s = sessions.get(doc);
  return s ? { route: ROUTE, open: !!s.active, frame: s.active?.probe() ?? null } : null;
}
export function disposeOriBelt(doc) {
  sessions.get(doc)?.remove();
}

// Coordinator call site: syncOriBelt(document, scene, resetFlightInput).
// Call on every HUD sync (including non-target states), and dispose on app teardown.
export function syncOriBelt(doc, scene, resetInput = () => {}) {
  const current = sessions.get(doc);
  if (!matches(scene)) {
    disposeOriBelt(doc);
    return;
  }
  if (current?.dive === scene.wonderDive) return;
  disposeOriBelt(doc);
  const dive = scene.wonderDive;
  const sheet = doc.createElement('style');
  sheet.textContent = style;
  const launch = doc.createElement('button');
  launch.id = 'ori-belt-launch';
  launch.type = 'button';
  launch.textContent = '冰岩主带 · 重建观测';
  let paused;
  const handle = {
    dive,
    active: null,
    remove() {
      dismiss(false);
      launch.remove();
      sheet.remove();
      sessions.delete(doc);
    },
  };
  function dismiss(refocus = true) {
    if (!handle.active) return;
    handle.active.dispose();
    handle.active = null;
    if (dive.active) dive.paused = paused;
    resetInput();
    if (refocus) launch.focus();
  }
  launch.onclick = () => {
    if (handle.active || doc.getElementById('ori-belt-view') || !matches(scene) || scene.wonderDive !== dive) return;
    paused = dive.paused;
    dive.paused = true;
    resetInput();
    try {
      handle.active = inspect(doc, () => dismiss());
      launch.textContent = '冰岩主带 · 重建观测';
    } catch (error) {
      dive.paused = paused;
      resetInput();
      launch.textContent = '无法启动 3D 观测 · 重试';
      console.error('ori-belt: 3D initialization failed', error);
    }
  };
  for (const name of ['keydown', 'keyup', 'pointerdown'])
    launch.addEventListener(name, (e) => {
      if (name === 'pointerdown' || e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    });
  doc.head.append(sheet);
  doc.body.append(launch);
  sessions.set(doc, handle);
}
