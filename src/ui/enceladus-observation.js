const active = new WeakMap();
const FILAMENTS = 'enceladus-south-polar-ice-filaments';
const description = Object.freeze([
  '卡西尼在逆光下拍到南极冰羽。模型喷口位置与亮度为推演。',
  '只隐藏画面中的冰羽，不代表停喷。裂谷参考卡西尼影像，细节为推演。',
]);

function plumeOf(primary) {
  // Saturn's visible companion reuses this material, so the Moon being
  // the selected primary, not merely this shader being present, matters.
  if (primary?.name !== 'grand-orbit-primary:enceladus' || !primary.userData?.naturalEnceladus) return null;
  return primary.children.find(child => child.name === FILAMENTS) ?? null;
}

export function syncEnceladusObservation(app, primary, redraw) {
  const plume = plumeOf(primary);
  const previous = active.get(app);
  if (previous && previous.plume === plume) return;
  if (previous) {
    previous.plume.visible = previous.defaultVisibility;
    previous.panel.remove();
    active.delete(app);
  }
  if (!plume) return;

  const doc = app.ownerDocument;
  const panel = doc.createElement('aside');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.enceladusObservation = 'enceladus';
  panel.setAttribute('aria-label', '土卫二南极冰羽对照');
  const row = doc.createElement('div');
  row.className = 'orbit-nebula-bands';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', '对照冰羽和南极裂谷');
  const statement = doc.createElement('span');
  statement.setAttribute('role', 'status');
  const source = doc.createElement('a');
  source.href = 'https://science.nasa.gov/photojournal/high-phase-plumes/';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'NASA / 卡西尼观测 ↗';
  const defaultVisibility = plume.visible;
  const buttons = ['冰羽＋冰面', '仅冰面'].map((label, mode) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.setProperty('--signal', mode === 0 ? '#94ddff' : '#c3e1ed');
    button.addEventListener('click', () => {
      if (active.get(app)?.panel !== panel) return;
      plume.visible = mode === 0 && defaultVisibility;
      showMode(mode);
      redraw?.();
    });
    row.append(button);
    return button;
  });
  function showMode(mode) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === mode)));
    statement.textContent = description[mode];
  }
  showMode(0);
  panel.append(row, statement, source);
  app.append(panel);
  active.set(app, { plume, panel, defaultVisibility });
}
