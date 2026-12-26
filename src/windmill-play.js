import { aimAtPad } from './aurora-trial.js';
import { cancelReading, roomAction } from './courtyard-play.js';
import { beginCalibration, bindWindmill, calibrate, commitWindmillRead, leaveWindmill,
  startWindmillRead, tickWindmill, trackWindmill } from './windmill-task.js';
import { windContext } from './ui/windmill-panel.js';
import { WIND_ROUTES } from './scene/earth-wind-route.js';

export function createWindmillPlay({ state, groundInfo, atHatch, exitRoom, reset, audio, toast, pulse, record }) {
  function tick(dt) {
    const field = state.survey, t = field?.windmill;
    if (!t) return;
    const info = groundInfo(), last = t.light;
    bindWindmill(t,info);
    tickWindmill(field,roomAction(info,state.player),state.player,state.motion,dt);
    if (t.light >= 0 && last !== t.light) audio.play(['ui','interact','scan'][t.light]);
  }

  function openMap(field) {
    leaveWindmill(field);
    field.navigate = false;
    field.walk = null;
    field.windmill.focus = 'map';
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
  }

  function finish(action) {
    const result = commitWindmillRead(state.survey,action,record);
    if (!result) return;
    if (result === 'error') {
      toast('手记未写入，请再试一次','warning');
      return;
    }
    openMap(state.survey);
    pulse();
    audio.play(result === 'inspect' ? 'scan' : 'collect');
    if (result === 'inspect') toast('风向偏转 +24° · 维修一处即可恢复灌溉','info');
    else toast('已记录航线 · '+WIND_ROUTES[result].name,'success');
  }

  function choose(field,key) {
    const t=field.windmill;
    if (t.done[key]) {
      t.flight = key;
      leaveWindmill(field,true);
      toast('驾驶台已选中 · '+WIND_ROUTES[key].name,'success');
      return;
    }
    if (beginCalibration(t,key)) return;
    if (t.zone === key && !t.observed) {
      startWindmillRead(field,state.player,state.motion,'inspect');
      return;
    }
    if (state.futureBaseInterior) exitRoom();
    if (key === 'gallery' && (t.zone === 'launch' || t.pad>=0)) {
      t.focus = key;
      aimAtPad(state.player,t.pads[Math.min(2,t.pad+1)]);
      return;
    }
    trackWindmill(field,key);
  }

  function input(action) {
    const field=state.survey, t=field?.windmill, m=state.motion, p=state.player;
    if (!t?.sites || field.training || field.syncing || p.flying) return false;
    if (action === 'home') { leaveWindmill(field,true); return false; }
    if (m.reading) return false;
    const zone = windContext(field,roomAction(groundInfo(),p),atHatch());
    if (action !== 'wind' && (!zone || !['use','scan'].includes(action) && !Number.isInteger(action))) return false;
    if (action === 'wind' && (atHatch() || field.navigate === 'ship')) return true;
    if (action === 'wind' || (action === 'scan' && zone !== 'climb')) {
      if (zone === 'map') { leaveWindmill(field,true); cancelReading(m); return true; }
      if (action === 'wind' || t.puzzle || zone === 'tracking' || zone === 'walking' || zone === 'launch' && t.observed ||
          zone?.startsWith('pad')) {
        openMap(field);
        return true;
      }
    }
    if (m.airborne || m.sprint > .5 || m.slideLeft > 0 || m.dashLeft > 0) return true;
    if (zone === 'map') {
      if (action === 0 || action === 1) choose(field,action ? 'gallery':'ground');
      else if (action === 'use') { leaveWindmill(field,true); cancelReading(m); }
    } else if (t.puzzle) {
      if (action === 'use' && t.puzzle === 'ground') beginCalibration(t,'ground');
      else {
        const result=calibrate(t,action === 'use' ? 1 : action);
        audio.play(result === 'retry' ? 'hit' : 'ui');
        if (result === 'ready') startWindmillRead(field,p,m,'fix');
      }
    } else if (zone === 'walking') {
      field.navigate = false;
      field.walk = null;
    } else if (zone === 'tracking') {
      trackWindmill(field,t.focus);
    } else if (zone === 'climb' || zone.startsWith('pad') || (zone === 'launch' && t.observed)) {
      t.focus = 'gallery';
      if (zone === 'climb' && action === 'scan' && t.safe >= 0) {
        const pad = t.pads[t.safe];
        const energy = m.energy;
        reset();
        state.motion.energy = state.oxygen = energy;
        Object.assign(p,{ x:pad.x, z:pad.z, jetpackHeight:pad.lift });
      }
      aimAtPad(p,t.pads[Math.min(2,t.safe+1)]);
    } else if (!t.observed) {
      startWindmillRead(field,p,m,'inspect');
    } else if (zone === 'window' || t.done[zone] || action === 'scan') {
      openMap(field);
    } else {
      beginCalibration(t,zone);
    }
    return true;
  }

  return { tick, input, finish };
}
