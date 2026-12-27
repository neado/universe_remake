import './combat.css';
import { terrainHeight } from '../world-data.js';
import { ExpeditionAudio } from '../audio-feedback.js';
import { CombatSimulation } from './combat-sim.js';
import { CombatScene } from './combat-scene.js';
import { CombatHUD } from './combat-hud.js';
import { installHudPreference } from '../ui/hud-preference.js';
import {
  createCombatLedgerBridge,
  resolveCombatNavigationLinks,
} from './combat-ledger-bridge.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const appEl = document.getElementById('combat-app');
const canvas = document.getElementById('combat-scene');
canvas.tabIndex = 0;

const sim = new CombatSimulation({ seed: 'ATLAS-7:mars', terrainHeight, initialTheater: 'surface' });
const scene = new CombatScene(canvas, 'ATLAS-7:mars');
const hud = new CombatHUD(appEl);
const audio = new ExpeditionAudio();
const ledgerBridge = createCombatLedgerBridge();
let navLinks = resolveCombatNavigationLinks({
  href: window.location.href,
  protocol: window.location.protocol,
  hash: window.location.hash,
  referrer: document.referrer,
});

function refreshLedgerUi() {
  hud.renderLedgerSummary(ledgerBridge.getSummary(), navLinks);
}

refreshLedgerUi();
window.addEventListener('hashchange', () => {
  navLinks = resolveCombatNavigationLinks({
    href: window.location.href,
    protocol: window.location.protocol,
    hash: window.location.hash,
    referrer: document.referrer,
  });
  refreshLedgerUi();
});

const held = new Set();
const damagePops = [];
let cameraMode = 'third';
let paused = false;
let helpOpen = false;
let soundEnabled = false;
let hudHidden = false;
let sensitivity = 1.0;

function setHudHidden(next) {
  hudHidden = Boolean(next);
  appEl?.classList.toggle('hud-hidden', hudHidden);
  const hideBtn = document.getElementById('combat-hud-hide');
  const restoreBtn = document.getElementById('combat-hud-restore');
  if (hideBtn) hideBtn.setAttribute('aria-pressed', String(hudHidden));
  if (restoreBtn) restoreBtn.hidden = !hudHidden;
}
installHudPreference({ isHidden: () => hudHidden, setHidden: setHudHidden });
let pointer = null;
let pointerLocked = false;
let firingHeld = false;
let rightMouseHeld = false;
let prevTime = 0;

function refreshHangar() {
  hud.renderHangar(scene.getAssetReport(), scene.inspectorSlot || 'eva');
}

scene.initAssetsFromManifest().then(() => {
  refreshHangar();
}).catch(() => {});

function addPop(wx, wy, wz, text, { crit = false, dodge = false } = {}) {
  damagePops.push({ wx, wy, wz, text, crit, dodge, age: 0, duration: 0.9 });
  if (damagePops.length > 12) damagePops.shift();
}

function currentAimRay() {
  return scene.getAimRay(window.innerWidth / 2, window.innerHeight / 2);
}

function handleFire() {
  if (paused) return;
  let ray = currentAimRay();
  if (ray && sim.theater === 'surface' && cameraMode === 'third') {
    const muzzle = scene.getSurfaceMuzzleOrigin(sim.snapshot());
    if (muzzle && ray.aimPoint) {
      ray = {
        ...ray,
        origin: muzzle,
        direction: {
          x: ray.aimPoint.x - muzzle.x,
          y: ray.aimPoint.y - muzzle.y,
          z: ray.aimPoint.z - muzzle.z,
        },
      };
    }
  }
  const res = sim.fire(ray);
  if (res.fired) {
    audio.play('laser');
  } else if (res.reason === 'empty') {
    hud.toast('电容耗尽，按 R 更换弹匣或按 Z 切枪', 'warning');
  } else if (res.reason === 'overheated') {
    hud.toast('机翼散热板过热！按 R 主动排热或等待冷却', 'warning');
  }
}

function handleSwitchWeapon(targetId = null) {
  const next = sim.switchWeapon(targetId);
  audio.play('ui');
  const snap = sim.snapshot();
  hud.toast(`已切换武器：${snap.weapon.name}`, 'info');
  return next;
}

function handleDashOrRoll() {
  if (sim.theater === 'orbit') {
    if (sim.triggerBarrelRoll()) {
      audio.play('warp');
      hud.toast('离子矢量翻滚 · 解除追踪锁定', 'info');
    }
    return;
  }
  const mx = ((held.has('KeyD') || held.has('ArrowRight')) ? 1 : 0) - ((held.has('KeyA') || held.has('ArrowLeft')) ? 1 : 0);
  const mz = ((held.has('KeyS') || held.has('ArrowDown')) ? 1 : 0) - ((held.has('KeyW') || held.has('ArrowUp')) ? 1 : 0);
  if (mx === 0 && mz === 0) return;
  const fx = -Math.sin(sim.player.yaw);
  const fz = -Math.cos(sim.player.yaw);
  const rx = Math.cos(sim.player.yaw);
  const rz = -Math.sin(sim.player.yaw);
  if (sim.triggerDash(rx * mx + fx * -mz, rz * mx + fz * -mz)) {
    audio.play('jetpack');
    hud.toast('磁力靴底机动闪避！', 'info');
  }
}

function handleAbility(name) {
  if (paused) return;
  switch (name) {
    case 'scanner':
      if (sim.theater === 'orbit') {
        const ray = currentAimRay();
        sim.updateSensorLock(0.5, true, ray?.origin, ray?.direction);
        const launched = sim.fireMissiles();
        if (launched > 0) {
          audio.play('scan');
          hud.toast(`背鳍雷达齐射 ${launched} 枚追踪微导弹`, 'info');
        }
      } else if (sim.triggerScanner()) {
        audio.play('scan');
        hud.toast('胸甲地形仪扫描脉冲 · 弱点暴露 +25% 暴击', 'info');
      }
      break;
    case 'cartridge':
      if (sim.useAirCartridge()) {
        audio.play('collect');
        hud.toast(`启用背囊维生气罐 · 剩余 ${sim.snapshot().player.airCartridges}/3`, 'info');
      } else {
        hud.toast('维生气罐冷却中或已耗尽', 'warning');
      }
      break;
    case 'dash':
    case 'roll':
      if (sim.theater === 'orbit') handleDashOrRoll();
      else {
        const mx = ((held.has('KeyD') || held.has('ArrowRight')) ? 1 : 0) - ((held.has('KeyA') || held.has('ArrowLeft')) ? 1 : 0);
        const mz = ((held.has('KeyS') || held.has('ArrowDown')) ? 1 : 0) - ((held.has('KeyW') || held.has('ArrowUp')) ? 1 : 0);
        const fx = -Math.sin(sim.player.yaw);
        const fz = -Math.cos(sim.player.yaw);
        const rx = Math.cos(sim.player.yaw);
        const rz = -Math.sin(sim.player.yaw);
        const dx = (mx === 0 && mz === 0) ? -rx : (rx * mx + fx * -mz);
        const dz = (mx === 0 && mz === 0) ? -rz : (rz * mx + fz * -mz);
        if (sim.triggerDash(dx, dz)) audio.play('jetpack');
      }
      break;
    case 'emp':
      if (sim.triggerEmp()) {
        audio.play('scan');
        hud.toast('EMP 电磁震波脉冲释放 · 瘫痪并拦截弹幕', 'info');
      }
      break;
    case 'turret':
      if (sim.deployTurret()) {
        audio.play('interact');
        hud.toast(`部署宙斯盾磁轨炮塔 (${sim.turrets.length}/2)`, 'info');
      }
      break;
    case 'cas': {
      const ray = currentAimRay();
      if (sim.triggerCasFlyby(ray?.targetPoint ?? null)) {
        audio.play('orbital_strike');
        hud.toast('EX-27 ORION 低空通场火力支援已呼入！', 'info');
      }
      break;
    }
    case 'lock': {
      const ray = currentAimRay();
      sim.updateSensorLock(0.5, true, ray?.origin, ray?.direction);
      const count = sim.fireMissiles();
      if (count > 0) audio.play('scan');
      break;
    }
    case 'purge':
      if (sim.triggerRadiatorPurge()) {
        audio.play('scan');
        hud.toast('机翼辐射散热板主动排热！', 'info');
      }
      break;
    case 'next-wave': {
      const w = sim.spawnNextWave();
      audio.play('scan');
      hud.toast(`第 ${w} 波敌方编队已接入战场`, 'warning');
      break;
    }
  }
}

function releaseAllInputs() {
  held.clear();
  firingHeld = false;
  rightMouseHeld = false;
  pointer = null;
  sim.setAnchored(false);
  document.querySelectorAll('.touch-dpad button.is-pressed').forEach((btn) => {
    btn.classList.remove('is-pressed');
  });
}

function toggleTheater(next) {
  const target = next ?? (sim.theater === 'surface' ? 'orbit' : 'surface');
  releaseAllInputs();
  sim.setTheater(target);
  scene.ensureTheater(target);
  damagePops.length = 0;
  canvas.focus({ preventScroll: true });
  refreshLedgerUi();
  hud.toast(target === 'orbit' ? 'EX-27 ORION 轨道空战已就绪' : 'EVA 战斗探测服地表战场已就绪', 'info');
}

function setPaused(nextPaused) {
  paused = Boolean(nextPaused);
  if (!paused) helpOpen = false;
  releaseAllInputs();
  prevTime = 0;
  refreshLedgerUi();
}

function processEvents(events, snapshot = null) {
  scene.notifyEvents(events);
  const currentSnap = snapshot ?? sim.snapshot();
  const settlements = ledgerBridge.handleSimEvents(events, currentSnap);
  let shouldRefreshLedger = settlements.length > 0;
  for (const ev of events) {
    if (ev.type === 'enemy-hit') {
      hud.pulseCrosshair(ev.crit ? 'kill' : 'hit');
      audio.play('hit');
      addPop(ev.x, ev.y + 1.0, ev.z, ev.crit ? `弱点暴击 -${ev.totalDamage}!` : `-${ev.totalDamage}`, { crit: ev.crit });
      if (ev.shieldBroken) hud.feed('护盾击破!', 'crit');
      else if (ev.crit) hud.feed('弱点命中!', 'crit');
    } else if (ev.type === 'enemy-destroyed') {
      hud.pulseCrosshair('kill');
      audio.play('destroy');
      addPop(ev.x, ev.y + 1.4, ev.z, `${ev.label} 击毁 +${ev.score}`, { crit: true });
      shouldRefreshLedger = true;
    } else if (ev.type === 'player-hit') {
      hud.flashDamage();
      audio.play('hit');
    } else if (ev.type === 'player-dodge') {
      hud.feed('极限闪避 +25', 'dodge');
      const p = sim.player;
      addPop(p.x, (sim.theater === 'orbit' ? p.orbitY : p.y) + 2.0, p.z, '闪避 +25!', { dodge: true });
    } else if (ev.type === 'projectile-intercepted') {
      addPop(ev.x, ev.y + 0.6, ev.z, '拦截!', { dodge: true });
    } else if (ev.type === 'wave-cleared') {
      const win = settlements.find((s) => s.outcome === 'victory');
      if (win?.saveFailed) {
        hud.toast(`第 ${ev.wave} 波肃清 · 本地写盘受限，请按 Esc 重试保存`, 'warning');
      }
    } else if (ev.type === 'radiator-overheat') {
      hud.toast('机翼散热过载 · 按 R 紧急排热！', 'warning');
    } else if (ev.type === 'reload-complete') {
      hud.toast(`装填完成 · ${ev.loaded} 发`, 'info');
    }
  }
  if (shouldRefreshLedger) refreshLedgerUi();
}

function frame(now) {
  const dt = prevTime ? Math.min(0.05, (now - prevTime) / 1000) : 0;
  prevTime = now;

  if (!paused && !scene.inspectorSlot && dt > 0) {
    const moveX = ((held.has('KeyD') || held.has('ArrowRight')) ? 1 : 0) - ((held.has('KeyA') || held.has('ArrowLeft')) ? 1 : 0);
    const moveZ = ((held.has('KeyS') || held.has('ArrowDown')) ? 1 : 0) - ((held.has('KeyW') || held.has('ArrowUp')) ? 1 : 0);
    const throttle = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0);
    const turn = ((held.has('KeyA') || held.has('ArrowLeft')) ? 1 : 0) - ((held.has('KeyD') || held.has('ArrowRight')) ? 1 : 0);
    const pitchInput = (held.has('ArrowUp') ? 1 : 0) - (held.has('ArrowDown') ? 1 : 0);

    // Magnetic Anchor when holding Ctrl while aiming or stationary on surface
    const ctrlHeld = held.has('ControlLeft') || held.has('ControlRight');
    sim.setAnchored(sim.theater === 'surface' && ctrlHeld && ((moveX === 0 && moveZ === 0) || rightMouseHeld));

    if (sim.theater === 'orbit') {
      const ray = currentAimRay();
      const qHeld = held.has('KeyQ');
      sim.updateSensorLock(dt, rightMouseHeld || qHeld, ray?.origin, ray?.direction);
    }

    const { events, snapshot: stepSnap } = sim.step(dt, {
      moveX,
      moveZ,
      sprint: held.has('ShiftLeft') || held.has('ShiftRight'),
      jetpack: sim.theater === 'surface' && held.has('Space'),
      aiming: sim.theater === 'surface' && rightMouseHeld,
      throttle,
      turn,
      pitchInput,
      boost: held.has('ShiftLeft') || held.has('ShiftRight'),
    });

    if (firingHeld || held.has('KeyF') || (sim.theater === 'orbit' && held.has('Space'))) {
      handleFire();
    }

    processEvents(events, stepSnap);
  }

  for (let i = damagePops.length - 1; i >= 0; i -= 1) {
    damagePops[i].age += paused ? 0 : dt;
    if (damagePops[i].age >= damagePops[i].duration) damagePops.splice(i, 1);
  }

  const snap = sim.snapshot();
  scene.sync(snap, paused ? 0 : dt);
  const overlays = scene.getProjectedOverlays(snap, damagePops);
  hud.update(snap, overlays, {
    cameraMode,
    paused,
    helpOpen,
    sound: soundEnabled,
    inspectorSlot: scene.inspectorSlot,
  });

  requestAnimationFrame(frame);
}

function openHangar(slot = 'eva') {
  if (pointerLocked) document.exitPointerLock?.();
  paused = false;
  helpOpen = false;
  releaseAllInputs();
  scene.enterInspector(slot);
  refreshHangar();
}

function closeHangar() {
  scene.exitInspector();
  refreshHangar();
  canvas.focus({ preventScroll: true });
}

// Event Listeners
document.addEventListener('click', (event) => {
  const clickedBtn = event.target instanceof HTMLElement ? event.target.closest('button') : null;
  if (clickedBtn) clickedBtn.blur();
  const thBtn = event.target.closest('[data-theater]');
  if (thBtn) {
    if (scene.inspectorSlot) closeHangar();
    toggleTheater(thBtn.dataset.theater);
    return;
  }

  const inspBtn = event.target.closest('[data-inspect-slot]');
  if (inspBtn) {
    openHangar(inspBtn.dataset.inspectSlot);
    return;
  }

  const presetBtn = event.target.closest('[data-preset]');
  if (presetBtn) {
    scene.setInspectorPreset(presetBtn.dataset.preset);
    return;
  }

  const yawBtn = event.target.closest('[data-yaw-slot]');
  if (yawBtn) {
    scene.setAssetTuning(yawBtn.dataset.yawSlot, { yawDeg: Number(yawBtn.dataset.yaw) });
    return;
  }

  const abBtn = event.target.closest('[data-ability]');
  if (abBtn) { handleAbility(abBtn.dataset.ability); return; }

  const actBtn = event.target.closest('[data-combat-action]');
  if (!actBtn) return;
  const action = actBtn.dataset.combatAction;
  switch (action) {
    case 'hangar':
      if (scene.inspectorSlot) closeHangar();
      else openHangar(sim.theater === 'orbit' ? 'ex27' : 'eva');
      break;
    case 'close-hangar':
      closeHangar();
      break;
    case 'camera':
      cameraMode = scene.setCameraMode(cameraMode === 'first' ? 'third' : 'first');
      hud.toast(cameraMode === 'first' ? '已切换至第一人称/座舱视角' : '已切换至第三人称战术视角', 'info');
      break;
    case 'sound':
      soundEnabled = audio.setEnabled(!soundEnabled);
      if (soundEnabled) audio.play('ui');
      break;
    case 'help':
      helpOpen = !helpOpen;
      if (helpOpen) setPaused(true);
      break;
    case 'close-help':
      helpOpen = false;
      setPaused(false);
      break;
    case 'settings':
      helpOpen = false;
      setPaused(!paused);
      break;
    case 'close-settings':
      setPaused(false);
      break;
    case 'restart-wave':
      sim.waves[sim.theater] = Math.max(0, sim.waves[sim.theater] - 1);
      sim.spawnNextWave();
      setPaused(false);
      break;
    case 'switch-weapon':
      handleSwitchWeapon();
      break;
    case 'cartridge':
      handleAbility('cartridge');
      break;
    case 'next-wave':
      handleAbility('next-wave');
      break;
    case 'toggle-hud':
      setHudHidden(!hudHidden);
      break;
    case 'settle-retreat': {
      const res = ledgerBridge.settleRetreat(sim.snapshot());
      refreshLedgerUi();
      if (res.settled) {
        audio.play('collect');
        hud.toast(
          res.saveFailed
            ? `撤离战利品已记入内存 · 本地写盘受限，请重试保存`
            : `已归档撤离战利品：${res.rewardText}`,
          res.saveFailed ? 'warning' : 'info',
        );
      } else {
        hud.toast('当前波次暂无可回收的未结算击破', 'info');
      }
      break;
    }
    case 'retry-save': {
      const { ok } = ledgerBridge.retrySave();
      refreshLedgerUi();
      if (ok) {
        audio.play('collect');
        hud.toast('远征总账本地保存已恢复', 'info');
      } else {
        hud.toast('本地存储仍不可用，数据暂存于当前页面内存', 'warning');
      }
      break;
    }
  }
});

document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return;
  if (event.code === 'Escape') {
    event.preventDefault();
    if (pointerLocked) document.exitPointerLock?.();
    if (helpOpen) { helpOpen = false; setPaused(false); }
    else setPaused(!paused);
    return;
  }
  if (paused) return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  if (event.repeat && ['KeyQ', 'KeyT', 'KeyC', 'KeyB', 'KeyG', 'KeyN', 'KeyZ', 'KeyV', 'KeyR', 'Tab'].includes(event.code)) return;

  held.add(event.code);

  switch (event.code) {
    case 'KeyM':
      if (scene.inspectorSlot) closeHangar();
      else openHangar(sim.theater === 'orbit' ? 'ex27' : 'eva');
      break;
    case 'Tab': toggleTheater(); break;
    case 'KeyV':
      cameraMode = scene.setCameraMode(cameraMode === 'first' ? 'third' : 'first');
      break;
    case 'KeyU':
      setHudHidden(!hudHidden);
      break;
    case 'KeyZ': handleSwitchWeapon(); break;
    case 'KeyR':
      if (sim.reload()) audio.play('ui');
      break;
    case 'KeyQ':
      if (sim.theater === 'surface') handleAbility('scanner');
      break;
    case 'KeyT': handleAbility('cartridge'); break;
    case 'ControlLeft':
    case 'ControlRight':
      handleDashOrRoll();
      break;
    case 'KeyC':
      if (sim.theater === 'orbit') handleDashOrRoll();
      else handleAbility('emp');
      break;
    case 'KeyB': handleAbility('turret'); break;
    case 'KeyG': handleAbility('cas'); break;
    case 'KeyN': handleAbility('next-wave'); break;
    case 'KeyH': helpOpen = true; setPaused(true); break;
    case 'KeyF': handleFire(); break;
    case 'Space':
      if (sim.theater === 'orbit') handleFire();
      break;
  }
});

document.addEventListener('keyup', (event) => {
  held.delete(event.code);
  if (event.code === 'KeyQ' && sim.theater === 'orbit') {
    const launched = sim.fireMissiles();
    if (launched > 0) {
      audio.play('scan');
      hud.toast(`背鳍雷达齐射 ${launched} 枚追踪微导弹`, 'info');
    }
  }
});

window.addEventListener('blur', () => {
  releaseAllInputs();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseAllInputs();
});

document.addEventListener('pointerlockchange', () => {
  const nextLocked = document.pointerLockElement === canvas;
  if (pointerLocked && !nextLocked) releaseAllInputs();
  pointerLocked = nextLocked;
});

window.addEventListener('resize', () => scene.resize());
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (event) => {
  if (paused) return;
  canvas.focus({ preventScroll: true });
  if (scene.inspectorSlot) {
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    return;
  }
  if (event.button === 0) {
    firingHeld = true;
    handleFire();
    if (event.pointerType !== 'touch' && cameraMode === 'first' && !pointerLocked && typeof canvas.requestPointerLock === 'function') {
      try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* ignore */ }
    }
  } else if (event.button === 2) {
    rightMouseHeld = true;
  }
  if (!pointer && event.pointerType !== 'touch') {
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (event.button === 0) firingHeld = false;
  if (event.button === 2) {
    rightMouseHeld = false;
    if (sim.theater === 'orbit') {
      const count = sim.fireMissiles();
      if (count > 0) {
        audio.play('scan');
        hud.toast(`背鳍雷达齐射 ${count} 枚追踪微导弹`, 'info');
      }
    }
  }
  if (pointer && event.pointerId === pointer.id) pointer = null;
});

canvas.addEventListener('pointermove', (event) => {
  if (paused) return;
  if (pointerLocked && cameraMode === 'first') {
    sim.player.yaw -= (event.movementX || 0) * 0.0028 * sensitivity;
    sim.player.pitch = clamp(sim.player.pitch - (event.movementY || 0) * 0.0024 * sensitivity, -1.15, 1.15);
    return;
  }
  if (pointer && event.pointerId === pointer.id) {
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (scene.inspectorSlot) {
      scene.orbitInspector(dx, dy);
      return;
    }
    sim.player.yaw -= dx * 0.0032 * sensitivity;
    sim.player.pitch = clamp(sim.player.pitch - dy * 0.0026 * sensitivity, -1.15, 1.15);
  }
});

canvas.addEventListener('wheel', (event) => {
  if (paused) return;
  event.preventDefault();
  if (scene.inspectorSlot) {
    scene.zoomInspector(event.deltaY);
    return;
  }
  if (Math.abs(event.deltaY) >= 4) handleSwitchWeapon();
}, { passive: false });

// GLB File Input, Scale Sliders, Clip Selectors & Drag-Drop Hot-Swap
async function importGlbToSlot(slot, file) {
  if (!file) return;
  try {
    hud.toast(`正在解析 ${file.name}…`, 'info');
    const rec = await scene.loadAssetFile(slot, file);
    refreshHangar();
    hud.toast(`已载入 ${file.name} (${rec.stats.boneCount} 骨骼 · ${rec.stats.clipCount} 动画)`, 'info');
  } catch (err) {
    console.error('[CombatGLB] import failed:', err);
    hud.toast(`导入失败：${err?.message || '请确认有效的 .glb/.gltf'}`, 'warning');
  }
}

document.querySelectorAll('[data-glb-input]').forEach((input) => {
  input.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) importGlbToSlot(input.dataset.glbInput, file);
    input.value = '';
  });
});

document.querySelectorAll('[data-scale-slot]').forEach((slider) => {
  slider.addEventListener('input', () => {
    scene.setAssetTuning(slider.dataset.scaleSlot, { scale: Number(slider.value) });
  });
});

document.querySelectorAll('[data-clip-slot]').forEach((sel) => {
  sel.addEventListener('change', () => {
    scene.playInspectorClip(sel.dataset.clipSlot, sel.value);
  });
});

const dropOverlay = document.getElementById('glb-drop-overlay');
let dragCounter = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter += 1;
  if (dropOverlay) dropOverlay.hidden = false;
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0 && dropOverlay) dropOverlay.hidden = true;
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragCounter = 0;
  if (dropOverlay) dropOverlay.hidden = true;
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  const targetSlot = scene.inspectorSlot || (sim.theater === 'orbit' ? 'ex27' : 'eva');
  if (!scene.inspectorSlot) openHangar(targetSlot);
  importGlbToSlot(targetSlot, file);
});

// Touch controls
document.querySelectorAll('[data-ctouch]').forEach((btn) => {
  const touchKey = btn.dataset.ctouch;
  const codeMap = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD' };
  const mappedCode = codeMap[touchKey];
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  if (mappedCode) {
    const release = () => {
      held.delete(mappedCode);
      btn.classList.remove('is-pressed');
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { btn.setPointerCapture?.(e.pointerId); } catch {}
      held.add(mappedCode);
      btn.classList.add('is-pressed');
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      btn.addEventListener(ev, release);
    }
    return;
  }
  btn.addEventListener('click', () => {
    if (touchKey === 'fire') handleFire();
    else if (touchKey === 'switch') handleSwitchWeapon();
    else if (touchKey === 'reload') sim.reload();
    else if (touchKey === 'scan') handleAbility('scanner');
    else if (touchKey === 'dash') handleAbility('dash');
    else if (touchKey === 'cartridge') handleAbility('cartridge');
    else if (touchKey === 'cas') handleAbility('cas');
  });
});

// Settings sliders
document.getElementById('combat-vol')?.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  audio.setVolume(val / 100);
  const lbl = document.getElementById('combat-vol-val');
  if (lbl) lbl.textContent = `${val}%`;
});
document.getElementById('combat-sens')?.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  sensitivity = val / 100;
  const lbl = document.getElementById('combat-sens-val');
  if (lbl) lbl.textContent = `${val}%`;
});

// Read-only diagnostic & test hook
window.__ATLAS_COMBAT__ = {
  get snapshot() { return sim.snapshot(); },
  get theater() { return sim.theater; },
  get cameraMode() { return cameraMode; },
  get inspectorSlot() { return scene.inspectorSlot; },
  getAssetReport: () => scene.getAssetReport(),
  getEvaRigState: () => scene.evaRig?.getDiagnosticState?.() ?? null,
  getLedgerSummary: () => ledgerBridge.getSummary(),
  getNavLinks: () => ({ ...navLinks }),
  getInputState: () => ({
    held: [...held],
    firingHeld,
    rightMouseHeld,
    pointerLocked,
    anchored: Boolean(sim.player.anchored),
    paused,
  }),
  releaseAllInputs: () => { releaseAllInputs(); return true; },
  settleRetreat: () => {
    const res = ledgerBridge.settleRetreat(sim.snapshot());
    refreshLedgerUi();
    return res;
  },
  retrySave: () => {
    const res = ledgerBridge.retrySave();
    refreshLedgerUi();
    return res;
  },
  openHangar: (slot = 'eva') => openHangar(slot),
  closeHangar: () => closeHangar(),
  setTheater: (t) => toggleTheater(t),
  setCameraMode: (m) => { cameraMode = scene.setCameraMode(m); return cameraMode; },
  fireDirect: (aimRay = null) => sim.fire(aimRay),
  aimAtEnemy: (index = 0) => {
    const snap = sim.snapshot();
    const target = snap.enemies[index];
    if (!target) return false;
    const py = snap.theater === 'orbit' ? snap.player.orbitY : snap.player.y + 1.45;
    const dx = target.x - snap.player.x;
    const dy = target.y - py;
    const dz = target.z - snap.player.z;
    sim.player.yaw = Math.atan2(-dx, -dz);
    sim.player.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.1, 1.1);
    return true;
  },
  stepDirect: (dt, input) => {
    const res = sim.step(dt, input);
    processEvents(res.events, res.snapshot);
    return res.snapshot;
  },
  dispose: () => { scene.dispose(); audio.dispose(); },
};

requestAnimationFrame(frame);
