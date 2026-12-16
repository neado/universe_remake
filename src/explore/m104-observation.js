// Restore the sky layer on exit or when selecting a different telescope target.
let activeBand = null;

export function resetM104Observation() {
  if (activeBand) activeBand.value = 0;
  activeBand = null;
}

export function addM104Observation(target, choices, description) {
  resetM104Observation();
  const band = target?.mesh?.material?.uniforms?.uM104Band;
  if (!band || !choices || !description) return;
  band.value = 0;
  activeBand = band;

  const button = choices.ownerDocument.createElement('button');
  button.type = 'button';
  button.className = 'btn-ghost';
  button.textContent = 'MIRI 中红外示意';
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (activeBand !== band) return;
    const infrared = band.value === 0;
    band.value = infrared ? 1 : 0;
    button.setAttribute('aria-pressed', String(infrared));
    description.textContent = infrared
      ? '韦布 MIRI 中红外示意（假色）：沿暗带原先的位置找两段发亮的尘埃弧，再比较平滑内盘。可见光中的大核球不再占主导。'
      : target.desc;
  });
  choices.appendChild(button);
}
