import { FlightController } from './flight-controller.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ARRIVAL_SECONDS, HOMEPORT_SYSTEM, HOMEPORT_BERTH, createHomeportApproach, arrivalStage } from './homeport-approach.js';
import { pointShip, releaseDormantHomeportAurora } from './sky-navigation.js';
import { createHomeportVisit } from './homeport-visit.js';
import { walkCommand } from './homeport-walk-hud.js';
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
  'stopApproach', 'setTimeScale', 'canDisembark', 'disembarkHomeport', 'reboardHomeport', 'beginManualFlight', 'approachWonder', 'enterOrbit', 'launchFromPlanet',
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
const fixture = new Function('createHomeportVisit', 'THREE', 'ARRIVAL_SECONDS', 'HOMEPORT_SYSTEM', 'HOMEPORT_BERTH',
  'createHomeportApproach', 'arrivalStage', 'pointShip', 'releaseDormantHomeportAurora', 'return class {\n' + methods.join('\n') + `
  setImpulse(n) { this.impulse = n; }
  getStatus() { return this.getHomeportArrival(); }
  setCameraMode(m) { this.cameraMode = m; }
  advance(dt) { this.#sampleHomeportArrival(dt); }
  rawWarp() { return this.#startWarpFlight('homeport-interior', 0xfff2dc); }
}`)(createHomeportVisit, THREE, ARRIVAL_SECONDS, HOMEPORT_SYSTEM, HOMEPORT_BERTH, createHomeportApproach, arrivalStage, pointShip, releaseDormantHomeportAurora);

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
let retiredOnLock = 0;
scene.skyLayer = { guidedDormant:true, dispose() { retiredOnLock++; } };
assert.match(scene.togglePortDock(), /对接锁定/);
assert.equal(scene.skyLayer, null);
assert.equal(retiredOnLock, 1);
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
let retiredOnStop = 0;
handoff.skyLayer = { guidedDormant:true, dispose() { retiredOnStop++; } };
assert.equal(handoff.stopHomeportArrival(), true);
assert.equal(handoff.skyLayer, null);
assert.equal(retiredOnStop, 1);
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

// Exercise the native after-berth leg. The fake renderer records real Three.js
// scene/camera submissions only, not browser pixels. There is no DOM teleport.
for (const direct of [false, true]) {
  const port = makeScene();
  port.cameraMode = direct ? 'bridge' : 'chase';
  assert.equal(port.disembarkHomeport(), false);
  if (!direct) {
    assert.ok(port.prepareHomeportArrival());
    assert.ok(port.launchHomeportArrival());
    for (let i = 0; i <= 60 * ARRIVAL_SECONDS; ++i) port.advance(1/60);
    assert.equal(port.canDisembark(), false);
  } else {
    port.shipPos.copy(port.getServiceBerth());
    port.flightSpeed = 0;
  }
  assert.match(port.togglePortDock(), /锁定/);
  const original = port.homeportArrival, ship = port.shipPos.clone(), eye = port.camera.position.clone();
  const up = port.camera.up.clone(), facing = port.camera.quaternion.clone(), aim = port._camLookTarget.clone();
  const fov = port.camera.fov;
  assert.ok(port.canDisembark());
  assert.ok(port.disembarkHomeport());
  assert.equal(port.disembarkHomeport(), false);
  assert.match(port.togglePortDock(), /登舰/);
  for (const [name, args] of [
    ['stopHomeportArrival', []], ['prepareHomeportArrival', []], ['beginManualFlight', []],
    ['startRingRailTour', []], ['warpToHomeportInterior', []], ['enterOrbit', ['earth']],
    ['startWarp', ['sol']], ['approachWonder', []], ['launchFromPlanet', []]
  ]) assert.ok(!port[name](...args), name + ' cannot steal pedestrian input');
  const visit = port.homeportArrival.visit;
  const frame = port.homeportArrival;
  const tick = seconds => { for (let i=0; i<60*seconds; ++i) port.advance(1/60); };
  const renderer = {
    autoClear: true, clearDepth() { assert.equal(this.autoClear, false); },
    render(localScene, camera) {
      assert.ok(localScene.isScene && camera.isPerspectiveCamera);
      assert.ok(camera.aspect === port.camera.aspect && camera.fov === frame.fov);
      this.eye = camera.position.clone(); this.last = localScene;
    },
  };
  visit.draw(renderer);
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.eye.y, 1.66);
  const start = frame.worldEye.clone();
  visit.walker.key('KeyW', true);
  tick(1);
  visit.walker.key('KeyW', false);
  assert.ok(Math.abs(visit.read().d - 2.4) < 1e-6);
  assert.ok(Math.abs(frame.worldEye.distanceTo(start) - 2.4 / 10000) < 1e-8);
  assert.ok(Math.abs(frame.worldUp.length() - 1) < 1e-8);
  assert.equal(port.reboardHomeport(), false);
  assert.equal(walkCommand(port, 'ship'), false);
  assert.ok(walkCommand(port, 'platform'));
  tick(7);
  assert.ok(visit.read().atLookout && !visit.read().guide);
  assert.ok(port.shipPos.equals(ship) && port.dockedAtPort);
  assert.ok(walkCommand(port, 'gate'));
  tick(8);
  port.camera.position.copy(frame.worldEye);
  port.camera.up.copy(frame.worldUp);
  port.camera.fov = 64;
  port._camLookTarget.copy(frame.worldAim);
  assert.ok(walkCommand(port, 'ship'));
  assert.equal(port.homeportArrival, original ?? null);
  assert.equal(renderer.last.children.length, 0);
  assert.ok(port.shipPos.equals(ship) && port.camera.position.equals(eye));
  assert.ok(port.camera.up.equals(up) && port._camLookTarget.equals(aim));
  assert.ok(port.camera.quaternion.equals(facing) && port.camera.fov === fov);
  assert.equal(port.cameraMode, direct ? 'bridge' : 'chase');
  assert.ok(port.dockedAtPort);
  assert.ok(port.disembarkHomeport());
  assert.equal(port.homeportArrival.visit.read().d, 0);
  assert.ok(port.reboardHomeport());
  assert.match(port.togglePortDock(), /已释放/);
  assert.equal(port.canDisembark(), false);
  assert.deepEqual(port.archiveStore.ports, ['homeport']);
}
for (const shuttle of [false,true]) {
  const port = makeScene();
  port.cameraMode = 'chase';
  if (shuttle) port.carrierAtBerth = {};
  else port.arcBerth = new THREE.Vector3(10,0,20);
  port.shipPos.copy(shuttle ? port.getServiceBerth(true) : port.arcBerth);
  port.flightSpeed = 0;
  assert.match(port.togglePortDock(), /锁定/);
  assert.equal(port.disembarkHomeport(), false, 'no A03 entry for twin-arc or shuttle');
}
console.log('PASS · manual + guided service locks, metre walk and scripted return, no ship theft, camera restore, fresh repeat, twin-arc/shuttle denied');

// The same HUD command whitelist used by pointer/touch. Neither setting a
// destination nor booking a seat bypasses a door, walking distance or stop.
for (const [aspect, reduced] of [[16/9,false],[390/844,true]]) {
  const p = makeScene();
  assert.ok(p.prepareHomeportArrival() && p.launchHomeportArrival());
  const tick = n => { for (let i = 0; i < n * 60; ++i) p.advance(1/60); };
  tick(32);
  p.togglePortDock();
  p.camera.aspect = aspect;
  assert.ok(p.disembarkHomeport(reduced));
  const route = p.homeportArrival;
  const before = p.shipPos.clone();
  const visit = route.visit;
  const state = () => visit.read();
  const act = op => assert.ok(walkCommand(p,op),op+' should be offered');
  const deny = op => assert.equal(walkCommand(p,op),false,op+' should be denied');
  deny('select'); deny('board'); deny('inspect');
  act('platform'); tick(2); act('pause'); tick(1);
  assert.ok(state().d > 3 && state().d < 5);
  act('platform'); tick(8);
  act('select'); deny('board'); deny('select');
  tick(5); assert.equal(state().rail.phase,'ready');
  deny('board');
  assert.equal(visit.transferCommand('board'),false,'waiting at a distance is not boarding');
  act('link'); tick(2);
  assert.ok(state().d>15 && !state().atTrain);
  deny('board'); act('pause'); tick(.1); act('link'); tick(5);
  assert.ok(state().atTrain);
  act('board'); deny('off'); deny('ship'); deny('return');
  assert.equal(p.reboardHomeport(),false);
  tick(12);
  assert.ok(state().rail.aboard && Math.abs(state().rail.progress-.5)<.001);
  const midway = route.worldEye.clone();
  visit.walker.key('KeyS',true);
  tick(13);
  assert.ok(route.worldEye.distanceTo(midway) > 30);
  const arrived = route.worldEye.clone();
  act('off'); deny('off'); deny('ship'); deny('inspect'); deny('return');
  tick(.5);
  assert.equal(state().transfer.station,'b07');
  assert.ok(route.worldEye.distanceTo(arrived) < .002, 'door pose joins the platform without a skyline jump');
  assert.equal(state().transfer.d,0);
  assert.equal(p.reboardHomeport(),false);
  let room, eye;
  const r = {autoClear:true,clearDepth(){},render(s,c){room=s;eye=c;}};
  visit.draw(r);
  assert.equal(room.name,'B07_LakesideTransfer');
  assert.ok(room.getObjectByName('Lake_Window').material.transparent);
  assert.ok(r.autoClear && eye.aspect===aspect);
  const trace = room.getObjectByName('Ice_Observed_Trace');
  const booking = room.getObjectByName('A03_Reservation_Trace');
  const initial=trace.material, grey=booking.material;
  assert.ok(Object.keys(state().transfer.rain).length>0);
  assert.ok(visit.transferCommand('deliver')===false);
  assert.ok(room.getObjectByName('H02 / one tapered rain rib'));
  // First visit dry, with no point award or alternative rail charge.
  act('corridor');tick(9);
  assert.equal(state().transfer.district,'h02');
  assert.equal(state().transfer.rain.phase,'waiting');
  deny('deliver');deny('divert');deny('return');
  act('sill');tick(7);
  assert.ok(state().transfer.nearSill);
  assert.equal(state().transfer.rain.phase,'waiting');
  assert.equal(visit.transferCommand('collect'),false);
  act('door');tick(16);
  assert.ok(state().transfer.atDoor,'empty H02 does not gate the return');
  // Reuse A03's original board, then separately take the transit sample.
  act('lookout'); tick(5);
  assert.ok(state().transfer.atDesk);
  const gaze = eye.getWorldDirection(new THREE.Vector3());
  const line = new THREE.Vector3(2.5,1.9,-8.4).sub(eye.position).normalize();
  assert.ok(gaze.dot(line)>.99,'the guided walk must finish facing the board, not the wall');
  deny('reserve');
  assert.equal(visit.transferCommand('reserve'),false);
  act('inspect'); tick(.1);
  assert.notEqual(trace.material,initial);
  deny('inspect'); deny('return');
  act('reserve'); tick(.1);
  assert.notEqual(booking.material,grey);
  deny('reserve'); deny('return');
  assert.equal(state().transfer.rain.phase,'waiting','a route-board read cannot produce a local receipt');
  visit.walker.key('KeyS',true);tick(.5);visit.walker.key('KeyS',false);
  assert.ok(state().transfer.atDesk && !state().transfer.atRack);
  // The information zone is wider than the actual visible sample socket.
  deny('collect');assert.equal(visit.transferCommand('collect'),false);
  act('lookout');tick(1.5);
  assert.ok(state().transfer.atRack);
  visit.walker.key('KeyW',true);tick(.4);visit.walker.key('KeyW',false);
  assert.ok(!state().transfer.atDesk && state().transfer.atRack,
    'an unobstructed hand at the physical socket need not face the earlier board');
  act('collect');
  assert.equal(state().transfer.rain.phase,'waiting');
  assert.ok(state().transfer.rain.inHand);
  deny('collect');deny('deliver');deny('divert');
  // Reach is based on actual public-side feet, not camera.
  act('corridor');tick(6);
  deny('deliver');deny('divert');
  act('sill');tick(7);
  assert.ok(state().transfer.nearSill);
  act('deliver');
  assert.equal(state().transfer.rain.phase,'delivered');
  assert.equal(state().transfer.rain.waterline,false);
  deny('deliver');act('divert');deny('divert');
  assert.equal(state().transfer.rain.phase,'recorded');
  assert.equal(state().transfer.rain.waterline,true);
  assert.ok(state().transfer.rain.rainElapsed<.1);
  act('door');tick(16);
  assert.ok(state().transfer.atDoor);
  assert.equal(state().transfer.rain.rainElapsed,6);
  act('corridor');tick(9);act('sill');tick(7);
  assert.equal(state().transfer.rain.phase,'recorded');
  assert.equal(state().transfer.rain.rainElapsed,6,'returning cannot restart the curtain');
  deny('divert');
  act('door');tick(16);
  act('return');deny('off');
  tick(25); act('off'); tick(.5);
  assert.equal(state().transfer.station,'a03');
  assert.ok(state().atLookout && !state().rail.aboard && state().rail.completed===2);
  assert.ok(before.equals(p.shipPos) && p.dockedAtPort);
  deny('ship'); act('gate'); tick(12); act('ship');
  assert.equal(room.children.length,0);
  assert.match(p.togglePortDock(),/已释放/);
  assert.deepEqual(p.archiveStore.ports,['homeport'],'reading the board is not a delivery');
}
console.log('PASS · desktop + portrait A03 → board → B07 → inspect and reserve → A03 → ship → release; no automatic delivery');

// A prior wonder lock may survive free flight. Accelerated orbital motion must
// still move the planet but cannot tow a ship through a closed berth lock.
const orbitTick = new Function('THREE', 'dt', 'isMacroView',
  body(sceneSource, '    if (this.systemGroup.visible && this.orbitBodies.length > 0 && this.timeScale > 0) {', '\n    }'));
for (const rate of [8, 10]) for (const mobile of [false, true]) {
  const ship=makeScene(), mesh=new THREE.Group();
  mesh.position.set(250,0,0);
  Object.assign(ship, {systemGroup:{visible:true},flightController:new FlightController(), cameraMode:'chase',
    flightSpeed:0,orbitBodies:[{
        item:{spec:{id:'prior-celestial',name:'prior target',radius:20},mesh},holdStart:true,center:new THREE.Vector3(),
        e:0,inc:0,node:0,M:0,a:250,omega:.07
    }]});
  const station=ship.colonyStationGroup;
  station.add(ship.homeportRingRoot);
  if (mobile) {
    station.position.set(0,0,100);
    ship.orbitBodies.unshift({
      item:{spec:{id:'imp-station'},mesh:station},holdStart:true,center:new THREE.Vector3(),
      e:0,inc:0,node:0,M:Math.PI/2,a:100,omega:.02
    });
  }
  ship.shipPos.copy(ship.getServiceBerth());
  // Aim at a planet while within service range. N starts approach;
  // tapping N again before the next flight step leaves that target selected.
  ship.wonderMeshes=ship.orbitBodies.map(body => body.item);
  assert.equal(ship.approachWonder('prior-celestial')?.id, 'prior-celestial');
  assert.ok(ship.stopApproach());
  assert.equal(ship.lockedWonderId, 'prior-celestial');
  assert.equal(ship.setTimeScale(rate),rate);
  assert.match(ship.togglePortDock(),/锁定/);
  const camOffset=ship.camera.position.clone().sub(ship.shipPos);
  const planet=mesh.position.clone();
  const initialPort=station.position.clone();
  const aligned=()=>ship.shipPos.distanceTo(ship.getServiceBerth())<1e-8;
  const restored=()=>ship.camera.position.clone().sub(ship.shipPos).distanceTo(camOffset)<1e-8;
  const tick=()=>orbitTick.call(ship,THREE,1/60,false);
  tick();
  assert.ok(mesh.position.distanceTo(planet)>.1);
  if(mobile) assert.ok(station.position.distanceTo(initialPort)>.1);
  assert.ok(aligned(),'manual berth must not follow old orbital target');
  assert.ok(restored());
  assert.ok(ship.disembarkHomeport());
  tick();
  assert.ok(aligned(),'A03 walker is anchored to the same moving berth');
  assert.ok(ship.reboardHomeport());
  assert.ok(restored(),'restored camera respects the moving berth');
  assert.match(ship.togglePortDock(),/释放/);
  const from=ship.shipPos.clone(), tracked=mesh.position.clone();
  tick();
  assert.ok(ship.shipPos.clone().sub(from).distanceTo(mesh.position.clone().sub(tracked))<1e-8,'free flight can still follow moving targets');
}
console.log('PASS · accelerated planetary motion before and during visit, free-flight tracking resumes');

for(const carried of [false,true]) {
  const port=makeScene();
  port.cameraMode='bridge';
  port.shipPos.copy(port.getServiceBerth());
  port.flightSpeed=0;
  assert.match(port.togglePortDock(),/锁定/);
  const depart=()=>{
    assert.ok(port.disembarkHomeport());
    const act=(command, seconds=0)=>{
      assert.ok(walkCommand(port,command),command+' permitted');
      for(let i=0;i<60*seconds;i++)port.advance(1/60);
    };
    const read=()=>port.homeportArrival.visit.read();
    act('platform',8); act('select',5);act('link',6);act('board',25);act('off');
    return {act,read};
  };
  let {act,read}=depart();
  if(carried){
    act('lookout',5);act('collect');act('corridor',9);act('sill',7);
    assert.ok(read().transfer.rain.inHand,'wake may leave without unloading or waiting');
    assert.equal(read().transfer.rain.phase,'waiting');
    act('door',16);
  }
  assert.ok(!read().transfer.seen,'you do not need to read the route board to leave');
  act('reserve');act('return',25);assert.equal(read().transfer.rain.inHand,false);act('off');act('gate',12);act('ship');
  assert.match(port.togglePortDock(),/释放/);
  assert.deepEqual(port.archiveStore.ports,['homeport']);
  assert.match(port.togglePortDock(),/锁定/);
  ({act,read}=depart());
  assert.equal(read().transfer.rain.inHand,false,'new shore visit has no carried specimen');
  assert.equal(read().transfer.rain.phase,'waiting');
  act('lookout',5);act('collect',.1);act('corridor',6);act('sill',7);act('deliver');act('divert');
  assert.equal(read().transfer.rain.phase,'recorded');
  assert.equal(read().transfer.rain.waterline,true);
  act('door',16);act('reserve');act('return',25);assert.equal(read().transfer.rain.inHand,false);act('off');act('gate',12);act('ship');
  assert.equal(port.homeportArrival,null);
  assert.match(port.togglePortDock(),/释放/);
  assert.deepEqual(port.archiveStore.ports,['homeport','homeport'],'only actual docks invoke existing rewards');
  assert.match(port.togglePortDock(),/锁定/);
  ({read}=depart());
  assert.equal(read().transfer.rain.phase,'waiting','visit-only preview intentionally resets after returning to ship');
  assert.equal(read().transfer.rain.waterline,false);
}
console.log('PASS · abandon with/without sample, restore controls, no new credit path, honest visit-only reset');
