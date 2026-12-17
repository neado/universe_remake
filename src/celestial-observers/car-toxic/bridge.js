import {mountCarToxic} from './index.js';

const system = 'carina-pillars';
const target = 'car-toxic';
export function isCarToxic(systemId, id) {
  return systemId === system && id === target;
}
export function isCarToxicDive(scene) {
  const dive = scene.wonderDive;
  return !!dive?.active && isCarToxic(scene.currentSystemId, scene.lockedWonderId)
    && isCarToxic(dive.systemId, dive.bodyId);
}

// The host owns the approach. The guide gets a separate action; the original
// row keeps its normal flight behavior. Never redirect a camera or navigation.
export function createCarToxicBridge(scene, resetFlight) {
  let open = null, floating = null;
  const valid = entry => scene.currentSystemId === system && entry.isConnected &&
    (entry.dataset.carToxicEntry === 'guide' || isCarToxicDive(scene));
  function leave() {
    if (!open) return;
    const {entry, dialog, observer} = open;
    open = null;
    observer?.dispose();
    dialog.close();
    dialog.remove();
    resetFlight();
    if (valid(entry)) entry.focus({preventScroll:true});
  }
  function enter(entry) {
    if (open || !valid(entry)) return;
    resetFlight();
    const dialog = document.createElement('dialog');
    dialog.dataset.carToxic = entry.dataset.carToxicEntry;
    dialog.setAttribute('aria-label', '琥珀毒雾外行星 · 云迹测风');
    dialog.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;margin:0;padding:0;border:none;overflow:hidden;background:#050a13;';
    const ribbon = document.createElement('div');
    ribbon.style.cssText = 'height:30px;color:#a3cbce;font:12px/30px sans-serif;background:#10202a;padding:0 3.2%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    ribbon.textContent = 'ATLAS  /  船底座  /  琥珀毒雾外行星     ·     退出返回' +
      (dialog.dataset.carToxic === 'guide' ? '导览' : '滑翔');
    const panel = document.createElement('div');
    panel.style.height = 'calc(100% - 30px)';
    dialog.append(ribbon, panel);
    document.body.append(dialog);
    open = {entry, dialog};
    dialog.addEventListener('cancel', e => { e.preventDefault(); leave(); });
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.addEventListener('keyup', e => e.stopPropagation());
    try {
      dialog.showModal();
      open.observer = mountCarToxic(panel, {onExit:leave});
    } catch (error) {
      leave();
      throw error;
    }
  }
  function button(where) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.carToxicEntry = where;
    btn.setAttribute('aria-haspopup','dialog');
    btn.textContent = '琥珀毒雾 · 云迹测风';
    btn.style.cssText = 'cursor:pointer;border:1px solid #efc07799;border-radius:10px;color:#ffe3ae;background:#271e17f5;font:bold 14px/1.5 sans-serif;padding:10px 16px;min-height:44px;flex-shrink:0;' +
      (where === 'guide' ? 'width:100%;' : 'position:fixed;right:16px;top:max(84px,12vh);z-index:70;');
    btn.addEventListener('click', () => enter(btn));
    return btn;
  }
  // Register before bindAtlasSession's capturing shortcut. Normal controls and
  // Esc are delivered to the dialog, not to the ship behind it.
  window.addEventListener('keydown', e => {
    if (open && e.shiftKey && e.code === 'KeyJ') {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  return {
    addGuideEntry(list, systemId, itemId) {
      if (isCarToxic(systemId, itemId)) list.append(button('guide'));
    },
    sync(hudHidden) {
      if (open && !valid(open.entry)) leave();
      if (open) {
        // Drain delta without advancing the flight animation's elapsed time.
        const clock = scene.clock;
        if (clock?.running) {
          const elapsed = clock.elapsedTime;
          clock.getDelta();
          clock.elapsedTime = elapsed;
        }
        return true;
      }
      if (!hudHidden && isCarToxicDive(scene)) {
        if (!floating) {
          floating = button('dive');
          document.body.append(floating);
        }
      } else if (floating) {
        floating.remove();
        floating = null;
      }
      return false;
    }
  };
}
