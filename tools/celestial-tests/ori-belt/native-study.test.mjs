// Lifecycle and original sample-count regression only; no browser is run.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { createNativeStudyOpener } from '../../../src/celestial-observers/ori-belt/native-study.mjs';
import { openNativeStudy } from '../../../src/celestial-observers/ori-belt/index.js';
import { debris } from '../../../src/celestial-observers/ori-belt/drift.js';

const ID = 'ori-belt', SYSTEM = 'ancient-gate', ROUTE = 'deep-approach:' + ID;
function fixture() {
  const calls = [], styles = new Set(), state = { dialog: null };
  const doc = {
    defaultView: {},
    body: {},
    head: { append: (sheet) => styles.add(sheet) },
    createElement: (tag) => {
      assert.equal(tag, 'style');
      return { dataset: {}, remove() { styles.delete(this); } };
    },
    getElementById: (id) => id === 'ori-belt-view' ? state.dialog : null,
  };
  const trigger = {
    ownerDocument: doc,
    isConnected: true,
    closest: () => null,
    focus: () => calls.push('focus'),
  };
  doc.activeElement = trigger;
  const mesh = new T.Group();
  const stock = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 460);
  mesh.add(stock); mesh.userData.rockInst = stock;
  const dive = { active: true, bodyId: ID, systemId: SYSTEM, mode: 'body:' + ID, paused: false };
  const scene = {
    wonderDive: dive,
    currentSystemId: SYSTEM,
    warpState: 'idle',
    wonderMeshes: [{ spec: { id: ID, count: 460 }, mesh }],
  };
  const args = { doc, scene, trigger, resetInput: () => calls.push('input'), onExit: () => calls.push('exit') };
  const open = createNativeStudyOpener((document, exit, options) => {
    assert.equal(document, doc);
    assert.equal(options.native, true);
    assert.equal(dive.paused, true);
    assert.equal(styles.size, 1);
    state.dialog = { exit };
    return {
      dispose() { calls.push('dispose'); state.dialog = null; },
      probe: () => ({ width: 640, height: 360, fragments: 8802, zoom: 1, band: 0, view: 0 }),
    };
  }, 'scoped');
  return { state, doc, trigger, scene, dive, args, open, styles, calls };
}
test('only the exact active Explore route owns the study', () => {
  const f = fixture();
  f.scene.wonderDive.bodyId = 'ori-gate';
  assert.equal(f.open(f.args), null);
  assert.equal(openNativeStudy(f.args), null);
  f.scene.wonderDive.bodyId = ID;
  f.scene.currentSystemId = 'imperial-core';
  assert.equal(f.open(f.args), null);
  f.scene.currentSystemId = SYSTEM;
  f.scene.warpState = 'accelerating';
  assert.equal(f.open(f.args), null);
  f.scene.warpState = 'idle';
  f.scene.telescopeTarget = {};
  assert.equal(f.open(f.args), null);
  f.scene.telescopeTarget = null;
  f.scene.wonderMeshes[0].mesh.userData.rockInst.count = 459;
  assert.equal(f.open(f.args), null);
  assert.equal(f.styles.size, 0);
  assert.equal(f.dive.paused, false);
  assert.deepEqual(f.calls, []);
});
test('holds the exact flight, refuses duplicate dialog, disposes, restores and returns focus once', () => {
  const f = fixture();
  const study = f.open(f.args);
  assert.ok(study.isOpen());
  assert.equal(study.route, ROUTE);
  assert.equal(study.kind, 'native-instrument');
  assert.equal(study.getReadout().fragments, 8802);
  assert.equal(f.open(f.args), null);
  assert.equal(f.dive.paused, true);
  const finish = f.state.dialog.exit;
  finish();
  finish();
  assert.equal(study.close(), false);
  assert.equal(study.sync(), false);
  assert.equal(study.getReadout(), null);
  assert.equal(f.dive.paused, false);
  assert.equal(f.styles.size, 0);
  assert.deepEqual(f.calls, ['input', 'dispose', 'focus', 'input', 'exit']);
  f.dive.paused = true;
  const reopen = f.open(f.args);
  assert.equal(reopen.getReadout().view, 0);
  assert.equal(reopen.getReadout().zoom, 1);
  reopen.close({ restoreFocus: false });
  assert.equal(f.dive.paused, true);
  assert.equal(f.calls.filter((c) => c === 'focus').length, 1);
  assert.equal(f.calls.filter((c) => c === 'exit').length, 2);
});
test('route replacement tears down without changing or stealing focus from the new scene', () => {
  const f = fixture(), s = f.open(f.args);
  f.scene.wonderDive = { ...f.dive, paused: false, bodyId: 'ori-gate' };
  assert.equal(s.sync(), false);
  assert.equal(f.scene.wonderDive.paused, false);
  assert.equal(f.styles.size, 0);
  assert.deepEqual(f.calls, ['input', 'dispose', 'input', 'exit']);
});
test('startup failure leaves no style or borrow of flight pause and does not report a completed session', () => {
  const f = fixture(), open = createNativeStudyOpener(() => { throw Error('mock WebGL failure'); }, '');
  assert.throws(() => open(f.args), /mock WebGL failure/);
  assert.equal(f.dive.paused, false);
  assert.equal(f.styles.size, 0);
  assert.deepEqual(f.calls, ['input', 'focus', 'input']);
});
test('the actual original outcrop sampler still supplies 8802 fragments and the 782 filtered subset', () => {
  const root = new T.Group();
  const u = { solar: { value: new T.Vector3(0.49, 0.247, -0.82).normalize() } };
  const field = debris(root, u);
  const submitted = () => {
    let count = 0;
    root.traverseVisible((o) => { if (o.isMesh) count += o.isInstancedMesh ? o.count : 1; });
    return count;
  };
  assert.equal(field.total, 8802); assert.equal(submitted(), field.total);
  field.small.visible = false;
  assert.equal(field.large, 782); assert.equal(submitted(), field.large);
});
