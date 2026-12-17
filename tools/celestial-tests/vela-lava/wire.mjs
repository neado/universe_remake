// Reproducible coordinator suggestion; only run in an isolated replica.
import assert from 'node:assert/strict';import{readFileSync,writeFileSync}from'node:fs';import{resolve}from'node:path';import{createHash}from'node:crypto';
assert(process.argv[2],'pass isolated source checkout explicitly');
const root=resolve(process.argv[2]);
const patch=(relative,expected,rewrite)=>{const p=resolve(root,relative),a=readFileSync(p,'utf8');assert.equal(createHash('sha256').update(a).digest('hex'),expected,relative+' baseline mismatch');const b=rewrite(a);assert.notEqual(a,b);writeFileSync(p,b);};
patch('src/explore/native-six-flight.js','fadbb9cd2c419ef27a38fb7fc0c979b5ecae80d4ae18b2d91a15c4128065941d',s=>"import {createNativeEffect as velaQuench} from '../celestial-observers/vela-lava/native.mjs';\n"+s.replace('const targets = new Map([',"const targets = new Map([\n  ['vela-lava',['vela-pulsar',velaQuench,'裂壳回凝对照',null]],"));
patch('src/explore/explore-scene.js','02fa1ae00d2abde731ec9c17d741b6d3096e22078362fca6eef58eab8ee557f6',s=>"import {drawHeldVela} from '../celestial-observers/vela-lava/hold.mjs';\n"+s.replace('|| drawHeldArcFrame(this)', '|| drawHeldVela(this) || drawHeldArcFrame(this)'));
