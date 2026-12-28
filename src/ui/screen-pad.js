import { createScreenKeys } from './screen-keys.js';
import './screen-pad.css';

const preference = 'atlas.screenKeys.v1';
const icons = [
  'M5 15 12 8 19 15', 'M15 5 8 12 15 19', 'M9 5 16 12 9 19', 'M5 9 12 16 19 9',
  'M5 12H19M12 5V19', 'M5 12H19',
];

export function installScreenPad({ getMode, change, redraw }) {
  const options = document.getElementById('hud-options');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'screen-keys-toggle';
  toggle.textContent = '透明操作键';
  toggle.setAttribute('aria-controls', 'screen-pad');
  options.append(toggle);
  const pad = document.createElement('div');
  pad.id = 'screen-pad';
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', '触屏操作');
  pad.hidden = true;
  const buttons = icons.map(path => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>';
    pad.append(b);
    return b;
  });
  document.body.append(pad);
  let enabled = false, mode = '';
  try { enabled = localStorage.getItem(preference) === '1'; } catch {}
  const input = createScreenKeys((code, down) => {
    for (const b of buttons) if (!b.hidden && b.dataset.key === code) b.classList.toggle('pressed', down);
    change(mode, code, down);
    redraw();
  });
  function sync() {
    const next = enabled && !document.hidden && options.hidden ? getMode() : '';
    if (next === mode) return;
    input.clear();
    mode = next;
    pad.hidden = !mode;
    pad.dataset.mode = mode;
    if (!mode) return;
    const walk = mode === 'walk' || mode === 'dive';
    const codes = [walk ? 'KeyW' : 'ArrowUp', 'KeyA', 'KeyD', walk ? 'KeyS' : 'ArrowDown', 'KeyW', 'KeyS'];
    const throttle = mode === 'orbit' || mode === 'pilot' || mode === 'wild';
    const names = walk ? ['前进','向左','向右','后退'] : throttle
      ? ['抬头','左转','右转','俯冲','加速','减速'] : ['向上','向左','向右','向下','放大','缩小'];
    buttons.forEach((b, i) => {
      b.hidden = !names[i];
      b.dataset.key = codes[i];
      if (!b.hidden) {
        b.title = names[i];
        b.setAttribute('aria-label', names[i]);
      }
    });
  }
  for (const b of buttons) {
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      sync();
      if (!mode || b.hidden) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      input.press(e.pointerId, b.dataset.key);
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture'])
      b.addEventListener(event, e => input.release(e.pointerId));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => {
      if (!['Enter','Space'].includes(e.code)) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat && mode) input.press(e.code, b.dataset.key);
    });
    b.addEventListener('keyup', e => input.release(e.code));
    b.addEventListener('blur', () => { input.release('Enter'); input.release('Space'); });
  }
  toggle.setAttribute('aria-pressed', String(enabled));
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? '1' : '0'); } catch {}
    toggle.setAttribute('aria-pressed', String(enabled));
    document.getElementById('hud-switch').click();
    redraw();
  });
  window.addEventListener('blur', input.clear);
  window.addEventListener('pagehide', input.clear);
  document.addEventListener('visibilitychange', sync);
  // A modal can suspend the render loop. Reconcile at the UI boundary too.
  document.addEventListener('click', () => { if (enabled) queueMicrotask(sync); }, true);
  document.addEventListener('toggle', sync, true);
  return { sync, keys:input.keys, get mode() { return mode; } };
}
