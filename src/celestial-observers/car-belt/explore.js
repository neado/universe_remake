import { mountCarBelt, route, targetId } from './index.js';

export const isBeltEntry = (system, item) =>
  system === 'carina-pillars' && item.id === targetId && item.category === 'phenomena';

export function bindCarBeltGuide(scene, resetFlightInput) {
  let dialog = null;
  // Registered before the session handler (window capture). Other keys are
  // handled inside the shadow root, including Esc for the nested help panel.
  window.addEventListener('keydown', e => {
    if (dialog && e.shiftKey && e.code === 'KeyJ') {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  function append(list, system, item) {
    if (!isBeltEntry(system, item)) return;
    const launch = document.createElement('button');
    launch.type = 'button';
    launch.dataset.survey = route;
    launch.textContent = '船底座主带 · 双站测距';
    launch.setAttribute('aria-haspopup','dialog');
    launch.style.cssText = 'width:100%;padding:10px;color:#b7fff4;background:#123143;border:1px solid #73ced0;border-radius:8px;cursor:pointer;font-weight:600';
    list.append(launch);
    launch.onclick = () => {
      if (dialog || !isBeltEntry(scene.getStatus().systemId,item)) return;
      resetFlightInput();
      dialog = document.createElement('dialog');
      dialog.setAttribute('aria-label',launch.textContent);
      dialog.dataset.surveyPanel = route;
      dialog.style.cssText = 'padding:0;width:min(1202px,94vw);height:min(782px,92dvh);max-width:100vw;max-height:100dvh;background:#070c14;border:1px solid #588d9d;overflow:hidden;box-sizing:border-box';
      document.body.append(dialog);
      let observer;
      function close() {
        if (!dialog) return;
        observer?.dispose();
        dialog.close();
        dialog.remove();
        dialog = null;
        resetFlightInput();
        if (launch.isConnected) launch.focus({preventScroll:true});
      }
      dialog.oncancel = e => { e.preventDefault(); close(); };
      dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
      dialog.onwheel = e => e.stopPropagation();
      try {
        dialog.showModal();
        observer = mountCarBelt(dialog, {onExit:close});
      } catch (error) {
        close();
        throw error;
      }
    };
  }
  return { append, paused: () => dialog !== null };
}
