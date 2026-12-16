import {
  CYGNUS_D_SHADOW_BOUNDARY, CYGNUS_D_SHADOW_MODES, CYGNUS_D_SHADOW_SOURCES,
  getCygnusDRingObservation,
} from '../scene/cygnus-d-ring-observation.js';

const mounted = new WeakMap();

export function syncCygnusDRingObservation(app, primary, redraw) {
  const controller = getCygnusDRingObservation(primary);
  const previous = mounted.get(app);
  if (previous?.controller === controller) return;
  if (previous) {
    previous.controller.setMode(0);
    previous.panel.remove();
    mounted.delete(app);
  }
  if (!controller) return;

  const doc = app.ownerDocument;
  const panel = doc.createElement('aside');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.cygnusDRingObservation = 'cygnus-d';
  panel.setAttribute('aria-label', 'Cygnus d · 虚构星环投影对照');
  const row = doc.createElement('div');
  row.className = 'orbit-nebula-bands';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', '环盘和云顶的投影方向');
  const note = doc.createElement('span');
  note.setAttribute('role', 'status');
  const boundary = doc.createElement('small');
  boundary.dataset.cygnusRingBoundary = '';
  boundary.textContent = CYGNUS_D_SHADOW_BOUNDARY;
  const sources = doc.createElement('div');
  sources.className = 'cygnus-ring-sources';
  sources.setAttribute('aria-label', '卡西尼实拍的土星影像');

  function select(index) {
    controller.setMode(index);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    note.textContent = CYGNUS_D_SHADOW_MODES[index].note;
  }
  const buttons = CYGNUS_D_SHADOW_MODES.map(({ label, color }, i) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.setProperty('--signal', color);
    button.addEventListener('click', () => {
      if (mounted.get(app)?.panel !== panel || button.getAttribute('aria-pressed') === 'true') return;
      select(i);
      redraw?.();
    });
    row.append(button);
    return button;
  });
  for (const [label, url] of CYGNUS_D_SHADOW_SOURCES) {
    const source = doc.createElement('a');
    source.href = url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = label + ' ↗';
    sources.append(source);
  }
  select(0);
  panel.append(row, note, boundary, sources);
  app.append(panel);
  mounted.set(app, { panel, controller });
}
