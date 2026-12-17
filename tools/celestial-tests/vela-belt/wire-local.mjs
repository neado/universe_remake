// Temporary local integration only. Refuse divergent shared source.
import{readFileSync,writeFileSync}from'node:fs';import{createHash}from'node:crypto';import{resolve}from'node:path';import assert from'node:assert/strict';
const dir=resolve(process.argv[2]??'.','src/explore');
function patch(file,sha,importLine,find,replace){
 const name=resolve(dir,file),old=readFileSync(name,'utf8');assert.equal(createHash('sha256').update(old).digest('hex'),sha);
 assert.equal(old.split(find).length,2);return [name,importLine+'\n'+old.replace(find,replace)];
}
const legacy=createHash('sha256').update(readFileSync(resolve(dir,'native-six-flight.js'))).digest('hex')==='3d6b7319958e741db6db42a9ab1401fcef4b957f7b9d1f99d5422f104690831f';
const patches=[patch('native-six-flight.js',legacy?'3d6b7319958e741db6db42a9ab1401fcef4b957f7b9d1f99d5422f104690831f':'fadbb9cd2c419ef27a38fb7fc0c979b5ecae80d4ae18b2d91a15c4128065941d',"import {createNativeEffect as velaFilaments} from '../celestial-observers/vela-belt/native.mjs';",'const targets = new Map([',"const targets = new Map([\n  ['vela-belt',['vela-pulsar',velaFilaments,'激波冷却层谱线对照',null]],"),
 patch('explore-scene.js',legacy?'f47fcc014de4a3c7cba12185cd43a8193e6c92925b35b65eda52e93b6ee69af3':'02fa1ae00d2abde731ec9c17d741b6d3096e22078362fca6eef58eab8ee557f6',"import {renderHeldVela} from '../celestial-observers/vela-belt/hold.mjs';",legacy?'  update(input = {}) {\n    if (this._webglContextLost) return;':'this._webglContextLost || drawHeldArcFrame(this)',legacy?'  update(input = {}) {\n    if (this._webglContextLost || renderHeldVela(this)) return;':'this._webglContextLost || drawHeldArcFrame(this) || renderHeldVela(this)')];
if(legacy) patches[0][1]=patches[0][1].replace('    toggle.hidden = !open;', '    instrument.hidden = typeof scope.config[3] !== "function";\n    toggle.hidden = !open;');
for(const [path,data] of patches)writeFileSync(path,data);
