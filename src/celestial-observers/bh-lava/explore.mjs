import { mountObserver, observerId } from './index.mjs';

const system = 'gargantua-bh';
const sessions = new WeakMap();

export function isLavaTour(scene) {
  const d = scene.wonderDive;
  return scene.currentSystemId === system && scene.warpState === 'idle'
    && d?.active === true && d.systemId === system && d.bodyId === observerId
    && scene.wonderMeshes.some(({spec}) => spec.id === observerId && spec.planetType === 'lava');
}

// Both the G shortcut and the ordinary tour lead to the same live instrument.
// Do not set camera/target via a test API, or replace the stock warp action.
export function lavaShortcut(doc, systemId, id, scene, clearInput, closeGuide) {
  if (systemId !== system || id !== observerId) return null;
  const launch = doc.createElement('button');
  launch.type = 'button';
  launch.className = 'kepler-observe';
  launch.dataset.lavaGuide = observerId;
  launch.textContent = '抵近并观测 · 双波段热测';
  launch.addEventListener('click', () => {
    if (scene.currentSystemId !== system || scene.startBodyShowcase(id)?.id !== id) return;
    closeGuide();
    syncLavaTour(doc, scene, clearInput)?.open();
  });
  return launch;
}

export function syncLavaTour(doc, scene, clearInput) {
  const previous = sessions.get(scene);
  const dive = scene.wonderDive;
  const valid = isLavaTour(scene);
  if (valid && previous?.dive === dive) return previous;
  previous?.dispose();
  if (!valid) return;

  const button = doc.createElement('button');
  button.type = 'button';
  button.dataset.lavaTour = observerId;
  button.textContent = '穆斯塔法裂壳星 · 双波段热测';
  button.style.cssText = 'position:fixed;right:3vw;top:12vh;z-index:45;padding:12px 18px;'+
    'background:#311c13ed;border:1px solid #f79d65;color:#ffe5bd;border-radius:10px;cursor:pointer';
  button.addEventListener('click', open);
  doc.body.append(button);

  let modal, instrument, paused;
  function close() {
    if (!modal) return;
    instrument?.destroy();
    modal.close();
    modal.remove();
    modal = instrument = null;
    clearInput();
    if (scene.wonderDive === dive && isLavaTour(scene)) {
      dive.paused = paused;
      button.focus({preventScroll:true});
    }
  }
  function open() {
    if (modal || scene.wonderDive !== dive || !isLavaTour(scene)) return;
    paused = dive.paused;
    dive.paused = true;
    clearInput();
    modal = doc.createElement('dialog');
    modal.setAttribute('aria-label', '穆斯塔法裂壳星 · 双波段热测');
    modal.dataset.lavaInstrument = observerId;
    modal.style.cssText = 'margin:auto;width:96vw;height:94dvh;box-sizing:border-box;'+
      'max-width:none;max-height:none;background:#070b12;padding:0;border:1px solid #774933;overflow:hidden';
    modal.addEventListener('cancel', e => {e.preventDefault();close();});
    for (const type of ['keydown','keyup','pointerdown','pointermove','wheel']) {
      modal.addEventListener(type, e => e.stopPropagation());
    }
    doc.body.append(modal);
    try {
      modal.showModal();
      instrument = mountObserver(modal, {onExit:close});
    } catch (error) {
      close();
      throw error;
    }
  }
  function dispose() {
    const restore = !!modal || doc.activeElement === button;
    close();
    button.remove();
    sessions.delete(scene);
    if (restore && !scene.wonderDive?.active && scene.currentSystemId === system)
      doc.getElementById('btn-colony')?.focus({preventScroll:true});
  }
  const session = {dive,open,dispose};
  sessions.set(scene,session);
  return session;
}
