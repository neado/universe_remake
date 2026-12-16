// Keep the natural comparison separate from the station Q instrument.
const modes = Object.freeze([
  ['原景','海陆、云和大气同屏','#a9cbf4'],
  ['海陆','同一视角去掉云与云影','#a9dcb7'],
  ['云场','隔离模型云场，展示云团和云带','#e0e8fa'],
  ['大气边缘','压暗地表，辨认斜视时较显眼的蓝色散射','#80c8ff'],
]);
const active = new WeakMap();

export function syncEarthOrbitGuide(app, primary, redraw) {
  const observation = primary?.userData?.earthObservation;
  const previous = active.get(app);
  if (previous?.observation === observation) return;
  if (previous) {
    previous.observation.select(0);
    previous.panel.remove();
    active.delete(app);
  }
  if (!observation) return;

  const doc = app.ownerDocument;
  const panel = doc.createElement('aside');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.earthObservation = 'earth';
  panel.setAttribute('aria-label','地球近轨 · 自然图层对照');
  const row = doc.createElement('div');
  row.className = 'orbit-nebula-bands';
  row.setAttribute('role','group');
  row.setAttribute('aria-label','地球模型可见光分层');
  const status = doc.createElement('span');
  status.setAttribute('role','status');
  function refresh(index) {
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    status.textContent = '地球 · ' + modes[index][0] + '｜' + modes[index][1]
      + '。参考 MODIS 与航天员影像，画面为模型；ELYSANTHEM 是科幻轨道站。';
  }
  const buttons = modes.map(([label,hint,color],index)=>{
    const button = doc.createElement('button');
    button.type = 'button';
    button.style.setProperty('--signal',color);
    button.textContent = label;
    button.title = hint;
    button.setAttribute('aria-label',label+'：'+hint);
    button.addEventListener('click',()=>{
      if (active.get(app)?.panel !== panel || !observation.select(index)) return;
      refresh(index);
      redraw?.();
    });
    row.append(button);
    return button;
  });
  observation.select(0);
  refresh(0);
  panel.append(row,status);
  app.append(panel);
  active.set(app,{ observation,panel });
}
