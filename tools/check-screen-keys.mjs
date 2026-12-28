import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const modulePath = resolve(process.cwd(), 'src/ui/screen-keys.js');
const { createScreenKeys } = await import(pathToFileURL(modulePath).href);
assert.equal(typeof createScreenKeys, 'function', 'module must export createScreenKeys');

const events = [];
const screenKeys = createScreenKeys((code, pressed) => events.push([code, pressed]));
assert.ok(screenKeys.keys instanceof Set, 'keys must be a Set');
assert.equal(screenKeys.keys.size, 0, 'keys starts empty');

// Independent keys each produce one down and one up transition.
screenKeys.press('pointer-a', 'KeyW');
screenKeys.press('pointer-b', 'Space');
assert.deepEqual([...screenKeys.keys].sort(), ['KeyW', 'Space']);
screenKeys.release('pointer-a');
screenKeys.release('pointer-b');
assert.deepEqual(events, [['KeyW', true], ['Space', true], ['KeyW', false], ['Space', false]]);

// A shared key remains pressed until its final pointer is released.
events.length = 0;
screenKeys.press('pointer-a', 'KeyW');
screenKeys.press('pointer-b', 'KeyW');
assert.deepEqual(events, [['KeyW', true]], 'second pointer must not duplicate key-down');
screenKeys.release('pointer-a');
assert.deepEqual(events, [['KeyW', true]], 'first release must leave shared key down');
assert.ok(screenKeys.keys.has('KeyW'));
screenKeys.release('pointer-b');
assert.deepEqual(events, [['KeyW', true], ['KeyW', false]]);
assert.equal(screenKeys.keys.size, 0);

// Repeated press by one pointer, unknown release, and repeated clear are idempotent.
events.length = 0;
screenKeys.press('pointer-a', 'KeyA');
screenKeys.press('pointer-a', 'KeyA');
screenKeys.release('missing-pointer');
assert.deepEqual(events, [['KeyA', true]]);
screenKeys.clear();
screenKeys.clear();
assert.deepEqual(events, [['KeyA', true], ['KeyA', false]]);
assert.equal(screenKeys.keys.size, 0);

// Switching a pointer's code releases its previous code before pressing the new one.
events.length = 0;
screenKeys.press('pointer-a', 'KeyW');
screenKeys.press('pointer-a', 'KeyD');
assert.deepEqual(events, [['KeyW', true], ['KeyW', false], ['KeyD', true]]);
assert.deepEqual([...screenKeys.keys], ['KeyD']);
screenKeys.release('pointer-a');
assert.deepEqual(events, [['KeyW', true], ['KeyW', false], ['KeyD', true], ['KeyD', false]]);
assert.equal(screenKeys.keys.size, 0);

// clear models a focus-loss reset and releases each distinct held key once.
events.length = 0;
screenKeys.press('pointer-a', 'KeyW');
screenKeys.press('pointer-b', 'KeyW');
screenKeys.press('pointer-c', 'Space');
screenKeys.clear();
assert.deepEqual([...screenKeys.keys], []);
assert.deepEqual(events, [
  ['KeyW', true],
  ['Space', true],
  ['KeyW', false],
  ['Space', false],
]);
screenKeys.clear();
assert.equal(events.length, 4, 'clear after focus-loss reset is a no-op');

console.log(JSON.stringify({
  status: 'passed',
  module: modulePath,
  checks: [
    'initial-empty-state',
    'independent-keys',
    'shared-key-last-release',
    'idempotent-repeated-press-and-unknown-release',
    'pointer-code-switch',
    'clear-focus-loss-reset',
  ],
}, null, 2));
