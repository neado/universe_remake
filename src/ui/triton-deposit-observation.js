const controls = new WeakMap();
export const tritonDepositSource = 'https://www.jpl.nasa.gov/images/pia00059-triton-south-polar-terrain/';
const names = ['日照外观','暗纹沉积示意'];
const messages = [
  '海卫一｜旅行者 2 号曾记录南极暗纹与喷流；此处外观、位置和颜色均为模型示意。',
  '海卫一｜只对照静态暗纹，喷流沉积是可能解释。不是实测位置、风向图或实时喷发。',
];

export function syncTritonDepositObservation(app, primary, redraw) {
  const uniform = primary?.userData?.naturalTritonTerrain === true
    ? primary.material?.uniforms?.uTritonDepositMode : null;
  const modelView = primary?.userData?.tritonDepositView;
  const previous = controls.get(app);
  if (previous?.uniform === uniform) return;
  if (previous) {
    previous.uniform.value = 0;
    previous.modelView.setActive(false);
    previous.panel.remove();
    controls.delete(app);
  }
  if (!uniform || !modelView) return;

  uniform.value = 0;
  const doc = app.ownerDocument;
  const panel = doc.createElement('aside'), row = doc.createElement('div'), south = doc.createElement('button');
  const note = doc.createElement('span'), source = doc.createElement('a');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.tritonDepositObservation = 'triton';
  panel.setAttribute('aria-label','海卫一近轨：光照与南极暗纹');
  Object.assign(panel.style,{flexDirection:'column',gap:'2px',padding:'3px 6px 7px',
    width:'min(342px, 42vw)',left:'max(calc(env(safe-area-inset-left) + 12px), calc(50vw - 260px))',
    transform:'none',boxSizing:'border-box',borderRadius:'19px'});
  row.className = 'orbit-nebula-bands';
  row.setAttribute('role','group');
  row.setAttribute('aria-label','对照方式');
  Object.assign(row.style,{maxWidth:'100%',flexWrap:'wrap',justifyContent:'center'});
  note.setAttribute('role','status');
  Object.assign(note.style,{fontSize:'12px',lineHeight:'1.4',color:'#d5deee',
    maxWidth:'100%',textAlign:'center',overflowWrap:'anywhere'});
  source.textContent = 'NASA/JPL · 旅行者 2 号影像 ↗';
  source.href = tritonDepositSource;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  Object.assign(source.style,{color:'#b9d8f8',fontSize:'12px',maxWidth:'100%',textAlign:'center'});
  const buttons = names.map((label,i)=>{
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.minHeight = '44px';
    button.style.setProperty('--signal',i === 0 ? '#f5d38c' : '#acdaff');
    button.addEventListener('click',()=>{
      if (controls.get(app)?.panel !== panel || uniform.value === i) return;
      select(i);
      redraw?.();
    });
    row.append(button);
    return button;
  });
  south.type = 'button';
  south.textContent = '看南极纹路';
  south.title = '临时转动模型，不改变相机或航线；再按恢复原视角';
  south.style.minHeight = '44px';
  south.style.setProperty('--signal','#b8d9e4');
  let previousMode = 0;
  south.addEventListener('click',()=>{
    if (controls.get(app)?.panel !== panel) return;
    if (modelView.active) {
      modelView.setActive(false);
      select(previousMode);
    } else {
      previousMode = uniform.value;
      modelView.setActive(true);
      select(1);
    }
    redraw?.();
  });
  row.append(south);
  function select(mode) {
    uniform.value = mode;
    buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === mode)));
    south.setAttribute('aria-pressed',String(modelView.active));
    note.textContent = modelView.active
      ? '南极构图 · 临时转动模型，不改航线｜暗纹不是定位图，不代表实时喷发。'
      : messages[mode];
  }
  select(0);
  panel.append(row,note,source);
  app.append(panel);
  controls.set(app,{uniform,panel,modelView});
}
