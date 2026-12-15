// Stable across raw bodies, chart selections and { body, systemId } warp wrappers.
// Do not infer a moon's surface from its parent planet or an ice-like texture.
const giants = new Set(['jupiter', 'saturn', 'uranus', 'neptune']);
export function orbitOnly(target) {
  const body = target?.body ?? target;
  if (!body) return false;
  if (target.isStar || body.isStar || body.landable === false || target.landable === false) return true;
  if (target.isMoon || body.isMoon) return false;
  return giants.has(body.id) || ['gas-giant','ice-giant','气态巨行星','冰巨行星'].includes(body.kind ?? target.kind);
}

export function canSoundJupiter(target) {
  const body = target?.body ?? target;
  return body?.id === 'jupiter' && !body.isMoon && !body.isStar && !target.isMoon && !target.isStar
    && (target.systemId ?? body.systemId ?? 'sol') === 'sol';
}

export function orbitControlHint(target) {
  if (canSoundJupiter(target)) return 'L 甲烷观测 · X 返回';
  return orbitOnly(target) ? '仅近轨观测 · X 返回' : 'L 降落地表 · X 返回观测';
}

// Only the primary planet can be sampled; an orbiting moon's distant
// Jupiter parent happens to share the same material factory.
export function instrumentBand(scene) {
  const primary = scene?.view === 'orbit' && scene.data?.grandOrbit?.primary;
  return primary?.name === 'grand-orbit-primary:jupiter'
    ? primary.material?.uniforms?.uJovianBand ?? null : null;
}

export const channelLabels = Object.freeze([
  '甲烷模拟 · 727 nm',
  '727 nm · 切至 890 nm',
  '890 nm · 返回可见光',
]);
export const channelNotes = Object.freeze([
  '木星 · 已返回可见光模拟',
  '木星 · 727 nm 模拟：较深的云层仍有细节',
  '木星 · 890 nm 模拟：高云偏亮，低云受甲烷吸收变暗',
]);
