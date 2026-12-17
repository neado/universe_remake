// Host adapter for the original Vela observing instrument. This is not the
// flight renderer: the instrument owns its projection and the host owns
// launch, route transitions, and returning focus to the game.
import { openVelaComet } from './index.mjs';
import { target } from './survey.mjs';

const sessions = new WeakMap();

function activeVelaDive(scene) {
  const { systemId, targetId } = target;
  const dive = scene?.wonderDive;
  if (scene?.currentSystemId !== systemId || scene.warpState !== 'idle' ||
    scene.telescopeTarget || !dive?.active || dive.systemId !== systemId ||
    dive.bodyId !== targetId || dive.mode !== 'body:' + targetId) return null;

  const comet = scene.wonderMeshes?.find(({ spec }) => spec?.id === targetId && spec.isComet === true);
  return comet?.mesh?.isObject3D ? dive : null;
}

export function openNativeStudy({ doc, scene, trigger, onExit } = {}) {
  if (!doc?.body || !doc.defaultView || (trigger?.ownerDocument && trigger.ownerDocument !== doc)) return null;
  const dive = activeVelaDive(scene);
  if (!dive) return null;

  const current = sessions.get(doc);
  if (current?.scene === scene && current.dive === dive) return current.handle;
  current?.handle.close('route');

  let observer;
  let ended = false;
  const handle = Object.freeze({
    close(reason = 'route') {
      if (!ended) observer?.close(reason);
    },
  });
  function finish(reason) {
    if (ended) return;
    ended = true;
    if (sessions.get(doc)?.handle === handle) sessions.delete(doc);
    onExit?.(reason);
  }
  observer = openVelaComet({ ...target, doc, nativeStudy: true, onExit: finish });
  if (!observer || ended) return null;
  sessions.set(doc, { scene, dive, handle });
  return handle;
}
