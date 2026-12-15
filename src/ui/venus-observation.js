const venus = { name: '金星', dataset: 'venusObservation', modes: [
  ['肉眼可见光','肉眼可见光 · 不使用观测滤镜'],
  ['日侧紫外（UV）','模拟 / 伪彩 · 日侧紫外。较暗的 Y 形云纹仅示意云顶的反射差异。'],
  ['夜侧近红外','模拟 / 伪彩 · 夜侧近红外（2.26 μm）。亮是较薄云，暗是较厚云；请绕到背光侧查看。'],
] };
const titan = { name: '土卫六', dataset: 'titanObservation', modes: [
  ['肉眼可见光','肉眼可见光 · 可见厚霾遮挡地表'],
  ['近红外 · 基伍湖','模拟 / 伪彩 · 卡西尼近红外 5 μm。绕到北极附近，从太阳的镜面方向观察，才看得到短暂银点。'],
] };

export function bindOrbitInstruments(parent, { floating = false, redraw } = {}) {
  let active = null, panel, label, selector, status, family;
  function update() {
    const index = active?.channel ?? 0;
    if (selector.value !== String(index)) selector.value = String(index);
    if (status.textContent !== family.modes[index][1]) status.textContent = family.modes[index][1];
    status.hidden = index === 0;
  }
  function mount() {
    const doc = parent.ownerDocument;
    panel = doc.createElement('div');
    panel.setAttribute('role','group');
    // Explore's HUD beside the touch pad may have only 142 CSS px.
    // Clamp all three flex items to the HUD column and let them wrap.
    Object.assign(panel.style,{flexWrap:'wrap',alignItems:'center',minWidth:'0',boxSizing:'border-box'});
    if (!floating) panel.style.maxWidth='100%';
    label = doc.createElement('label');
    selector = doc.createElement('select');
    Object.assign(selector.style,{minHeight:'44px',minWidth:'0',maxWidth:'100%',boxSizing:'border-box',borderRadius:'8px',
      padding:'3px 8px',background:'#122238',color:'#f2e9ce',border:'1px solid #738196'});
    status = doc.createElement('small');
    status.setAttribute('role','status');
    Object.assign(status.style,{color:'#f1d8a6',whiteSpace:'normal',lineHeight:'1.42',
      flexBasis:'100%',minWidth:'0',maxWidth:'min(100%, 25em)',overflowWrap:'anywhere',
      letterSpacing:'normal',fontSize:'12px'});
    if (floating) Object.assign(panel.style,{justifyContent:'center',width:'max-content'});
    Object.assign(label.style,{color:'#eee4cb',fontSize:'12px',minWidth:'0',maxWidth:'100%',
      whiteSpace:'normal',display:'flex',flexWrap:'wrap',alignItems:'center',gap:'3px 6px'});
    selector.addEventListener('change', () => {
      if (active?.setChannel(Number(selector.value))) redraw?.();
      update();
    });
    panel.append(label,status);parent.append(panel);
  }
  function configure(nextFamily) {
    if (family) delete panel.dataset[family.dataset];
    family = nextFamily;
    panel.dataset[family.dataset] = 'true';
    panel.className = floating ? 'orbit-nebula-controls orbit-instruments' : 'orbit-instruments';
    panel.setAttribute('aria-label', family.name+'仪器观测');
    selector.setAttribute('aria-label',family.name+'观测波段');
    label.textContent = family.name+'观测 ';
    selector.textContent = '';
    for (const [i,[name]] of family.modes.entries()) {
      const option = parent.ownerDocument.createElement('option');
      option.value=String(i);option.textContent=name;selector.append(option);
    }
    label.append(selector);
  }
  return {
    sync(scene) {
      const data=scene?.view === 'orbit' ? scene.data?.grandOrbit?.primary?.userData : null;
      const nextFamily=data?.venusObservation ? venus : data?.titanObservation ? titan : null;
      const optics=data?.[nextFamily?.dataset] ?? null;
      if (optics && !panel) mount();
      if (!panel) return;
      if (optics === active) return;
      if (active) active.setChannel(0);
      active = optics;
      panel.hidden = !optics;
      if (optics) {
        if (nextFamily!==family) configure(nextFamily);
        update();
      }
    },
  };
}

// Keep the caller API used by both the main atlas and the Explore host.
export { bindOrbitInstruments as bindVenusObservation };
