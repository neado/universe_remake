import assert from 'node:assert/strict';
import { trackVariants } from './variants.mjs';
const noop=()=>{};
const gl={shaderSource:noop,attachShader:noop,linkProgram:noop,getProgramInfoLog:noop,useProgram:noop};
const renderer={renderBufferDirect:noop,info:{programs:[]}};
const tracker=trackVariants(gl,renderer);
const f='#define SHADER_NAME frag\nvoid main(){ }';
function compile({programName,stage,usesName=false,flavor='0'}){
 const p={},v={},s={};tracker.phase(stage);
 gl.shaderSource(v,`#define SHADER_NAME ${programName}\n#define SURFACE_FEATURE ${flavor}\nvoid main(){${usesName?'float(SHADER_NAME);':''}}`);
 gl.shaderSource(s,f);gl.attachShader(p,v);gl.attachShader(p,s);
 gl.linkProgram(p);gl.getProgramInfoLog(p);gl.useProgram(p);
 renderer.info.programs.push({program:p,cacheKey:programName,name:programName,usedTimes:1});
}
compile({programName:'a',stage:'opening'});
compile({programName:'b',stage:'shield'});
compile({programName:'c',stage:'shield',flavor:'1'});
compile({programName:'3',stage:'shield',usesName:true});
compile({programName:'4',stage:'shield',usesName:true});
const r=tracker.report();
assert.equal(r.used,5);assert.equal(r.total,5);
assert.deepEqual(r.duplicates.map(x=>x.map(p=>p.name)),[['a','b']]);
assert.deepEqual(r.stages.map(x=>x.firstUses),[1,4]);
console.log('PASS: only unused debug name canonicalized; real macro and debug-token references remain distinct');
