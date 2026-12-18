// Comparator only: use the exact previous globe+ring material with the new
// camera path and identical development host, for equal-frame material review.
import {readFileSync,writeFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]),base='08d650532354c710b81009749bc4be2483d280d8f8d5bb02ce2492b11ff74758',path='src/celestial-observers/arr-gas/native.mjs';
const old=execFileSync('git',['show',base+':'+path],{encoding:'utf8'});assert(old.includes("const fragment="));
writeFileSync(resolve(dir,path),old.replace('return {update,getReadout,toggle()','return {update,getReadout,resetDefault(){uniforms.lead.value=0;return getReadout();},toggle()')+'\nexport const replacesAutomaticSky=(s)=>s?.wonderDive?.active && s.wonderDive.bodyId===target && s.wonderDive.systemId===system && s.currentSystemId===system && !s.skyPass && s.warpState==="idle" && s.wonderMeshes.some(w=>w.spec?.id===target&&claimed.has(w.mesh));\n');
