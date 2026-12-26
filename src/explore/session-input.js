// One owner per gesture. No DOM key simulation, including gamepad input.
export function connectSessionInput({ root, active, toggle, turn, zoom, pick, act, resetFlight, move, takeOver }) {
  const keys = new Set(), touch = new Map(), pointers = new Map();
  const sky = root.querySelector('.session-sky');
  const navigation = document.getElementById('atlas-navigation-drawer');
  let drag = false, pinch = 0, previous = 0, suspended = document.hidden;
  let canPoll = typeof navigator.getGamepads === 'function';
  function readPad() {
    if (!canPoll) return;
    try { return navigator.getGamepads()[0]; }
    catch { canPoll = false; } // An embedded page may disallow gamepads.
  }
  const gap = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  const reset = () => {
    keys.clear(); touch.clear(); pointers.clear(); pinch = 0; previous = 0;
    resetFlight();
  };
  const editing = () => document.activeElement?.matches('select, input, textarea, [contenteditable="true"]');
  window.addEventListener('keydown', e => {
    // The navigation listener is registered after this capture listener.
    // Esc, Enter and typing belong to the drawer until it closes.
    if (navigation && !navigation.hidden) return;
    if (e.target?.closest?.('#starmap-drawer') || e.code === 'Slash' || (e.shiftKey && e.code === 'KeyM')) return;
    if (e.altKey || e.ctrlKey || e.metaKey || editing()) {
      if (active()) e.stopImmediatePropagation();
      return;
    }
    if ((e.code === 'KeyJ' && e.shiftKey) || (active() && e.code === 'Escape')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) toggle();
      return;
    }
    if (!active() || (!e.repeat && takeOver?.(e.code))) return;
    e.stopImmediatePropagation();
    if (e.code === 'Tab' || (e.target.closest?.('button') && ['Space', 'Enter'].includes(e.code))) return;
    e.preventDefault();
    if (e.code === 'KeyL' && !e.repeat) act();
    if (!e.repeat) move(e.code);
    keys.add(e.code);
  }, true);
  window.addEventListener('keyup', e => {
    keys.delete(e.code);
    if (active()) e.stopImmediatePropagation();
  }, true);
  window.addEventListener('blur', () => { suspended = true; reset(); });
  window.addEventListener('focus', () => { suspended = document.hidden; });
  document.addEventListener('visibilitychange', () => { suspended = document.hidden; reset(); });
  sky.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(-Math.max(-250, Math.min(250, e.deltaY)) * .0018));
  }, { passive: false });
  sky.addEventListener('pointerdown', e => {
    sky.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    drag = pointers.size > 1;
    if (drag) pinch = gap();
  });
  sky.addEventListener('pointermove', e => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    pointers.set(e.pointerId, e);
    if (pointers.size > 1) {
      const distance = gap();
      if (pinch > 0 && distance > 0) zoom(distance / pinch);
      pinch = distance;
      return;
    }
    const dx = e.clientX - last.clientX, dy = e.clientY - last.clientY;
    if (!drag && Math.hypot(dx,dy) < 3) { pointers.set(e.pointerId,last); return; }
    drag = true;
    turn(dx * .005, dy * .005);
  });
  sky.addEventListener('pointerup', e => {
    if (pointers.delete(e.pointerId) && !drag) pick(e.clientX, e.clientY);
  });
  for (const name of ['lostpointercapture','pointercancel']) {
    root.addEventListener(name, e => { pointers.delete(e.pointerId); touch.delete(e.pointerId); });
  }
  root.querySelectorAll('[data-move]').forEach(button => {
    button.addEventListener('pointerdown', e => {
      button.setPointerCapture(e.pointerId);
      touch.set(e.pointerId,button.dataset.move);
      move(button.dataset.move);
    });
    button.addEventListener('pointerup', e => touch.delete(e.pointerId));
  });
  const held = new Set();
  const axis = v => Math.abs(v) > .18 ? v : 0;
  function poll(dt) {
    held.clear();
    if (suspended || editing()) return held;
    for (const code of keys) held.add(code);
    for (const code of touch.values()) held.add(code);
    const pad = readPad();
    if (!pad || pad.mapping !== 'standard') { previous = 0; return held; }
    const button = i => pad.buttons[i]?.pressed;
    const bits = (button(9) ? 1 : 0) | (button(0) ? 2 : 0) | (button(1) ? 4 : 0) | (button(5) ? 8 : 0);
    const pressed = bits & ~previous;
    previous = bits;
    if (pressed & 1 || (active() && pressed & 4)) { toggle(); previous = bits; return held; }
    if (active() && (pressed & 2)) { act(); previous = bits; return held; }
    if (active() && (pressed & 8)) move('Space');
    if (pad.axes[0] < -.28) held.add('KeyA');
    if (pad.axes[0] > .28) held.add('KeyD');
    if (pad.axes[1] < -.28) held.add('KeyW');
    if (pad.axes[1] > .28) held.add('KeyS');
    if (button(4)) held.add('KeyZ');
    if (button(5)) held.add('Space');
    turn(axis(pad.axes[2]) * dt * 1.7, axis(pad.axes[3]) * dt * 1.7);
    if (active()) zoom(Math.exp(((pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0)) * dt * 1.6));
    return held;
  }
  return { reset, poll };
}
