/**
 * ATLAS DRIFT · 通用 Three.js 资源安全回收工具（零 DOM 依赖）
 *
 * 替代散落在 `src/scene/`、`src/explore/` 与 `src/celestial-observers/` 中
 * 的 39 份重复 `dispose*()` 清理辅助函数。
 */

const TEXTURE_SLOTS = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap',
  'aoMap', 'alphaMap', 'bumpMap', 'displacementMap', 'envMap',
  'lightMap', 'specularMap', 'clearcoatMap', 'clearcoatRoughnessMap',
];

/** 安全释放单个材质及其常见贴图槽；可选 retireMaterial 回调避免打断并行编译队列 */
export function disposeMaterial(material, { retireMaterial, disposeTextures = true } = {}) {
  if (!material) return;
  const list = Array.isArray(material) ? material : [material];
  for (const mat of list) {
    if (!mat) continue;
    if (disposeTextures) {
      for (const slot of TEXTURE_SLOTS) {
        if (mat[slot]?.isTexture) mat[slot].dispose();
      }
      if (mat.uniforms) {
        for (const u of Object.values(mat.uniforms)) {
          if (u?.value?.isTexture && u.value.userData?.shared !== true) {
            u.value.dispose();
          }
        }
      }
    }
    if (typeof retireMaterial === 'function') retireMaterial(mat);
    else if (typeof mat.dispose === 'function') mat.dispose();
  }
}

/** 递归安全释放 Object3D / 数组 / 材质 / 几何体 / 纹理 */
export function disposeResource(target, options = {}) {
  if (!target) return;
  if (Array.isArray(target)) {
    for (const item of target) disposeResource(item, options);
    return;
  }
  if (target.isTexture) {
    if (target.userData?.shared !== true) target.dispose();
    return;
  }
  if (target.isBufferGeometry) {
    target.dispose();
    return;
  }
  if (target.isMaterial) {
    disposeMaterial(target, options);
    return;
  }
  if (typeof target.traverse === 'function') {
    const disposedMats = new Set();
    const disposedGeos = new Set();
    target.traverse((obj) => {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose?.();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || disposedMats.has(mat)) continue;
          disposedMats.add(mat);
          disposeMaterial(mat, options);
        }
      }
    });
    return;
  }
  if (typeof target.dispose === 'function') {
    target.dispose();
  }
}
