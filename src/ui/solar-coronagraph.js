const enabled = new WeakMap();

export const solarCoronagraphSource = 'https://soho.nascom.nasa.gov/explore/coronagraph.html';
const labels = [
  '太阳 · 日照外观｜光球最亮，较暗的日冕位于外侧。色彩、形态与时间均为模型示意。',
  '太阳 · 遮光示意｜仿日冕仪遮住亮光球，比较外侧的日冕和日珥。不是 SOHO 实拍，也不是实时太阳观测。',
];

export function syncSolarCoronagraph(app, primary, redraw) {
  const optics = primary?.userData?.solarCoronagraph ?? null;
  const old = enabled.get(app);
  if (old?.optics === optics) return;
  if (old) {
    old.optics.setMode(0);
    old.panel.remove();
    enabled.delete(app);
  }
  if (!optics) return;
  optics.setMode(0);

  const doc = app.ownerDocument, panel = doc.createElement('aside'), row = doc.createElement('div');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.solarCoronagraph = 'sol-star';
  panel.setAttribute('aria-label','太阳外观与遮光对照');
  // Use the lane between the scale rail and the mission card; do not grow into
  // telemetry when switching to the longer source/disclaimer text.
  Object.assign(panel.style,{flexDirection:'column',gap:'2px',padding:'3px 6px 7px',
    width:'min(342px, 42vw)',left:'max(calc(env(safe-area-inset-left) + 12px), calc(50vw - 260px))',
    transform:'none',boxSizing:'border-box',borderRadius:'19px'});
  row.className = 'orbit-nebula-bands';
  Object.assign(row.style,{maxWidth:'100%',flexWrap:'wrap',justifyContent:'center'});
  row.setAttribute('role','group');
  row.setAttribute('aria-label','太阳光球与日冕仪遮光示意');
  const note = doc.createElement('span');
  note.setAttribute('role','status');
  Object.assign(note.style,{fontSize:'12px',lineHeight:'1.4',color:'#d5deee',
    maxWidth:'100%',textAlign:'center',overflowWrap:'anywhere'});
  const source = doc.createElement('a');
  source.href = solarCoronagraphSource;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'NASA / SOHO · 日冕仪原理 ↗';
  source.style.color = '#b9d8f8';
  source.style.fontSize = '12px';

  function reflectMode() {
    for (const [i,button] of buttons.entries()) button.setAttribute('aria-pressed',String(optics.mode === i));
    note.textContent = labels[optics.mode];
  }
  const buttons=['日照外观','日冕仪遮光示意'].map((label,i)=>{
    const button = doc.createElement('button');
    button.textContent = label;
    button.type = 'button';
    button.style.minHeight = '44px';
    button.style.setProperty('--signal', i === 0 ? '#f5d38c' : '#acdaff');
    button.addEventListener('click',()=>{
      if (enabled.get(app)?.panel !== panel || !optics.setMode(i)) return;
      reflectMode();
      redraw?.();
    });
    row.append(button);
    return button;
  });
  reflectMode();
  panel.append(row,note,source);
  app.append(panel);
  enabled.set(app,{optics,panel});
}
