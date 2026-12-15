// A captured pointer may leave the disc. Keep its angle, with a small neutral
// zone and an easy straight path along each cardinal axis.
export function stickAxes(dx, dy, radius) {
  const length = Math.hypot(dx, dy);
  if (radius <= 0 || length <= radius * 0.1) return [0, 0];
  const travel = Math.min(1, (length / radius - 0.1) / 0.9);
  const speed = travel * (0.55 + 0.45 * travel);
  const x = Math.abs(dx) < length * 0.10 ? 0 : dx;
  const y = Math.abs(dy) < length * 0.10 ? 0 : dy;
  const gain = speed / Math.hypot(x, y);
  return [x * gain, -y * gain];
}

export function bindTranslationControls(input) {
  const panel = document.getElementById('flight-maneuver');
  const stick = document.getElementById('translation-stick');
  const hint = panel.querySelector('.steer-hint');
  const buttons = [...document.querySelectorAll('[data-turn]')];
  const held = new Map();
  const keys = new Set();
  let pointerId = null;
  let x = 0, y = 0;

  function sync() {
    // A finger lifting must not cancel a key (or another finger) still held.
    const pressed = new Set([...keys, ...held.values()]);
    input.left = pressed.has('left') ? 1 : Math.max(0, -x);
    input.right = pressed.has('right') ? 1 : Math.max(0, x);
    input.up = pressed.has('up') ? 1 : Math.max(0, y);
    input.down = pressed.has('down') ? 1 : Math.max(0, -y);
    for (const btn of buttons) btn.classList.toggle('is-pressed', input[btn.dataset.turn] > 0);
    const right = input.right - input.left;
    const up = input.up - input.down;
    const scale = 78 / Math.max(1, Math.hypot(right, up));
    stick.style.setProperty('--stick-x', (right * scale).toFixed(2) + '%');
    stick.style.setProperty('--stick-y', (-up * scale).toFixed(2) + '%');
    stick.classList.toggle('engaged', pointerId !== null || !!(right || up));
  }

  function resetPointer() {
    pointerId = null;
    x = y = 0;
    held.clear();
    sync();
  }

  function move(e) {
    if (e.pointerId !== pointerId) return;
    const b = stick.getBoundingClientRect();
    [x, y] = stickAxes(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2, b.width * 0.38);
    sync();
  }

  stick.addEventListener('pointermove', move);
  for (const control of [stick, ...buttons]) {
    control.addEventListener('contextmenu', e => e.preventDefault());
    control.addEventListener('pointerdown', e => {
      if (e.button !== 0 || (control === stick && pointerId !== null)) return;
      e.preventDefault();
      control.setPointerCapture(e.pointerId);
      if (control === stick) {
        pointerId = e.pointerId;
        move(e);
      } else {
        held.set(e.pointerId, control.dataset.turn);
        sync();
      }
    });
    const release = e => {
      if (pointerId === e.pointerId) {
        pointerId = null;
        x = y = 0;
      } else if (!held.delete(e.pointerId)) return;
      sync();
    };
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) control.addEventListener(name, release);
  }

  return {
    key(direction, down) {
      if (down) keys.add(direction);
      else keys.delete(direction);
      sync();
    },
    reset() {
      keys.clear();
      resetPointer();
    },
    show(visible) {
      if (panel.hidden === !visible) return;
      panel.hidden = !visible;
      if (!visible) resetPointer();
    },
    dismissHint() {
      if (!hint.hidden) hint.hidden = true;
    },
  };
}
