// Optional comparisons share the telescope's projection and existing target.
// This UI never substitutes a real observation, or changes optical defaults.
const comparisons = Object.freeze({
  'obs-m31': {
    uniform: 'uFeatureContrast',
    label: '突出两道尘环',
    description: '尘环假色示意：两道环参考赫歇尔云分布拟合，半径约为 10.5 和 15.5 千秒差距。主环在 NGC 206 附近中断；蓝色只突出程序内的尘埃布局，不是实测红外亮度。',
  },
  'obs-m51': {
    uniform: 'uFeatureContrast',
    label: '突出旋臂发射区',
    description: '旋臂发射区示意：减弱恒星和伴星系的光，寻找沿旋臂断续分布的电离氢团块。此模式只增强参考哈勃影像制作的结构，不是 Hα 测光或原始影像。',
  },
  'obs-3c273': {
    uniform: 'uFeatureContrast',
    label: '对比强核光',
    description: '强核光示意：压光前的亮核和点扩散翼会掩盖较暗的宿主；再次切换可辨单侧喷流与亮结。参考哈勃压光前后观测，但这里不是对实物遮光器的仿真。',
  },
  'obs-m87': {
    label: '对比 X 射线喷流',
    description: '钱德拉 X 射线示意：同一段喷流中，靠近星系核的亮结比远处的亮结更显眼。压低了可见光中老年恒星的光晕；颜色与相对强度不是测量值。',
  },
  'obs-m33': {
    label: '对比 Hα 氢发射线',
    description: 'Hα 窄带示意：恒星的连续光减弱，旋臂的电离氢区仍然明亮。沿旋臂找偏离星系核的 NGC 604；气泡的形状和大小是示意。',
  },
  'obs-lmc': {
    label: '对比恒星面密度',
    description: '盖亚恒星面密度示意：偏斜的恒星长棒与外侧旋臂仍可见，30 Doradus 的气体辉光已被移除。亮度表示示意的恒星疏密，不是实际星数。',
  },
});

let active = null;

export function resetGalaxyObservation(keepTargetId) {
  if (!active || active.id === keepTargetId) return;
  active.uniform.value = false;
  active = null;
}

export function addGalaxyObservation(target, choices, description) {
  resetGalaxyObservation();
  const profile = comparisons[target.id];
  const uniform = target.mesh?.material?.uniforms?.[profile?.uniform ?? 'uObservationCompare'];
  if (!profile || !uniform) return;
  uniform.value = false;
  const state = { id: target.id, uniform };
  active = state;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-ghost';
  button.textContent = profile.label;
  button.dataset.galaxyObservation = target.id;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (active !== state) return;
    uniform.value = !uniform.value;
    button.setAttribute('aria-pressed', String(uniform.value));
    description.textContent = uniform.value ? profile.description : target.desc;
  });
  choices.append(button);
}
