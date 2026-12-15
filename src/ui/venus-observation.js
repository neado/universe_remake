const modes = [
  ['肉眼可见光','肉眼可见光 · 不使用观测滤镜'],
  ['日侧紫外（UV）','模拟 / 伪彩 · 日侧紫外。较暗的 Y 形云纹仅示意云顶的反射差异。'],
  ['夜侧红外 · 2.26 μm','模拟 / 伪彩 · 夜侧近红外。亮是较薄云，暗是较厚云；请绕到背光侧查看。'],
];

export function bindVenusObservation(parent, { floating = false, redraw } = {}) {
  let active = null, panel, selector, status;
  function update() {
    const index = active?.channel ?? 0;
    if (selector.value !== String(index)) selector.value = String(index);
    if (status.textContent !== modes[index][1]) status.textContent = modes[index][1];
    status.hidden = index === 0;
  }
  function mount() {
    const doc = parent.ownerDocument;
    panel = doc.createElement('div');
    panel.className = floating ? 'orbit-nebula-controls venus-optics' : 'venus-optics';
    panel.setAttribute('role','group');
    panel.setAttribute('aria-label','金星仪器观测');
    // Explore's HUD beside the touch pad may have only 142 CSS px.
    // Clamp all three flex items to the HUD column and let them wrap.
    Object.assign(panel.style,{flexWrap:'wrap',alignItems:'center',minWidth:'0',boxSizing:'border-box'});
    if (!floating) panel.style.maxWidth='100%';
    const label = doc.createElement('label');
    label.textContent = '金星观测 ';
    selector = doc.createElement('select');
    selector.setAttribute('aria-label','金星观测波段');
    Object.assign(selector.style,{minHeight:'44px',minWidth:'0',maxWidth:'100%',boxSizing:'border-box',borderRadius:'8px',
      padding:'3px 8px',background:'#122238',color:'#f2e9ce',border:'1px solid #738196'});
    for (const [i,[name]] of modes.entries()) {
      const option = doc.createElement('option');
      option.value = String(i); option.textContent = name; selector.append(option);
    }
    status = doc.createElement('small');
    status.setAttribute('role','status');
    Object.assign(status.style,{color:'#f1d8a6',whiteSpace:'normal',lineHeight:'1.42',
      flexBasis:'100%',minWidth:'0',maxWidth:'min(100%, 25em)',overflowWrap:'anywhere',
      letterSpacing:'normal',fontSize:'12px'});
    if (floating) Object.assign(panel.style,{justifyContent:'center',width:'max-content'});
    Object.assign(label.style,{color:'#eee4cb',fontSize:'12px',minWidth:'0',maxWidth:'100%',
      whiteSpace:'normal',display:'flex',flexWrap:'wrap',alignItems:'center',gap:'3px 6px'});
    panel.dataset.venusObservation = 'true';
    selector.addEventListener('change', () => {
      if (active?.setChannel(Number(selector.value))) redraw?.();
      update();
    });
    label.append(selector);panel.append(label,status);parent.append(panel);
  }
  return {
    sync(scene) {
      const optics=scene?.view === 'orbit'
        ? scene.data?.grandOrbit?.primary?.userData?.venusObservation : null;
      if (optics && !panel) mount();
      if (!panel) return;
      if (optics === active) return;
      if (active) active.setChannel(0);
      active = optics;
      panel.hidden = !optics;
      if (optics) update();
    },
  };
}
