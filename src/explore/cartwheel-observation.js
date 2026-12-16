// Reset the actual sky material when leaving the telescope, even if the
// detail panel is not currently visible (Esc, destination change, warp).
let activeDustMode = null;
export function resetCartwheelObservation() {
  if (activeDustMode) activeDustMode.value = false;
  activeDustMode = null;
}

export function addCartwheelObservation(target, choices, description) {
  resetCartwheelObservation();
  const mode = target.mesh.material.uniforms.uDustOnly;
  mode.value = false;
  activeDustMode = mode;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-ghost';
  button.textContent = '观察中红外尘埃';
  button.dataset.cartwheelObservation = '';
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (activeDustMode !== mode) return;
    mode.value = !mode.value;
    button.setAttribute('aria-pressed', String(mode.value));
    button.textContent = mode.value ? '返回红外合成图' : '观察中红外尘埃';
    description.textContent = mode.value
      ? '中红外示意：恒星光变弱，弯曲的尘埃辐条更清楚。对比外环右下方，年轻恒星加热的尘埃格外明亮。'
      : target.desc;
  });
  choices.appendChild(button);
}
