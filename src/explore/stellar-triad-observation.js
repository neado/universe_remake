import { createStellarTriadDiagnostic } from './stellar-triad-shader.js';

const OPTIONS = {
  'obs-m13': [['低分辨率对照', 0.017]],
  'obs-m16': [['可见光分层', 1], ['近红外示意', 2]],
  'obs-m57': [['壳层三维示意', 1]],
};
const DESCRIPTIONS = {
  'obs-m13': '低分辨率示意：把同一批星点的光摊到更大的范围。密集星点合成连续光斑，外缘仍较容易区分；模糊不是星团里突然多了气体。',
  'obs-m16': [
    '可见光分层示意：暗柱遮挡后方的星光和背景气体；受年轻恒星辐射的柱缘仍发光。找上方亮边，再与柱心的暗影比较。',
    '近红外假色示意：相同背景星的位置不变，原先被遮住的一部分星光现在可透出。暗柱最厚处仍吸收，紫外照亮的边缘不再主导画面。',
  ],
};
const DEG = Math.PI / 180;
let active = null;

function disposeActive() {
  if (!active) return;
  const current = active;
  active = null;
  if (current.diagnostic && current.mesh.material === current.diagnostic) {
    current.mesh.material = current.original;
  }
  current.diagnostic?.dispose();
  for (const node of current.nodes) node.remove();
}

// Called on scene state changes, including Escape, travel and programmatic exits.
export function syncStellarTriadObservation(targetId) {
  if (active && targetId !== active.target.id) disposeActive();
}

function m57Description(angle) {
  return `三维结构示意 · 偏离极轴 ${angle}°。转向侧面后，蓝色极向气体延展到红绿赤道壳两端；中央白矮星仍是一点，不是整个蓝色区域。`;
}

function setMode(session, mode) {
  if (active !== session) return;
  if (mode && !session.diagnostic) session.diagnostic = createStellarTriadDiagnostic(session.target);
  if (mode && !session.diagnostic) return;
  session.mode = mode;
  if (session.diagnostic) {
    session.diagnostic.uniforms.uTriadMode.value = mode;
    session.diagnostic.uniforms.uTriadAngle.value = session.angle * DEG;
  }
  session.mesh.material = mode ? session.diagnostic : session.original;
  for (const item of session.buttons) item.button.setAttribute('aria-pressed', String(mode === item.value));
  if (session.angleLabel) session.angleLabel.hidden = !mode;
  const { id, desc } = session.target;
  session.description.textContent = mode === 0 ? desc : id === 'obs-m57' ? m57Description(session.angle)
    : id === 'obs-m16' ? DESCRIPTIONS[id][mode - 1] : DESCRIPTIONS[id];
}

export function addStellarTriadObservation(target, choices, description) {
  disposeActive();
  if (!Object.hasOwn(OPTIONS, target?.id) || !target.mesh?.material?.isShaderMaterial || !choices || !description) return;
  const doc = choices.ownerDocument;
  const session = {
    target, mesh: target.mesh, original: target.mesh.material, description,
    mode: 0, angle: 7, diagnostic: null, nodes: [], buttons: [],
  };
  active = session;
  for (const [text, value] of OPTIONS[target.id]) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'btn-ghost';
    button.dataset.stellarObservation = String(value);
    button.textContent = text;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => setMode(session, value === session.mode ? 0 : value));
    choices.appendChild(button);
    session.buttons.push({ button, value });
    session.nodes.push(button);
  }
  if (target.id !== 'obs-m57') return;
  const label = doc.createElement('label');
  label.hidden = true;
  label.textContent = '结构视角 ';
  const slider = doc.createElement('input');
  slider.type = 'range';
  slider.min = '7';
  slider.max = '87';
  slider.step = '1';
  slider.value = '7';
  slider.dataset.stellarViewAngle = 'true';
  slider.setAttribute('aria-label', '视线偏离极轴的角度');
  slider.setAttribute('aria-valuetext', '偏离极轴 7 度');
  slider.addEventListener('keydown', event => {
    // Arrow keys and Space operate the form, not the ship. Escape is the
    // existing universal telescope exit, and Tab still moves focus.
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', ' '].includes(event.key)) event.stopPropagation();
  });
  slider.addEventListener('input', () => {
    const degrees = Number(slider.value);
    if (active !== session || !session.mode || !Number.isFinite(degrees)) return;
    session.angle = Math.min(87, Math.max(7, degrees));
    slider.setAttribute('aria-valuetext', `偏离极轴 ${session.angle} 度`);
    setMode(session, session.mode);
  });
  label.appendChild(slider);
  choices.appendChild(label);
  session.angleLabel = label;
  session.nodes.push(label);
}
