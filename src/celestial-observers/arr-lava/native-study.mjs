const system = 'arrakis-dune';
const target = 'arr-lava';

// Only the currently running Explore showcase for this exact catalog body.
// The autoflight arrival path used by the original fixture is not this route.
export function nativeStudyActive(scene) {
  const dive = scene?.wonderDive;
  return scene?.currentSystemId === system && scene.lockedWonderId === target &&
    scene.warpState === 'idle' && !scene.telescopeTarget &&
    dive?.active === true && dive.systemId === system && dive.bodyId === target &&
    dive.mode === 'body:' + target &&
    Array.isArray(scene.wonderMeshes) && scene.wonderMeshes.some(item =>
      item?.spec?.id === target && item.spec.planetType === 'lava' && item.mesh?.isObject3D);
}

export function createNativeStudyLauncher(mount) {
  // A second click does not open another WebGL context or replace the exit owner.
  const live = new WeakMap();
  return function openNativeStudy({doc, scene, trigger, onExit} = {}) {
    if (!doc?.body || !nativeStudyActive(scene)) return null;
    const originalDive = scene.wonderDive;
    const prior = live.get(doc);
    if (prior) {
      if (prior.dive === originalDive && prior.scene === scene) return prior.handle;
      prior.handle.close();
      // A close callback may synchronously enter a fresh scope.
      const replacement = live.get(doc);
      if (replacement) return replacement.scene === scene && replacement.dive === originalDive ? replacement.handle : null;
    }
    if (scene.wonderDive !== originalDive || !nativeStudyActive(scene)) return null;
    let mounted, closed = false;
    function finish(notify) {
      if (closed) return;
      closed = true;
      if (live.get(doc)?.handle === handle) live.delete(doc);
      try {
        mounted?.remove();
      } finally {
        if (notify) {
          try {
            // Let the game own focus when this route has already been torn down.
            if (scene.wonderDive === originalDive && nativeStudyActive(scene) &&
                trigger?.isConnected && trigger.ownerDocument === doc) {
              trigger.focus?.({preventScroll:true});
            }
          } finally {
            onExit?.();
          }
        }
      }
    }
    const handle = Object.freeze({close: () => finish(true)});
    live.set(doc, {scene, dive:originalDive, handle});
    try {
      mounted=mount(doc,handle.close);
      if (closed) mounted.remove();
      else mounted.open();
    } catch (error) {
      finish(false);
      throw error;
    }
    return closed ? null : handle;
  };
}

