// Apply only to a throwaway checkout of the declared baseline for independent
// replay. The production integration owner decides whether to adopt this diff.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';
const name=resolve(process.argv[2]??'.','src/explore/native-six-flight.js');
const code=readFileSync(name,'utf8');
assert.equal(createHash('sha256').update(code).digest('hex'),'3d6b7319958e741db6db42a9ab1401fcef4b957f7b9d1f99d5422f104690831f','Unexpected shared source. Rebase explicitly, never overwrite.');
const local="import { createNativeEffect as oceanicaArc } from '../celestial-observers/kep-icegiant/native.mjs';\n"+code
  .replace('const targets = new Map([',"const targets = new Map([\n  ['kep-icegiant', ['kepler-oceanica', oceanicaArc, '窄环弧掩光对照', null]],")
  .replace('    toggle.hidden = !open;', '    instrument.hidden = typeof scope.config[3] !== "function";\n    toggle.hidden = !open;');
const sceneName=resolve(process.argv[2]??'.','src/explore/explore-scene.js');
const scene=readFileSync(sceneName,'utf8');
assert.equal(createHash('sha256').update(scene).digest('hex'),'f47fcc014de4a3c7cba12185cd43a8193e6c92925b35b65eda52e93b6ee69af3','Unexpected shared scene; do not overwrite.');
const sceneLocal="import { drawHeldArcFrame } from '../celestial-observers/kep-icegiant/hold.mjs';\n"+scene.replace(
  '  update(input = {}) {\n    if (this._webglContextLost) return;', '  update(input = {}) {\n    if (this._webglContextLost || drawHeldArcFrame(this)) return;');
assert(sceneLocal.includes('if (this._webglContextLost || drawHeldArcFrame(this)) return;'));
writeFileSync(name,local);writeFileSync(sceneName,sceneLocal);
