import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash}from'node:crypto';
const ops=[['src/explore/native-six-flight.js','const targets = new Map([',`import {createNativeEffect as arrMoonRelief} from '../celestial-observers/arr-moon/native.mjs';
const targets = new Map([
  ['arr-moon',['arrakis-dune',arrMoonRelief,'新鲜抛射纹 / 风化表面',null]],`],['src/explore/explore-scene.js','drawHeldArcFrame(this)) return;','drawHeldArcFrame(this) || drawHeldArrMoonFrame(this)) return;']];
for(const [p,k,v] of ops){const s=fs.readFileSync(p,'utf8');assert.equal(createHash('sha256').update(s).digest('hex'),p.endsWith('six-flight.js')?'fadbb9cd2c419ef27a38fb7fc0c979b5ecae80d4ae18b2d91a15c4128065941d':'02fa1ae00d2abde731ec9c17d741b6d3096e22078362fca6eef58eab8ee557f6');assert.equal(s.split(k).length,2);
fs.writeFileSync(p,(p.endsWith('explore-scene.js')?"import {drawHeldArrMoonFrame} from '../celestial-observers/arr-moon/hold.mjs';\n":'')+s.replace(k,v));}
