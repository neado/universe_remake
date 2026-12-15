import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ARRIVAL_SECONDS, HOMEPORT_SYSTEM, HOMEPORT_BERTH, createHomeportApproach, arrivalStage } from './homeport-approach.js';
import { pointShip } from './sky-navigation.js';
import { AutoTourScheduler } from './sightseeing-manager.js';

// Use the exact Scene methods, including private methods and real Three.js
// pose math. The fixture removes only the WebGL constructor and callbacks
// outside the entry/docking path. Browser smoke testing checks normal inputs.
const sceneSource = readFileSync(new URL('./explore-scene.js', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('./explore-app.js', import.meta.url), 'utf8');
function body(source, start, end) {
  const at = source.indexOf(start);
  const stop = source.indexOf(end, at + start.length);
  assert.ok(at >= 0 && stop > at, 'seam is present: ' + start);
  return source.slice(at, stop + end.length);
}
const methods = [
  '#isHomeportFlightBusy', 'canPrepareHomeportArrival', 'prepareHomeportArrival', 'launchHomeportArrival',
  'stopHomeportArrival', '#sampleHomeportArrival', 'getHomeportArrival', '#nearestPort', 'togglePortDock',
  'getServiceBerth', 'getPortApproachTelemetry', '#syncFlightStateAfterScriptedPose', '#beginDiveExitTransition',
  'startRingRailTour', 'startRingDive', 'seekRingDive', 'startBodyShowcase', 'startWonderDive', 'seekWonderDive',
  'startVoyagerGrandTour', 'replayOpening', 'seekOpening', 'startWarp', 'warpToWonder',
  'focusColonyDistrict', 'warpToHomeportInterior', 'enterRingCinematicEntry', 'skipOpening', 'focusWonder', 'focusDeepSpace', '#startWarpFlight',
  // Other methods in the class reference these private symbols, even where
  // this fixture expects an early return. Fail if a rejected action reaches one.
].map(name => body(sceneSource, '  ' + name + '(', '\n  }'));
const privateMethods = new Set(methods.map(m => /^\s*(#[\w]+)/.exec(m)?.[1]).filter(Boolean));
for (const method of methods.slice()) {
  for (const ref of method.matchAll(/this\.(#[\w]+)/g)) {
    if (privateMethods.has(ref[1])) continue;
    privateMethods.add(ref[1]);
    methods.push(ref[1] + '() { throw new Error("Unexpected unrelated path ' + ref[1] + '"); }');
  }
}
const fixture = new Function('THREE', 'ARRIVAL_SECONDS', 'HOMEPORT_SYSTEM', 'HOMEPORT_BERTH',
  'createHomeportApproach', 'arrivalStage', 'pointShip', 'return class {\n' + methods.join('\n') + `
  setImpulse(n) { this.impulse = n; }
  getStatus() { return this.getHomeportArrival(); }
  setCameraMode(m) { this.cameraMode = m; }
  advance(dt) { this.#sampleHomeportArrival(dt); }
  rawWarp() { return this.#startWarpFlight('homeport-interior', 0xfff2dc); }
}`)(THREE, ARRIVAL_SECONDS, HOMEPORT_SYSTEM, HOMEPORT_BERTH, createHomeportApproach, arrivalStage, pointShip);

function makeScene() {
  const ring = new THREE.Group();
  ring.position.set(-520, 20, 200);
  ring.rotation.set(.22, .64, -.14);
  const s = Object.assign(new fixture(), {
    currentSystemId: HOMEPORT_SYSTEM, warpState: 'idle', homeportRingRoot: ring,
    colonyStationGroup: new THREE.Group(), cityStats: {}, undockState: { active: false },
    shipGroup: new THREE.Group(), shipPos: new THREE.Vector3(7,8,9), flightVelocity: new THREE.Vector3(1,2,3),
    previousFlightPos: new THREE.Vector3(), flightRenderOffset: new THREE.Vector3(), flightSpeed: 4,
    flightEuler: new THREE.Euler(), flightAttitude: new THREE.Quaternion(), shipForward: new THREE.Vector3(),
    camera: new THREE.PerspectiveCamera(40, 1.6, .35, 55000), _camLookTarget: new THREE.Vector3(),
    orbitalController: { disengage() {} }, archiveStore: { ports: [], serviceDock(port) { this.ports.push(port); } },
    shipYaw: .2, shipPitch: .1, shipRoll: 0,
  });
  return s;
}
for (const [key, mode] of [
  ['ringRailTour', {active:true, paused:true}], ['ringDive', {active:true}], ['wonderDive', {active:true}],
  ['diveState', {active:true}], ['voyagerTour', {isActive: () => true}], ['intraWarp', {active:true}],
  ['carrierAtBerth', {}], ['dockedAtPort', true],
]) {
  const s = makeScene();
  s[key] = mode;
  const before = s.shipPos.clone();
  assert.equal(s.canPrepareHomeportArrival(), false, key);
  assert.equal(s.prepareHomeportArrival(), false, key);
  assert.equal(s[key], mode, key + ' stays untouched');
  assert.ok(s.shipPos.equals(before));
  assert.equal(s.getHomeportArrival(), null);
}

const scene = makeScene();
assert.equal(scene.prepareHomeportArrival(), true);
assert.equal(scene.getHomeportArrival().phase, 'ready');
assert.equal(scene.prepareHomeportArrival(), false, 'cannot restart/reset the existing player route');
assert.equal(scene.togglePortDock(), '', 'cannot dock early');
assert.equal(scene.launchHomeportArrival(), true);
assert.equal(scene.launchHomeportArrival(), false);
scene.colonyDistricts = [{id:'inner',isInnerWarp:true},{id:'cinematic',isCinematicEntry:true}];
const heldPosition = scene.shipPos.clone();
for (const [name, args] of [
  ['startRingRailTour', []], ['startRingDive', []], ['seekRingDive', ['portal-entry', .96]],
  ['startBodyShowcase', ['imp-station']], ['startWonderDive', []], ['seekWonderDive', ['sol', null, .96]],
  ['startVoyagerGrandTour', []], ['replayOpening', []], ['seekOpening', [2]],
  ['startWarp', ['sol']], ['warpToWonder', ['imp-station']],
  ['focusColonyDistrict', ['inner']], ['focusColonyDistrict', ['cinematic']],
  ['warpToHomeportInterior', []], ['enterRingCinematicEntry', []], ['skipOpening', []],
  ['focusWonder', ['imp-station']], ['focusDeepSpace', ['m31']], ['rawWarp', []],
]) assert.ok(!scene[name](...args), name + ' must not steal the active approach');
assert.equal(scene.warpState, 'idle');
assert.ok(scene.shipPos.equals(heldPosition), 'stale tour actions cannot change the pilot position');
for (let i=0; i<60*ARRIVAL_SECONDS+1; i++) scene.advance(1/60);
assert.equal(scene.getHomeportArrival().phase, 'holding');
assert.equal(scene.flightSpeed, 0);
assert.equal(scene.getPortApproachTelemetry().port, 'homeport');
assert.match(scene.togglePortDock(), /对接锁定/);
assert.equal(scene.getHomeportArrival().phase, 'docked');
assert.deepEqual(scene.archiveStore.ports, ['homeport']);
assert.equal(scene.canPrepareHomeportArrival(), false);
assert.match(scene.togglePortDock(), /已释放/);
assert.equal(scene.getHomeportArrival(), null);
assert.equal(scene.dockedAtPort, false);
assert.deepEqual(scene.archiveStore.ports, ['homeport'], 'one reward event only');

const handoff = makeScene();
handoff.prepareHomeportArrival();
handoff.launchHomeportArrival();
for (let i=0; i<930; i++) handoff.advance(1/60);
const beforeShip = handoff.shipPos.clone();
const beforeEye = handoff.camera.position.clone();
// Exercise the exact callbacks used by the takeover button and Escape.
assert.equal(handoff.stopHomeportArrival(), true);
assert.equal(handoff.stopHomeportArrival(), false);
assert.equal(handoff.getHomeportArrival(), null);
assert.ok(handoff.shipPos.equals(beforeShip));
assert.ok(handoff._diveExitTransition.startCamPos.equals(beforeEye));
assert.equal(handoff.flightSpeed, 0);
assert.equal(handoff.canPrepareHomeportArrival(), true);

// Test the exact UI functions + real scheduler: a parked scheduler must not
// still own target selection after the scene accepts entry.
const api = new Function('scene', 'arrivalLink', 'autoTourScheduler', 'setSettingsPopoverOpen', 'HOMEPORT_SYSTEM', 'guide',
  'let colonyPanelOpen = true; const colonyBtn = null; const colonyPanelEl = guide;\n' +
  ['syncColonyPanel', 'syncHomeportArrivalEntry', 'enterHomeportArrival', 'startAutoTour']
    .map(name => body(appSource, 'function ' + name + '(', '\n}')).join('\n') +
  '\nreturn { syncHomeportArrivalEntry, enterHomeportArrival, startAutoTour, guideOpen: () => colonyPanelOpen };');
const s = makeScene();
const button = {};
const guide = { hidden:false };
s.getStatus = () => ({cameraMode:'chase', homeportArrival:s.getHomeportArrival()});
let visits = 0, closes = 0;
const tour = new AutoTourScheduler({getTargets: () => [{id:'imp-station'}], onVisitTarget: () => visits++});
const ui = api(s, button, tour, (open) => { assert.equal(open, false); closes++; }, HOMEPORT_SYSTEM, guide);
for (const key of ['ringRailTour', 'ringDive']) {
  s[key] = {active:true};
  ui.syncHomeportArrivalEntry({systemId:HOMEPORT_SYSTEM,homeportArrivalAvailable:s.canPrepareHomeportArrival()});
  assert.equal(button.disabled, true, key);
  assert.equal(ui.enterHomeportArrival(), false, key);
  assert.equal(closes, 0);
  assert.equal(ui.guideOpen(), true, 'rejected approach leaves the guide alone');
  delete s[key];
}
ui.startAutoTour();
assert.equal(tour.active, true);
ui.syncHomeportArrivalEntry({systemId:HOMEPORT_SYSTEM,homeportArrivalAvailable:s.canPrepareHomeportArrival()});
assert.equal(button.hidden, false);
assert.equal(button.disabled, false);
assert.equal(ui.enterHomeportArrival(), true);
assert.equal(closes, 1);
assert.equal(ui.guideOpen(), false);
assert.equal(guide.hidden, true, 'successful arrival dismisses the actual discovery panel');
assert.equal(tour.active, false);
ui.startAutoTour();
tour.tick(15);
assert.equal(tour.active, false, 'cannot restart patrol during approach');
assert.equal(visits, 1, 'no camera target callback after approach starts');

console.log('PASS · 8 entry conflicts, 19 reverse guards including stale colony actions, one confirmation and release, takeover pose/velocity, auto patrol stop & restart guard');
