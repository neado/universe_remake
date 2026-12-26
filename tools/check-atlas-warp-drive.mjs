/**
 * 主图谱系内跃迁与系外跃迁统一导演自动化门禁（纯 Node，零 GPU 依赖）
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createIntraWarp, createInterstellarWarp, orbitArrivalScale } from '../src/scene/atlas-warp-fx.js';
import { createCosmicCruiser } from '../src/scene/cosmic-cruiser.js';
import { advanceWarpDust, createWarpDust, stellarDrive } from '../src/scene/warp-dust.js';
import { createWarpExitRing } from '../src/scene/warp-exit-ring.js';
import {
  buildInterstellarWarpTargets,
  buildIntraSystemWarpTargets,
  createAtlasWarpDrive,
} from '../src/scene/atlas-warp-drive.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { SOLAR_BODIES } from '../src/world-data.js';

const passed = [];
function run(name, fn) {
  fn();
  passed.push(name);
}

run('warp particles accelerate through ignition, step independently of FPS and share the exit crest', () => {
  assert.equal(stellarDrive('charging',0),0);
  assert.ok(Math.abs(stellarDrive('charging',1)-stellarDrive('streaking',0))<.009);
  assert.ok(stellarDrive('streaking',.135)>stellarDrive('streaking',.5));
  assert.ok(Math.abs(stellarDrive('streaking',1)-stellarDrive('exit',0))<1e-6);
  assert.equal(stellarDrive('exit',1),0);
  const field = createWarpDust(THREE);
  const {uTravel,uOpacity} = field.material.uniforms;
  const seed = field.instanceMatrix.version;
  for (let i=0;i<30;i++) advanceWarpDust(field,1/30,1);
  const oneSecond = uTravel.value;
  uTravel.value=0;
  for (let i=0;i<120;i++) advanceWarpDust(field,1/120,1);
  assert.ok(Math.abs(oneSecond-uTravel.value)<1e-6);
  assert.equal(seed,field.instanceMatrix.version);
  advanceWarpDust(field,1/60,0);
  assert.equal(field.visible,false);
  assert.equal(uOpacity.value,0);
  const ring = createWarpExitRing();
  const flecks = ring.getObjectByName('WarpWaveSparks');
  assert.equal(flecks.material.uniforms.uProgress,ring.material.uniforms.uProgress);
  assert.equal(flecks.material.uniforms.uTime,ring.material.uniforms.uTime);
});

run('ribbon streams follow the sculpted lips and discharge along the hull axis', () => {
  const ship = createCosmicCruiser(new THREE.Scene());
  const pivot = ship.root.getObjectByName('Starship_RibbonPivot');
  const pulse = ship.shipPivot.userData.ribbonPulse;
  ship.setWarpEnvelope(.9,0,1);
  const streams = pivot.children.map(b=>b.getObjectByName('RibbonIonStream'));
  for (let step=0;step<60;step++) {
    ship.shipPivot.userData.advance(1/60,1.7);
    ship.setWarpEnvelope(.9,step/60,1);
    for (const stream of streams) {
      assert.ok(stream.visible);
      const {uRail,uAft,uAngle} = stream.material.uniforms;
      assert.ok(uRail.value.every(v=>v.length()>.6 && v.length()<3.1));
      const axis=uAft.value.clone().applyQuaternion(stream.parent.quaternion).applyQuaternion(pivot.quaternion);
      assert.ok(axis.distanceTo(new THREE.Vector3(0,0,-1))<1e-6);
      assert.ok(Math.abs(pulse.x-(uAngle.value-.165*.14))<1e-6);
    }
  }
  assert.ok(pulse.x>0 && pulse.y===1);
  ship.setWarpEnvelope(null);
  assert.ok(streams.every(s=>!s.visible) && pulse.y===0);
  ship.setWarpEnvelope(.8,1,1);
  assert.ok(streams.every(s=>s.visible && s.parent.children.length===1));
});

run('filigree flagship keeps sculpted sections closed and stages independent', () => {
  const live = createCosmicCruiser(new THREE.Scene());
  const next = createCosmicCruiser(new THREE.Scene());
  const model = live.root.getObjectByName('FrostFiligreeStarship');
  assert.equal(model.userData.preset, 'filigree-star');
  const rings = model.getObjectByName('Starship_RibbonPivot');
  assert.equal(rings.children.length, 3);
  const { geometry } = rings.children[0];
  const { position, normal } = geometry.attributes;
  assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
  const at = i => new THREE.Vector3().fromBufferAttribute(position, i);
  assert.ok(at(0).equals(at(7)));
  assert.ok(Math.abs(at(0).distanceTo(at(6)) - .084) < 1e-6);
  assert.ok(Math.abs(at(0).x - 2.7667) < 1e-6);
  for (let i = 0; i < 8; i++) assert.ok(at(i).equals(at(position.count - 8 + i)));
  for (let i = 0; i < 3; i++) {
    assert.equal(rings.children[i].geometry, geometry);
    assert.equal(rings.children[i].renderOrder, 1);
    assert.ok(rings.children[i].material.depthTest && rings.children[i].material.depthWrite);
    assert.equal(rings.children[i].rotation.y, i * Math.PI * 2 / 3);
  }
  const shell = model.getObjectByName('FiligreeStar_CrystalShell');
  const preview = next.root.getObjectByName(shell.name);
  assert.equal(shell.geometry.attributes.position.count, 720);
  assert.notEqual(shell.geometry, preview.geometry);
  const start = rings.rotation.y;
  live.setManualPose(new THREE.Vector3(), new THREE.Quaternion(), .03, 1.6);
  assert.ok(rings.rotation.y > start);
  assert.equal(shell.material.uniforms.uThrust.value, 1);
  assert.equal(preview.material.uniforms.uThrust.value, 0);
  live.update(.03, { active: false });
  assert.ok(!live.root.visible && !live.trailLine.visible);
});

run('intra-system and interstellar target catalogs cover stars, planets, moons, and exo-systems', () => {
  const solTargets = buildIntraSystemWarpTargets(null, SOLAR_BODIES);
  assert(solTargets.some((t) => t.id === 'sol-star' && t.isStar));
  assert(solTargets.some((t) => t.id === 'earth' && !t.isMoon));
  assert(solTargets.some((t) => t.id === 'europa' && t.isMoon && t.parentId === 'jupiter'));
  assert(solTargets.length >= 25);

  const trappist = STAR_SYSTEMS_CATALOG.find((s) => s.id === 'trappist-1');
  const exoTargets = buildIntraSystemWarpTargets(trappist, SOLAR_BODIES);
  assert(exoTargets.some((t) => t.isStar));
  assert(exoTargets.some((t) => t.systemId === 'trappist-1' && !t.isStar));

  const interstellar = buildInterstellarWarpTargets(STAR_SYSTEMS_CATALOG, 'sol');
  assert(interstellar.some((s) => s.id === 'sol' && s.current === true));
  assert(interstellar.some((s) => s.id === 'trappist-1' && s.current === false));
});

run('three-stage interstellar warp triggers prewarm once, switches once, and decelerates cleanly', () => {
  let prewarmCalls = 0;
  let switchCalls = 0;
  let completeCalls = 0;
  const phasesSeen = new Set();

  const drive = createAtlasWarpDrive({
    onPrewarm: () => { prewarmCalls += 1; },
    onSwitchDestination: () => { switchCalls += 1; },
    onComplete: () => { completeCalls += 1; },
  });

  assert.equal(drive.start({ id: 'trappist-1', name: 'TRAPPIST-1', accentHex: '#ff8a5c' }, { mode: 'interstellar' }), true);
  let maxFovBoost = 0;
  let maxExitOffset = 0;
  for (let i = 0; i < 240; i += 1) {
    const f = drive.step(1 / 60);
    if (f.active) {
      phasesSeen.add(f.phase);
      maxFovBoost = Math.max(maxFovBoost, f.fovBoost);
      maxExitOffset = Math.max(maxExitOffset, f.exitOffsetZ);
    } else {
      break;
    }
  }

  assert.equal(drive.isActive(), false);
  assert.equal(prewarmCalls, 1);
  assert.equal(switchCalls, 1);
  assert.equal(completeCalls, 1);
  assert.deepEqual([...phasesSeen], ['charging', 'streaking', 'exit']);
  assert(maxFovBoost >= 18);
  assert(maxExitOffset >= 80);
});

run('local flight stays in the chart for 1.4s then brakes cubically over one second', () => {
  for (const [body, range] of [[{ isStar: true }, 700], [{ isMoon: true }, 450], [{}, 600]]) {
    let switches = 0;
    const drive = createAtlasWarpDrive({ onSwitchDestination: () => switches++ });
    drive.start(body);
    assert.equal(drive.start(body), false);
    for (let i = 0; i < 5; i++) drive.step(.25);
    assert.equal(switches, 0);
    assert.equal(drive.step(.15).exitOffsetZ, range);
    drive.step(.25);
    assert.ok(Math.abs(drive.step(.25).exitOffsetZ - range / 8) < 1e-6);
    assert.equal(switches, 1);
    drive.step(.25);
    assert.equal(drive.step(.25).active, false);
    assert.equal(drive.getSnapshot().exitOffsetZ, 0);
  }
});

run('a long GPU wait in charge cannot consume the flyby or the arrival', () => {
  let warmed = 0;
  const drive = createAtlasWarpDrive({ onPrewarm: () => warmed++ });
  drive.start({ id: 'mars' });
  assert.equal(drive.step(.12).phase, 'charging');
  const frame = drive.step(1.6);
  assert.equal(frame.phase, 'streaking');
  assert.equal(frame.phaseProgress, 0);
  assert.equal(warmed, 1);
  assert.equal(drive.step(1.6).phase, 'streaking');
  assert.equal(drive.step(NaN).phase, 'streaking');
});

run('chart camera bends toward the live moon and the chase effects follow the ship', () => {
  const rig = createIntraWarp();
  const camera = new THREE.PerspectiveCamera(45, 1.6, .1, 9000);
  camera.position.z = 160;
  const parent = new THREE.Group(), model = new THREE.Group();
  parent.add(model);
  const cruiser = createCosmicCruiser(new THREE.Scene());
  const data = { cosmicCruiser: cruiser, moonsAll: [{ id: 'moon', model }] };
  const target = { id: 'moon', isMoon: true, body: { radius: .5 } };
  const drive = createAtlasWarpDrive();
  drive.start(target);
  rig.begin(camera, data, target);
  const state = { view: 'solar', warpCamera: 'first' };
  const frame = dt => rig.pose(camera, data, state, drive.step(dt), null, null, dt);
  for (let i = 0; i < 4; i++) frame(.25);
  assert.ok(camera.position.x > 5, 'expected lateral motion on the curve');
  assert.equal(cruiser.root.visible, false);
  const before = camera.position.z;
  parent.position.set(24, 0, 5);
  state.warpCamera = 'third';
  frame(.25);
  assert.ok(camera.position.z < before);
  const direction = model.getWorldPosition(new THREE.Vector3()).sub(camera.position).normalize();
  const bearing = camera.getWorldDirection(new THREE.Vector3()).dot(direction);
  assert.ok(bearing > .88 && bearing < .999, 'target must be ahead but not locked to screen centre');
  const fx = cruiser.root.getObjectByName('Ship_AtmoDiveFx');
  assert.ok(cruiser.root.visible && fx.visible && fx.children.length === 3);
  assert.equal(cruiser.trailLine.visible, false);
  cruiser.setWarpEnvelope(null);
  assert.equal(fx.visible, false);
  rig.clear();
  rig.dispose();
});

run('close preview accelerates along the arc without backing away or centring the body', () => {
  const rig = createIntraWarp(), drive = createAtlasWarpDrive();
  const camera = new THREE.PerspectiveCamera(34, 1.6, .1, 9000);
  camera.position.z = 12;
  const object = new THREE.Group(), body = { id: 'mars', radius: .7 };
  const data = { planets: [{ body, object }] }, state = { view: 'solar', warpCamera: 'first' };
  const prior = camera.position.clone(), relative = new THREE.Vector3(), screen = new THREE.Vector3();
  let distance = 12, first = 0, last = 0, sweep = 0;
  rig.begin(camera, data, body);
  drive.start(body);
  for (let i = 1; i < 84; ++i) {
    // During ignition even slow orbital drift can outrun quadratic acceleration.
    object.position.set(.004 * i, 0, -.012 * i);
    rig.pose(camera, data, state, drive.step(1 / 60), null, null, 1 / 60);
    camera.updateMatrixWorld();
    relative.subVectors(camera.position, object.position);
    assert(relative.length() < distance, 'close on a moving body from the first frame');
    distance = relative.length();
    sweep = Math.max(sweep, Math.abs(screen.copy(object.position).project(camera).x));
    if (i <= 20) first += prior.distanceTo(relative);
    if (i > 63) last += prior.distanceTo(relative);
    prior.copy(relative);
  }
  assert(last > first * 3 && sweep > .2 && sweep < 1);
  const previousView = camera.quaternion.clone();
  const stage = new THREE.Group(), primary = new THREE.Group(), orbitSky = new THREE.Group();
  stage.scale.setScalar(.06);
  primary.position.set(0, -350, -1200);
  stage.add(primary, orbitSky);
  const arrival = { grandOrbit: { group: stage, primary }, orbitSky };
  const eye = new THREE.Vector3(0, 1, 600);
  rig.pose(camera, arrival, { view: 'orbit', player: { camera: 'first' } }, drive.step(.017),
    eye, new THREE.Vector3(0, -2, 540), .017);
  camera.updateMatrixWorld();
  const projected = primary.getWorldPosition(new THREE.Vector3()).project(camera);
  assert(Math.hypot(projected.x - screen.x, projected.y - screen.y) < .01, 'image-plane continuity');
  assert(previousView.angleTo(orbitSky.quaternion.clone().invert().multiply(camera.quaternion)) < 1e-5);
  rig.dispose();
});

run('interstellar warp mirrors Explore WarpCosmosField with cruiser and zero white fog shell', () => {
  const inter = createInterstellarWarp();
  const drive = createAtlasWarpDrive();
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 9000);
  const dest = { id: 'sol', name: '太阳系 · Sol', accentHex: '#ffd898' };
  assert.equal(inter.hasWhiteFogShell, false);
  assert.equal(inter.cosmosField.galaxies.length, 5);
  assert.equal(inter.cosmosField.nebulae.length, 6);
  let dust;
  inter.warm({compile(scene) {
    scene.traverse(obj => {
      if (obj.isInstancedMesh && obj.material.uniforms?.uTravel && obj.material.uniforms?.uStretch) dust=obj;
    });
  }});
  assert(dust && dust.count>0 && dust.geometry.type==='PlaneGeometry');
  assert(!inter.cosmosField.group.children.some(o=>o.isInstancedMesh && o.geometry.type==='BoxGeometry'));
  const version = dust.instanceMatrix.version;

  drive.start(dest, { mode: 'interstellar' });
  inter.begin(camera, dest);
  let sawStreakingCruiser = false;
  let sawCosmosVisible = false;
  let sawDust = false;
  for (let i = 0; i < 210; i += 1) {
    const f = drive.step(1 / 60);
    inter.step(camera, f, 1 / 60);
    if (f.phase === 'streaking') {
      if (inter.cruiser.root.visible) sawStreakingCruiser = true;
      if (inter.cosmosField.group.visible) sawCosmosVisible = true;
      const { uTravel, uOpacity, uAccent } = dust.material.uniforms;
      if (dust.visible && uTravel.value > 0 && uOpacity.value > .1) {
        assert(uAccent.value.equals(new THREE.Color(dest.accentHex)));
        sawDust = true;
      }
    }
    if (!f.active) break;
  }
  assert.ok(sawStreakingCruiser, '系外跃迁巡航期应展示追尾白玉探索星舰');
  assert(sawDust && !dust.visible && dust.instanceMatrix.version === version);
  assert.ok(sawCosmosVisible, '系外跃迁巡航期应展示探索版同款 WarpCosmosField 星系群与星云');
  assert.equal(inter.isActive, false, '跃迁结束后应自动清理隐藏');
  assert.equal(inter.cruiser.root.visible, false, '跃迁结束后星舰应隐藏');
  inter.dispose();
});

run('the interstellar transfer stays covered and the chase ship recedes through braking', () => {
  const rig = createInterstellarWarp(), camera = new THREE.PerspectiveCamera(58, 1.6, .1, 9000);
  let switched = false, checked = false;
  const drive = createAtlasWarpDrive({ onSwitchDestination: () => { switched = true; } });
  drive.start({ id: 'sol' }, { mode: 'interstellar' });
  let lastBoost = 0, lastRange = 0;
  for (let i = 0; i < 200; i++) {
    const frame = drive.step(1 / 60);
    rig.step(camera, frame, 1 / 60, true);
    if (!frame.active) break;
    assert(Math.abs(frame.fovBoost - lastBoost) < 1, 'FOV must not jump between phases');
    lastBoost = frame.fovBoost;
    if (switched && !checked) {
      assert(rig.coversChart);
      assert.equal(frame.exitOffsetZ, 124);
      checked = true;
    }
    if (frame.phase === 'exit') {
      const range = -rig.cruiser.root.position.z;
      assert(rig.cruiser.root.visible && !rig.coversChart && range >= lastRange);
      lastRange = range;
    }
  }
  assert(checked && lastRange > 600);
  assert(!rig.coversChart);
  rig.dispose();
});

run('only active, linked flight programs can resolve uniforms early', () => {
  const rig = createIntraWarp();
  let count = 0;
  const program = { program: {}, isReady: () => false, getUniforms() { count++; } };
  const renderer = { properties: { get: () => ({ currentProgram: program }) } };
  rig.prime(renderer);
  assert.equal(count, 0);
  program.isReady = () => true;
  rig.prime(renderer);
  assert.equal(count, 1);
  program.program = undefined;
  rig.prime(renderer);
  assert.equal(count, 1);
  rig.dispose();
});

run('interstellar handoff matches the orbit silhouette and V hides only the ship', () => {
  const warp = createInterstellarWarp();
  const camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 9000);
  const source = createCosmicCruiser(new THREE.Scene());
  source.configure({ scale: 1.4 });
  camera.position.set(4, 3.6, 14.2);
  camera.lookAt(0, -1.6, -32);
  camera.updateMatrixWorld();
  source.setManualPose(new THREE.Vector3(0, 0, 0), new THREE.Quaternion(), .016, 0);
  const ribbons = c => c.root.getObjectByName('Starship_RibbonPivot');
  ribbons(source).rotation.y = 2.3;
  const f = { active: true, mode: 'interstellar', phase: 'charging', phaseProgress: 0,
    progress: 0, destination: { id: 'sirius' } };
  warp.step(camera, f, .016, true, source);
  const ship = warp.cruiser;
  assert.ok(ship.root.visible);
  assert.ok(Math.abs(ribbons(ship).rotation.y - 2.3) < .02);
  assert.equal(ship.root.scale.x, 1.4);
  const eye = source.root.position.clone().project(camera);
  const overlay = ship.root.position.clone().project(new THREE.PerspectiveCamera(52, camera.aspect, .2, 2400));
  assert.ok(Math.hypot(eye.x - overlay.x, eye.y - overlay.y) < 1e-6);
  f.phase = 'streaking';
  f.phaseProgress = f.progress = .5;
  for (const chase of [false, true, false]) {
    warp.step(camera, f, .016, chase);
    assert.equal(ship.root.visible, chase);
    assert.equal(ship.trailLine.visible, false);
    assert.ok(warp.cosmosField.group.visible);
  }
  let releases = 0;
  ribbons(ship).children[0].geometry.addEventListener('dispose', () => releases++);
  warp.clear();
  assert.equal(releases, 0);
  warp.dispose();
  assert.equal(releases, 1);
});

run('reduced motion mode shortens duration and cancel() resets safely', () => {
  let canceled = 0;
  const drive = createAtlasWarpDrive({ onCancel: () => { canceled += 1; } });
  assert.equal(drive.start({ id: 'saturn', name: '土星' }, { mode: 'intra', reducedMotion: true }), true);
  drive.step(0.1);
  assert.equal(drive.cancel(), true);
  assert.equal(canceled, 1);
  assert.equal(drive.isActive(), false);
  assert.equal(drive.getSnapshot().phase, 'idle');

  // 完整减弱动态跃迁应在 < 0.7 秒内结束
  let done = false;
  const quick = createAtlasWarpDrive({ onComplete: () => { done = true; } });
  quick.start({ id: 'saturn', name: '土星' }, { mode: 'intra', reducedMotion: true });
  for (let i = 0; i < 45; i += 1) {
    const frame = quick.step(1 / 60);
    assert.equal(frame.exitOffsetZ + frame.fovBoost + frame.tunnelIntensity + frame.shockGlow, 0);
  }
  assert.equal(done, true);
});

run('intra warp uses pure high-thrust acceleration without screen refraction rift and monotonic arrival magnification', () => {
  const rig = createIntraWarp();
  assert.equal(rig.hasScreenRefraction, false, '星内跃迁禁止使用全屏折射撕裂环');
  const drive = createAtlasWarpDrive();
  drive.start({ id: 'mars', name: '火星' }, { mode: 'intra' });

  let prevSpeed = -1;
  let peakSpeedBeforeExit = 0;
  let exitStartSpeed = null;
  let exitEntryOffset = 0;
  let prevApparentAngle = 0;
  const R = 180;
  const depth = 620;
  const angular = 0.095;

  for (let i = 0; i < 160; i += 1) {
    const f = drive.step(1 / 60);
    if (!f.active) break;
    if (f.phase !== 'exit') {
      assert(f.tunnelIntensity >= prevSpeed - 1e-4, '前段速度包络必须持续平滑加速无断层');
      prevSpeed = f.tunnelIntensity;
      peakSpeedBeforeExit = Math.max(peakSpeedBeforeExit, f.tunnelIntensity);
    } else {
      if (exitStartSpeed === null) {
        exitStartSpeed = f.tunnelIntensity;
        exitEntryOffset = f.exitEntryOffsetZ;
        assert.equal(exitEntryOffset, 600);
        assert(Math.abs(exitStartSpeed - peakSpeedBeforeExit) < 0.06, '交接点速度包络不得跳变');
      }
      const p = f.phaseProgress;
      const mag = orbitArrivalScale(angular, f.exitEntryOffsetZ, R, depth, p);
      const apparentAngle = (mag * R) / (mag * depth + f.exitOffsetZ);
      assert(apparentAngle >= prevApparentAngle - 1e-6, '入轨制动期间行星视角半径必须严格单调迎面放大');
      prevApparentAngle = apparentAngle;
    }
  }
  assert(peakSpeedBeforeExit > 0.95, '全推力冲刺速度包络应达到峰值');
  rig.dispose();
});

run('chart handoff preserves the angular size of distant moons and gas giants', () => {
  for (const [radius, depth, angular] of [[580, 850, .003], [1680, 2100, .08]]) {
    const sample = t => {
      const scale = orbitArrivalScale(angular, 600, radius, depth, t);
      return scale * radius / (scale * depth + 600 * (1 - t) ** 3);
    };
    assert(Math.abs(sample(0) - angular) < 1e-6);
    assert(sample(1 / 60) < angular * 1.5);
    assert(Math.abs(sample(1) - radius / depth) < 1e-6);
  }
});

run('multi-hop intra warp from origin body turns toward destination and bends cleanly around blocking sun and planets', () => {
  const rig = createIntraWarp();
  const drive = createAtlasWarpDrive();
  const camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 9000);

  // 构造对称阻挡场景：太阳位于 (0,0,0) 半径 3.5，火星在 (-45,0,0)，木星在 (+75,0,0)，土星在 (+25,0,1.5)
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(3.5, 8, 8));
  sunCore.position.set(0, 0, 0);
  const marsObj = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 8));
  marsObj.position.set(-45, 0, 0);
  const saturnObj = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8));
  saturnObj.position.set(25, 0, 1.5);
  const jupiterObj = new THREE.Mesh(new THREE.SphereGeometry(2.5, 8, 8));
  jupiterObj.position.set(75, 0, 0);

  const root = new THREE.Scene();
  root.add(sunCore, marsObj, saturnObj, jupiterObj);
  root.updateMatrixWorld(true);

  const data = {
    sunCore,
    planets: [
      { body: { id: 'mars', radius: 1.0 }, object: marsObj, model: marsObj },
      { body: { id: 'saturn', radius: 2.2 }, object: saturnObj, model: saturnObj },
      { body: { id: 'jupiter', radius: 2.5 }, object: jupiterObj, model: jupiterObj },
    ],
  };
  const target = {
    id: 'jupiter',
    body: { id: 'jupiter', radius: 2.5 },
    originBody: { id: 'mars', isStar: false, isMoon: false },
  };
  const state = { view: 'solar', warpCamera: 'third' };

  rig.begin(camera, data, target);
  drive.start(target, { mode: 'intra' });

  // 起飞点必须在火星附近（< 12 单位），而非停留在旧位置 (0,0,0)
  assert(camera.position.distanceTo(marsObj.position) < 12, '离轨连跳应从出发天体火星附近起飞');

  let minSunDist = Infinity;
  let minSaturnDist = Infinity;
  let maxLateralOffset = 0;
  let finalBearing = 0;
  for (let i = 0; i < 82; i += 1) {
    const f = drive.step(1 / 60);
    if (f.phase === 'exit') break;
    rig.pose(camera, data, state, f, null, null, 1 / 60);
    camera.updateMatrixWorld();
    minSunDist = Math.min(minSunDist, camera.position.distanceTo(sunCore.position));
    minSaturnDist = Math.min(minSaturnDist, camera.position.distanceTo(saturnObj.position));
    maxLateralOffset = Math.max(maxLateralOffset, Math.hypot(camera.position.y, camera.position.z));
    const toDest = jupiterObj.position.clone().sub(camera.position).normalize();
    finalBearing = camera.getWorldDirection(new THREE.Vector3()).dot(toDest);
  }

  assert(minSunDist > 10.5, `连续跃迁必须绕开中心太阳防穿模，实测最近距: ${minSunDist.toFixed(2)}`);
  assert(minSaturnDist > 7.5, `连续跃迁必须绕开沿途遮挡行星土星，实测最近距: ${minSaturnDist.toFixed(2)}`);
  assert(maxLateralOffset > 12, `绕飞应走出明显 3D 弧线，实测最大侧偏: ${maxLateralOffset.toFixed(2)}`);
  assert(finalBearing > 0.88, `飞行末段镜头必须明确转向目标木星，实测 bearing: ${finalBearing.toFixed(3)}`);
  rig.dispose();
});

console.log(JSON.stringify({ status: 'PASS', suite: 'atlas-warp-drive', passedCount: passed.length, checks: passed }, null, 2));
