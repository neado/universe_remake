// M1 telescope comparisons share the procedural emission field with the
// main atlas' orbit and deep dive. These signals are not spectral measurements.
import { createSkyField } from '../scene/light-chase-sky.js';
import { remnantField } from '../scene/remnant-sky.js';

const modes = [
  ['默认合成', ''],
  ['氢发射丝', '氢发射示意：找外围破碎的暖色丝束，它们描出爆发抛射物。压低了氧发射和脉冲星风，不代表这些辐射在此处不存在。'],
  ['氧发射丝', '氧发射示意：同一片抛射物中，重点显示电离氧的若干丝束。青绿色是标示颜色，不是统一的真实可见色。'],
  ['脉冲星风', '同步辐射示意：找发光的内云、靠近中央脉冲星的倾斜环和沿轴方向的延展。形状参考哈勃、韦布与钱德拉，位置和颜色为示意。'],
];

const fragment = remnantField + /* glsl */ `
  varying vec2 vUv;
  void main() {
    vec2 p = vUv;
    float r = length(p);
    if (r > .995) discard;
    // Match the two shells' seeds to the orbit/dive. With a fixed camera
    // this is a reconstructed projection, not a second set of observations.
    vec2 q = p * vec2(1.78, 1.86);
    vec3 front = shell(q * .95, 2.64, .58);
    vec3 farSide = shell(q * .77, 7.19, -.56);
    vec3 light = .75 * front + .55 * farSide;
    if (band == 3.) {
      // Represent the elongated wind and fine central structure without a
      // bright, planet-sized nuclear disc.
      vec2 w = p * vec2(2.68, 2.80);
      light *= .39;
      light += 1.12 * wind(w);
      float px = max(length(dFdx(p)), length(dFdy(p)));
      float area = .000027 + .16 * px * px;
      light += exp(-r*r/area) * (.000027 / area) * vec3(.78, .90, 1.16) * 1.24;
    }
    // The alpha is a spatial envelope, not another brightness multiplier.
    float edge = 1. - smoothstep(.73, .995, r);
    gl_FragColor = vec4(1.16*(1.-exp(-light)), edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCrabTelescopeDiagnostic(target) {
  if (target?.id !== 'obs-m1') return null;
  const original = target.mesh?.material;
  if (!original?.isShaderMaterial || typeof original.clone !== 'function') return null;
  const skyField = createSkyField();
  const material = original.clone();
  material.name = 'M1 telescope · projected remnant field';
  material.uniforms = { field: { value: skyField }, seconds: { value: 0 }, band: { value: 1 } };
  material.fragmentShader = fragment;
  material.needsUpdate = true;
  return { material, dispose() { material.dispose(); skyField.dispose(); } };
}

let active = null;
function clearSelection() {
  if (!active) return;
  const current = active;
  active = null;
  if (current.diagnostic && current.target.mesh.material === current.diagnostic.material) {
    current.target.mesh.material = current.original;
  }
  current.diagnostic?.dispose();
  current.label.remove();
}

export function syncCrabTelescopeObservation(id) {
  if (active && id !== active.target.id) clearSelection();
}

export function addCrabTelescopeObservation(target, choices, description) {
  clearSelection();
  if (target?.id !== 'obs-m1' || !target.mesh?.material?.isShaderMaterial || !choices || !description) return;
  const doc = choices.ownerDocument;
  const label = doc.createElement('label');
  label.textContent = '观测信号 ';
  const select = doc.createElement('select');
  select.className = 'btn-ghost';
  select.dataset.crabTelescopeBand = 'true';
  select.setAttribute('aria-label', '蟹状星云观测信号');
  for (let value = 0; value < modes.length; value++) {
    const option = doc.createElement('option');
    option.value = String(value);
    option.textContent = modes[value][0];
    select.appendChild(option);
  }
  select.value = '0';
  label.appendChild(select);
  choices.appendChild(label);
  const session = { target, original: target.mesh.material, label, diagnostic: null };
  active = session;
  select.addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', ' '].includes(event.key)) event.stopPropagation();
  });
  select.addEventListener('change', () => {
    const band = Number(select.value);
    if (active !== session || !Number.isInteger(band) || band < 0 || band >= modes.length) return;
    if (band && !session.diagnostic) session.diagnostic = createCrabTelescopeDiagnostic(target);
    if (band && !session.diagnostic) return;
    if (band) session.diagnostic.material.uniforms.band.value = band;
    target.mesh.material = band ? session.diagnostic.material : session.original;
    description.textContent = band ? modes[band][1] : target.desc;
  });
}
