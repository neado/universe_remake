// ISOLATED REPLAY ONLY. The coordinator owns the real shared registry.
import fs from 'node:fs';import assert from 'node:assert/strict';
const p='src/explore/native-six-flight.js',src=fs.readFileSync(p,'utf8'),old="['arr-moon',['arrakis-dune',arrMoonRelief,'新鲜抛射纹 / 风化表面',null]]",newEntry=old.replace('null]]','null,{defaultOnEntry:true}]]');
assert.equal(src.split(old).length,2);fs.writeFileSync(p,src.replace(old,newEntry));

const c='src/explore/cinematic-dives.js',cine=fs.readFileSync(c,'utf8'),tail="  return pose;\n}\n",idx=cine.lastIndexOf(tail);
assert(idx>0 && idx+tail.length===cine.length);
fs.writeFileSync(c,"import {basinLeg as arrMoonBasinLeg} from '../celestial-observers/arr-moon/passage.mjs';\n"+cine.slice(0,idx)+"  return ctx.systemId==='arrakis-dune' && spec.id==='arr-moon' ? arrMoonBasinLeg(spec,u,ctx,pose) : pose;\n}\n");
