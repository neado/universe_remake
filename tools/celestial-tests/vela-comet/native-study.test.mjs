// Programmatic adapter/lifecycle and projection checks, not native captures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openNativeStudy } from '../../../src/celestial-observers/vela-comet/native-study.mjs';
import { openVelaComet } from '../../../src/celestial-observers/vela-comet/index.mjs';
import { frame, dot } from '../../../src/celestial-observers/vela-comet/nucleus.mjs';
import { target, measure, preset } from '../../../src/celestial-observers/vela-comet/survey.mjs';

const fixtureScene = () => ({
  currentSystemId: 'vela-pulsar', warpState: 'idle', telescopeTarget: null,
  wonderDive: { active: true, systemId: 'vela-pulsar', bodyId: 'vela-comet', mode: 'body:vela-comet' },
  wonderMeshes: [{ spec: { id: 'vela-comet', isComet: true }, mesh: { isObject3D: true } }],
});

function mockDocument() {
  let appended = 0, openerFocusCalls = 0, resizeReleases = 0, last, doc;
  class Node {
    constructor() { this.ownerDocument = doc; this.dataset = {}; this.style = {}; this.childNodes = []; this.attrs = {}; }
    get isConnected() { return this === opener || Boolean(this.parentNode?.isConnected); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    addEventListener() {}
    append(node) { this.childNodes.push(node); node.parentNode = this; }
    remove() {
      if (this.parentNode) {
        const siblings = this.parentNode.childNodes;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentNode = null;
      }
    }
    attachShadow() {
      const nodes = new Map();
      const root = { querySelector: k => {
        if (!nodes.has(k)) {
          const el = new Node();
          el.clientWidth = 1600;
          el.clientHeight = 900;
          // Force the component's documented, safely closable fallback.
          el.getContext = () => null;
          nodes.set(k, el);
        }
        return nodes.get(k);
      } };
      this.shadowRoot = root;
      return root;
    }
    showModal() { this.open = true; }
    close() { this.open = false; this.onclose?.(); }
    focus() { if (this === opener) ++openerFocusCalls; doc.activeElement = this; }
  }
  const body = new Node(), opener = new Node();
  const append = body.append.bind(body);
  body.append = node => { ++appended; last = node; append(node); };
  doc = {
    body, activeElement: opener, createElement: () => new Node(),
    defaultView: {
      console: { error() {} },
      requestAnimationFrame() { return 1; },
      cancelAnimationFrame() {},
      ResizeObserver: class { observe() {} disconnect() { ++resizeReleases; } },
    },
  };
  body.ownerDocument = opener.ownerDocument = doc;
  return { doc, opener, state: () => ({ appended, openerFocusCalls, resizeReleases, last }) };
}

test('only this actual Explore comet dive can open the embedded study', () => {
  const { doc, state } = mockDocument();
  const s = fixtureScene();
  for (const diff of [
    { currentSystemId: 'imperial-core' }, { warpState: 'launch' }, { telescopeTarget: {} },
    { wonderMeshes: [] }, { wonderMeshes: [{ spec: { id: 'vela-comet', isComet: false }, mesh: { isObject3D: true } }] },
    { wonderDive: null }, { wonderDive: { ...s.wonderDive, active: false } },
    { wonderDive: { ...s.wonderDive, systemId: 'cygnus-binary' } },
    { wonderDive: { ...s.wonderDive, bodyId: 'vela-lava' } },
    { wonderDive: { ...s.wonderDive, mode: 'body:vela-lava' } },
  ]) assert.equal(openNativeStudy({ doc, scene: { ...s, ...diff } }), null);
  assert.equal(openNativeStudy({ doc, scene: s, trigger: { ownerDocument: {} } }), null);
  assert.equal(state().appended, 0);
});

test('embed once, cleanup once, restore focus via shared HUD callback, reopen on default station', () => {
  const { doc, opener, state } = mockDocument();
  const scene = fixtureScene(), reasons = [];
  const options = { doc, scene, trigger: opener, onExit: r => { reasons.push(r); opener.focus(); } };
  const first = openNativeStudy(options);
  assert.ok(first);
  assert.equal(openNativeStudy(options), first);
  const { last } = state();
  assert.equal(last.dataset.nativeStudy, 'vela-comet');
  assert.equal(last.dataset.station, 'split');
  const dom = last.childNodes[0].shadowRoot;
  assert.equal(dom.querySelector('#range').value, 8);
  assert.equal(dom.querySelector('#age').value, 0);
  assert.equal(dom.querySelector('#flow').attrs['aria-pressed'], 'false');
  assert.equal(state().openerFocusCalls, 0);
  dom.querySelector('#exit').onclick(); // same binding as the real exit button
  first.close();
  assert.deepEqual(reasons, ['exit']);
  assert.equal(doc.body.childNodes.length, 0);
  assert.equal(state().resizeReleases, 1);
  assert.equal(state().openerFocusCalls, 1); // adapter/component never calls focus on the opener
  scene.wonderDive = { ...scene.wonderDive };
  const reopened = openNativeStudy(options);
  assert.notEqual(reopened, first);
  assert.equal(state().last.dataset.station, 'split');
  reopened.close('route');
  assert.deepEqual(reasons, ['exit', 'route']);
});

test('old standalone callers still own their original standalone focus behavior', () => {
  const { doc, state } = mockDocument();
  const original = openVelaComet({ ...target, doc });
  assert.ok(original);
  assert.equal(state().last.dataset.nativeStudy, undefined);
  assert.equal(openNativeStudy({ doc, scene: fixtureScene() }), null);
  original.close();
  assert.equal(state().openerFocusCalls, 1);
});

test('the original second station computes 31.6° at 8 U and changes when actually resampled', () => {
  const width = 1600, height = 900, aspect = width / height;
  const v = preset(1);
  const [right, up] = frame(v.yaw, v.pitch, v.roll);
  const center = [v.cx - dot(v.aim, right) * v.zoom / aspect, v.cy - dot(v.aim, up) * v.zoom];
  const project = p => [center[0] + dot(p, right) * v.zoom / aspect, center[1] + dot(p, up) * v.zoom];
  assert.deepEqual([3, 8, 12].map(range => measure(project, width, height, range).angle.toFixed(1)),
    ['20.2', '31.6', '41.3']);
});
