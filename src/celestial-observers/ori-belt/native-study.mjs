import { ID, ROUTE, matches } from './survey.js';

function owner(scene) {
  if (!matches(scene) || scene.warpState !== 'idle' || scene.telescopeTarget) return null;
  return scene.wonderMeshes?.find(({ spec, mesh }) =>
    spec?.id === ID && mesh?.isObject3D && mesh.userData.rockInst?.isInstancedMesh
      && mesh.userData.rockInst.parent === mesh && mesh.userData.rockInst.count === spec.count);
}

// The inspector owns the WebGL view and its controls; this adapter only binds
// it to one exact flight, focus and teardown. No access to the main renderer.
export function createNativeStudyOpener(inspect, css) {
  const sessions = new WeakMap();
  return function openNativeStudy({ doc, scene, trigger, onExit, resetInput } = {}) {
    if (!(doc?.defaultView && doc.body && doc.head) || sessions.has(doc)
        || doc.getElementById('ori-belt-view')) return null;
    const item = owner(scene);
    if (!item) return null;
    const flight = scene.wonderDive;
    const previousFocus = trigger?.ownerDocument === doc ? trigger : doc.activeElement;
    const previousPause = flight.paused;
    const sheet = doc.createElement('style');
    sheet.dataset.oriBeltNativeStudy = '';
    sheet.textContent = css;

    function inSameFlight() {
      return scene.wonderDive === flight && owner(scene) === item;
    }
    function refocus() {
      if (previousFocus?.isConnected && !previousFocus.closest('[hidden], [inert]'))
        previousFocus.focus({ preventScroll: true });
    }
    let closed = false, view = null;
    function close({ restoreFocus = true } = {}) {
      if (closed) return false;
      closed = true;
      sessions.delete(doc);
      try {
        view?.dispose();
      } finally {
        sheet.remove();
        // A stopped or replaced flight owns its own pause reset.
        if (inSameFlight()) {
          flight.paused = previousPause;
          if (restoreFocus) refocus();
        }
        try { resetInput?.(); } finally { if (view) onExit?.(); }
      }
      return true;
    }
    const study = {
      route: ROUTE,
      kind: 'native-instrument',
      close,
      sync() {
        if (closed) return false;
        if (!inSameFlight()) { close({ restoreFocus: false }); return false; }
        return true;
      },
      isOpen: () => !closed,
      getReadout: () => closed ? null : view?.probe() ?? null,
    };
    // Reserve locally before the synchronous modal constructor runs so that
    // focus listeners can't open another study for this same document.
    sessions.set(doc, study);
    try {
      flight.paused = true;
      resetInput?.();
      doc.head.append(sheet);
      view = inspect(doc, () => close(), { native: true });
      // Opening the dialog moves focus. A caller may close or change route
      // from a focus event while the inspector constructor is still running.
      if (closed) { view.dispose(); return null; }
      if (!study.sync()) return null;
      return study;
    } catch (error) {
      close();
      throw error;
    }
  };
}
