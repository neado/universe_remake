// Coordinator integration recipe. Run only in an isolated checkout to reproduce the freeze.
import {readFileSync,writeFileSync} from 'node:fs';import assert from 'node:assert/strict';
const file='src/explore/native-six-flight.js';
const old=readFileSync(file,'utf8');
assert(!old.includes("['arr-comet',"),'already registered');
const needle='const targets = new Map([\n';assert.equal(old.split(needle).length,2);
writeFileSync(file,"import { createNativeEffect as arrakisDustPulse } from '../celestial-observers/arr-comet/native.mjs';\n"+old.replace(needle,needle+"  ['arr-comet', ['arrakis-dune', arrakisDustPulse, '脉冲尘壳时相对照', null]],\n"));
