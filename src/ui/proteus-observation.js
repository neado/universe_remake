const panels = new WeakMap();

export function syncProteusObservation(app, primary, redraw) {
  const uniform = primary?.userData?.proteusVoyagerObservation
    ? primary.material?.uniforms?.uProteusVoyager
    : null;
  const previous = panels.get(app);
  if (previous?.uniform === uniform) return;
  if (previous) {
    previous.uniform.value = 0;
    previous.panel.remove();
    panels.delete(app);
  }
  if (!uniform) return;

  const doc = app.ownerDocument;
  const panel = doc.createElement('aside');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.proteusObservation = 'proteus';
  panel.setAttribute('aria-label', '海卫八旅行者影像采样对照');
  Object.assign(panel.style,{flexDirection:'column',gap:'2px',padding:'3px 6px 7px',
                            width:'max-content',boxSizing:'border-box',borderRadius:'19px'});
  const row = doc.createElement('div');
  row.className = 'orbit-nebula-bands';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', '近轨模型与影像分辨率示意');
  const note = doc.createElement('span');
  note.setAttribute('role','status');
  Object.assign(note.style,{fontSize:'12px',lineHeight:'1.4',color:'#d5deee'});
  const source = doc.createElement('a');
  source.href = 'https://www.jpl.nasa.gov/images/pia00055-1989n1/';
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'NASA/JPL 原图与说明 ↗';
  source.style.color = '#b9d8f8';
  source.style.fontSize = '12px';

  function select(index) {
    uniform.value = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    note.textContent = index === 1
      ? '海卫八 · 约 8 公里/格｜能辨认轮廓，细坑难区分。采样示意，并非原片。'
      : '海卫八 · 日照模型｜大盆地尺度参考研究；小坑、明暗与朝向为推演。';
  }
  const buttons = ['日照模型','8 公里采样示意'].map((label, i) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.minHeight = '44px';
    button.style.setProperty('--signal',i === 0 ? '#f5d38c' : '#8be6e3');
    button.addEventListener('click', () => {
      if (panels.get(app)?.panel !== panel || uniform.value === i) return;
      select(i);
      redraw?.();
    });
    row.append(button);
    return button;
  });
  select(0);
  panel.append(row,note,source);
  app.append(panel);
  panels.set(app,{uniform,panel});
}
