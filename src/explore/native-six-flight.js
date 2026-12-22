import {createNativeEffect as velaHazeFront} from '../celestial-observers/vela-toxic/native.mjs';
import {createNativeEffect as arrakisFan} from '../celestial-observers/arr-comet/native.mjs';
import {createNativeEffect as arrGasWind} from '../celestial-observers/arr-gas/native.mjs';
import {createNativeEffect as velaBanks} from '../celestial-observers/vela-icegiant/native.mjs';
import {createNativeEffect as arrCanyon} from '../celestial-observers/arr-desert/native.mjs';
import {createNativeEffect as ochreSection} from '../celestial-observers/arr-belt/native.mjs';
import {createNativeEffect as orionDesert} from '../celestial-observers/ori-desert/native.mjs';
import {createNativeEffect as orionShear} from '../celestial-observers/ori-icegiant/native.mjs';
import {createNativeEffect as orionMoon} from '../celestial-observers/ori-moon/native.mjs';
import {createNativeEffect as orionComet} from '../celestial-observers/ori-comet/native.mjs';
import {createNativeEffect as velaFilaments} from '../celestial-observers/vela-belt/native.mjs';
import {createNativeEffect as packIce} from '../celestial-observers/ori-ice/native.mjs';
import { createNativeEffect as escapeWake } from '../celestial-observers/bet-hotjup/native.mjs';
import { createNativeEffect as orionJet } from '../celestial-observers/ori-gas/native.mjs';
import {createNativeEffect as binaryComet} from '../celestial-observers/bin-comet/native.mjs';
import {createNativeEffect as arrMoonRelief} from '../celestial-observers/arr-moon/native.mjs';
import { createNativeEffect as oceanicaArc } from '../celestial-observers/kep-icegiant/native.mjs';
import { openNativeStudy as iceGiantStudy } from '../celestial-observers/bin-icegiant/index.js';
import { openNativeStudy as beltStudy } from '../celestial-observers/ori-belt/index.js';
import { openNativeStudy as lavaStudy } from '../celestial-observers/arr-lava/index.mjs';
import { openNativeStudy as velaStudy } from '../celestial-observers/vela-comet/native-study.mjs';
import { openNativeStudy as carbonStudy } from '../celestial-observers/bet-carbon/index.mjs';
import { openNativeStudy as oceanicaStudy } from '../celestial-observers/kep-gas-moon/native-study.mjs';
import { createNativeEffect as iceGiant } from '../celestial-observers/bin-icegiant/native.mjs';
import { createNativeEffect as orionBelt } from '../celestial-observers/ori-belt/native.mjs';
import { createNativeEffect as lavaWorld } from '../celestial-observers/arr-lava/native.mjs';
import { createNativeEffect as velaComet } from '../celestial-observers/vela-comet/native.mjs';
import { createNativeEffect as carbonWorld } from '../celestial-observers/bet-carbon/native.mjs';
import { createNativeEffect as oceanica } from '../celestial-observers/kep-gas-moon/native.mjs';

import {createNativeEffect as rift} from '../celestial-observers/vela-lava/native.mjs';
import {createNativeEffect as skylightSurvey} from '../celestial-observers/kep-lava/native.mjs';
const targets = new Map([
  ['kep-lava',['kepler-oceanica',skylightSurvey,'熔管天窗 · 岸阶水位',null,{defaultOnEntry:true}]],
  ['vela-toxic',['vela-pulsar',velaHazeFront,'翡翠浓雾 · 云墙卷波',null,{defaultOnEntry:true}]],
  ['arr-comet',['arrakis-dune',arrakisFan,'断弧尘锋时相',null,{defaultOnEntry:true}]],
  ['arr-gas',['arrakis-dune',arrGasWind,'风暴细丝差速平流',null,{defaultOnEntry:true}]],
  ['vela-lava',['vela-pulsar',rift,'裂壳回凝对照',null,{defaultOnEntry:true}]],
  ['arr-desert',['arrakis-dune',arrCanyon,'大峡谷光照地形 · 等高线',null,{defaultOnEntry:true}]],
  ['arr-belt',['arrakis-dune',ochreSection,'角砾剖面对照',null,{defaultOnEntry:true}]],
  ['ori-desert', ['ancient-gate', orionDesert, '古沙遗迹地层风蚀对照', null, { defaultOnEntry: true }]],
  ['ori-icegiant', ['ancient-gate', orionShear, '双纬云迹 · 十六小时风切变', null, { defaultOnEntry: true }]],
  ['ori-moon', ['ancient-gate', orionMoon, '双向斜照陨坑', null, { defaultOnEntry: true }]],
  ['ori-comet', ['ancient-gate', orionComet, '局部旋喷尘幕速度对照', null, { defaultOnEntry: true }]],
  ['vela-icegiant',['vela-pulsar',velaBanks,'暗涡甲烷伴云高度对照',null,{defaultOnEntry:true}]],
  ['vela-belt',['vela-pulsar',velaFilaments,'激波冷却前缘',null,{defaultOnEntry:true}]],
  ['ori-ice',['ancient-gate',packIce,'浮冰张裂带',null]],
  ['bet-hotjup', ['betelgeuse-supergiant', escapeWake, '大气逃逸包层对照', null, {defaultOnEntry:true}]],
  ['ori-gas', ['ancient-gate', orionJet, '云带测风 · 双历元漂移', null, {defaultOnEntry:true}]],
  ['bin-comet',['cygnus-binary',binaryComet,'活动核颈 · 双星尘丝',null,{defaultOnEntry:true}]],
  ['arr-moon',['arrakis-dune',arrMoonRelief,'新鲜抛射纹 / 风化表面',null,{defaultOnEntry:true}]],
  ['kep-icegiant', ['kepler-oceanica', oceanicaArc, '窄环弧掩光对照', null]],
  ['bin-icegiant', ['cygnus-binary', iceGiant, '双星照明对照', iceGiantStudy]],
  ['ori-belt', ['ancient-gate', orionBelt, '冰岩反照率对照', beltStudy]],
  ['arr-lava', ['arrakis-dune', lavaWorld, '短波热辐射对照', lavaStudy]],
  ['vela-comet', ['vela-pulsar', velaComet, '尘尾与离子尾对照', velaStudy]],
  ['bet-carbon', ['betelgeuse-supergiant', carbonWorld, '晶层偏振对照', carbonStudy]],
  ['kep-gas-moon', ['kepler-oceanica', oceanica, '冰羽喷泉对照', oceanicaStudy]],
]);

export const hasNativeSixFlight = (id, systemId) => targets.get(id)?.[0] === systemId && targets.has(id);

export function createNativeSixFlight(doc, scene, canvas, resetInput) {
  const hud = doc.createElement('section');
  hud.hidden = true;
  hud.setAttribute('aria-label', '飞行主景观测');
  hud.dataset.nativeFlight = '';
  // Contents are controls and telemetry only. The active Explore Scene draws
  // every effect in the existing flight canvas.
  hud.style.cssText = 'position:fixed;top:max(8.5rem,env(safe-area-inset-top));right:0.65rem;z-index:14;max-width:min(24rem,calc(100vw - 1.3rem));padding:.48rem .55rem;color:#edf8ff;background:#071423e8;border:1px solid #79bade99;border-radius:.45rem;font:13px/1.35 system-ui';
  const controls = doc.createElement('div');
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:.35rem';
  const status = doc.createElement('output');
  status.style.cssText = 'display:block;margin-bottom:.4rem;color:#bfe9fc';
  status.setAttribute('aria-live', 'polite');
  hud.append(status, controls);
  doc.body.append(hud);
  let mounted = null;
  let scope = null;
  let previousFocus = null;
  let open = false;
  let failed = false;
  let hold = null;
  let sampleElapsed = 0;
  let study = null;

  function button(key, label, action) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.dataset.nativeFlightAction = key;
    b.textContent = label;
    b.style.cssText = 'padding:.32rem .5rem;color:inherit;background:#142d44;border:1px solid #73aad2;border-radius:.35rem;min-height:2rem';
    b.addEventListener('click', action);
    controls.append(b);
    return b;
  }

  function refresh() {
    if (!scope) return;
    let reading = null;
    if (mounted && (open || scope.id !== 'vela-belt')) reading = mounted.getReadout();
    const state = reading ? JSON.stringify(reading) : '';
    hud.dataset.rendererState = state;
    hud.dataset.mode = reading?.mode == null ? '' : String(reading.mode);
    const label = failed ? '主景效果无法启动，仍可继续飞行。' :
      reading ? String(reading.label ?? scope.config[2]) : scope.config[2] + ' · 飞行主景';
    if (status.textContent !== label) status.textContent = label;
    launch.textContent = open ? '关闭实景观测 [G]' : '开始实景观测 [G]';
    instrument.hidden = typeof scope.config[3] !== "function";
    toggle.hidden = !open;
    pause.hidden = !open;
    timeline.style.display = open ? 'flex' : 'none';
    pause.textContent = hold ? '继续巡飞' : '定格机位';
    pause.setAttribute('aria-pressed', String(Boolean(hold)));
  }

  function unhold() {
    if (!hold) return;
    hold.dive.paused = hold.originalPaused;
    if (scene.nativeObservationHold === hold) scene.nativeObservationHold = null;
    hold = null;
  }

  function restoreFocus(preferCanvas = false) {
    if (!preferCanvas && previousFocus?.isConnected && !previousFocus.closest('[hidden]') && previousFocus !== doc.body) {
      previousFocus.focus({ preventScroll: true });
    } else if (canvas?.isConnected) {
      if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
      canvas.focus({ preventScroll: true });
    }
    previousFocus = null;
  }

  function close({leaving = false} = {}) {
    const wasOpen = open;
    if (!wasOpen && !mounted) return;
    unhold();
    if (!leaving && scope?.config[4]?.defaultOnEntry && mounted) {
      mounted.resetDefault();
    } else if (!leaving && scope?.id === 'ori-ice') {
      mounted?.setMode(0);
    } else {
      mounted?.dispose();
      mounted = null;
    }
    open = false;
    if (wasOpen) restoreFocus(leaving);
  }

  const launch = button('launch', '开始实景观测 [G]', () => { flip(launch); });
  const instrument = button('instrument', '原生观测仪', openInstrument);
  instrument.setAttribute('aria-haspopup', 'dialog');
  instrument.title = '打开模拟读数和独立对照，不是飞行主景材质';

  const toggle = button('compare', '切换实景对照', () => {
    if (!open || !mounted) return;
    mounted.toggle();
    refresh();
  });
  function holdView() {
    if (!hold) {
      hold = { dive: scope.dive, originalPaused: scope.dive.paused, elapsed: scene.clock.elapsedTime };
      scene.nativeObservationHold = hold;
    }
    scope.dive.paused = true;
  }
  const pause = button('hold', '定格机位', () => {
    if (!open || !scope || !scope.dive.active) return;
    if (hold) unhold();
    else holdView();
    refresh();
  });
  const timeline = doc.createElement('label');
  timeline.style.cssText = 'display:flex;align-items:center;gap:.4rem;width:100%';
  timeline.append('巡飞机位');
  const scrub = doc.createElement('input');
  scrub.type = 'range';
  scrub.min = '0';
  scrub.max = '98';
  scrub.step = '1';
  scrub.style.flex = '1';
  scrub.dataset.nativeFlightAction = 'scrub';
  scrub.addEventListener('input', () => {
    if (!open || !scope?.dive.active) return;
    holdView();
    scope.dive.u = Number(scrub.value) / 100;
    refresh();
  });
  timeline.append(scrub);
  controls.append(timeline);
  button('exit', '返回飞行并接管 [Esc]', () => {
    close({leaving:true});
    scene.stopWonderDive();
    resetInput();
    if (hud.contains(doc.activeElement)) {
      previousFocus = null;
      restoreFocus();
    }
    sync(0);
  });

  function endStudy(session) {
    if (study !== session) return;
    study = null;
    if (session.ownHold) unhold();
    resetInput();
    if (!session.leaving && scope === session.scope && instrument.isConnected) {
      instrument.focus({preventScroll:true});
      refresh();
    } else restoreFocus(true);
  }

  function dismissStudy(leaving = false) {
    const session = study;
    if (!session) return;
    session.leaving = leaving;
    try { session.api?.close(); }
    finally { endStudy(session); }
  }

  function openInstrument() {
    if (!scope || study) return;
    const session = {scope, ownHold: !hold, api: null, leaving: false};
    study = session;
    if (!hold) holdView();
    resetInput();
    try {
      const workerFactory = scope.id === 'kep-gas-moon' ? () => {
        const win = doc.defaultView;
        const url = win.URL.createObjectURL(new win.Blob([__KEP_NATIVE_ICE_WORKER__], {type:'text/javascript'}));
        try { return new win.Worker(url); }
        finally { win.URL.revokeObjectURL(url); }
      } : undefined;
      const api = scope.config[3]({doc, scene, trigger:instrument,
        onExit: () => endStudy(session), workerFactory, resetFlightInput: resetInput, resetInput});
      if (!api) {
        endStudy(session);
        instrument.title = '无法启动此目标的观测仪，请回到目标重开';
      } else if (study === session) session.api = api;
      else api.close();
    } catch (error) {
      endStudy(session);
      console.error('Native instrument failed:', scope?.id, error);
    }
  }

  function ensureEffect() {
    if (mounted) return true;
    const { id, systemId, item, config } = scope;
    try {
      const radius = item.spec.radius ?? (item.spec.innerR + item.spec.outerR) / 2;
      mounted = config[1]({
        body: item.mesh, id, radius, systemId, route: 'deep-approach:' + id,
        ...(id === 'ori-moon' ? {flightScene: scene} : {}),
        ...(id === 'vela-belt' ? {pulsar: scene.wonderMeshes.find(x => x.spec.id === 'vela-ns')?.mesh} : {}),
      });
      failed = !mounted;
    } catch (error) {
      mounted = null;
      failed = true;
      console.error('Native flight effect failed:', id, error);
    }
    return !!mounted;
  }

  function flip(trigger) {
    if (!scope) return false;
    if (open) { close(); refresh(); return true; }
    if (!ensureEffect()) { refresh(); return true; }
    open = true;
    previousFocus = trigger ?? doc.activeElement;
    resetInput();
    refresh();
    toggle.focus({preventScroll:true});
    return true;
  }

  function sync(dt, suppressed = false) {
    const dive = scene.wonderDive;
    const id = dive?.bodyId;
    const systemId = scene.currentSystemId;
    const config = targets.get(id);
    const item = dive?.active && dive.systemId === systemId && config?.[0] === systemId &&
      dive.mode === 'body:' + id && scene.warpState === 'idle' && !scene.telescopeTarget &&
      scene.wonderMeshes.find(({spec}) => spec.id === id) || null;
    if ((scope?.item ?? null) !== item || (item && scope?.dive !== dive)) {
      dismissStudy(true);
      const ownedFocus = hud.contains(doc.activeElement);
      const wasOpen = open;
      close({leaving:true});
      if (!wasOpen && ownedFocus) restoreFocus(true);
      failed = false;
      scope = item ? { dive, item, id, systemId, config } : null;
      hud.dataset.route = scope ? 'deep-approach:' + id : '';
      if (scope?.config[4]?.defaultOnEntry || scope?.id === 'ori-ice') ensureEffect();
      if (scope) refresh();
      else { hud.dataset.rendererState = ''; hud.dataset.mode = ''; }
    }
    study?.api?.sync?.();
    hud.hidden = !scope || suppressed;
    if (open && scope) {
      const u = scope.dive.u;
      const phase = String(Math.min(98, Math.round(100*u)));
      if (scrub.value !== phase) scrub.value = phase;
      hud.dataset.phase = u.toFixed(5);
      hud.dataset.held = String(Boolean(hold));
      if (hold) {
        const pose = [...scene.camera.position.toArray(), ...scene.camera.quaternion.toArray(), scene.camera.fov];
        hud.dataset.heldCamera = JSON.stringify(pose.map(x => Number(x.toFixed(6))));
      } else delete hud.dataset.heldCamera;
    }
    if (mounted && !hold) mounted.update(dt);
    if (mounted && (sampleElapsed += dt) >= 0.2) {
      sampleElapsed = 0;
      refresh();
    }
  }

  return {
    sync,
    handleKey(event) {
      if (study) { study.api?.handleKey?.(event); return true; }
      // Let actual buttons own Enter and Space rather than flying the ship.
      if (hud.contains(event.target) &&
          (['Enter', 'Space'].includes(event.code) || (event.target === scrub &&
          ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.code)))) return true;
      if (event.code !== 'KeyG' || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.repeat || hud.hidden ||
        event.target?.closest?.('input, textarea, select, [contenteditable=true]')) return false;
      if (!flip()) return false;
      event.preventDefault();
      return true;
    },
  };
}
