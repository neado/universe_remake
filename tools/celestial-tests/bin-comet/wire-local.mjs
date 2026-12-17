import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {resolve} from 'node:path';
const root=resolve(process.argv[2]??'.');
for(const [name,hash,imp,from,to] of [
 ['native-six-flight.js','fadbb9cd2c419ef27a38fb7fc0c979b5ecae80d4ae18b2d91a15c4128065941d',"import {createNativeEffect as binaryComet} from '../celestial-observers/bin-comet/native.mjs';",'const targets = new Map([',"const targets = new Map([\n  ['bin-comet',['cygnus-binary',binaryComet,'双星尘帘分光',null]],"],
 ['explore-scene.js','02fa1ae00d2abde731ec9c17d741b6d3096e22078362fca6eef58eab8ee557f6',"import {drawHeldCometFrame} from '../celestial-observers/bin-comet/hold.mjs';",'this._webglContextLost || drawHeldArcFrame(this)','this._webglContextLost || drawHeldArcFrame(this) || drawHeldCometFrame(this)'],
]){
const f=resolve(root,'src/explore',name),s=read(f,'utf8');
assert.equal(createHash('sha256').update(s).digest('hex'),hash,'Source changed: rebase the isolated patch instead.');assert(s.includes(from));write(f,imp+'\n'+s.replace(from,to));}
