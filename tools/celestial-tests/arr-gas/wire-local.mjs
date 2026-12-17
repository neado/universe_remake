// ONLY on a throwaway build tree; both upstream files must be byte-identical to
// the declared baseline. This is not an installer for development.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
assert(process.argv[2],'Supply an isolated copy of the source tree.');
const root=resolve(process.argv[2]),fp=resolve(root,'src/explore/native-six-flight.js'),sp=resolve(root,'src/explore/explore-scene.js');
const a=read(fp,'utf8'),b=read(sp,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(a),'fadbb9cd2c419ef27a38fb7fc0c979b5ecae80d4ae18b2d91a15c4128065941d');
assert.equal(sha(b),'02fa1ae00d2abde731ec9c17d741b6d3096e22078362fca6eef58eab8ee557f6');
const decl="from '../celestial-observers/arr-gas/native.mjs';\n";
write(fp,'import { createNativeEffect as arrGasWind } '+decl+a.replace('const targets = new Map([',"const targets = new Map([\n  ['arr-gas', ['arrakis-dune', arrGasWind, '云迹差速平流', null]],"));
write(sp,'import { drawHeldArrGas } '+decl+b.replace('|| drawHeldArcFrame(this)', '|| drawHeldArcFrame(this) || drawHeldArrGas(this)'));
