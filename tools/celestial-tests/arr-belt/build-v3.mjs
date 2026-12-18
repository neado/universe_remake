// Usage from candidate root: node .../build-v3.mjs STAGE [v2-control]
// Pinned dev bytes, never a dirty or shared checkout. Candidate-only camera and registry wiring.
// v2-control restores v2 renderer; same production host and same camera.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import{execFileSync as exec}from'node:child_process';
const base='89036fcbe1287395f5b59ea7dabc79109275122c960807d393eb37254de6c379',prev='81047d9f60842869cd81da0a235bb093a927931effb167618c6d109858b5a2be';
const dst=path.resolve(process.argv[2]),src=process.cwd();assert(!dst.startsWith(src+'/')&&dst!==src);
fs.mkdirSync(dst,{recursive:false});let arc=exec('git',['archive',base,'src','assets','tools','index.html','explore.html','build-html.mjs','package.json','package-lock.json'],{maxBuffer:1024*1024*160});exec('tar',['xf','-','-C',dst],{input:arc});
fs.symlinkSync(path.resolve('node_modules'),path.join(dst,'node_modules'),'dir');
const targ='src/celestial-observers/arr-belt';fs.cpSync(targ,path.join(dst,targ),{recursive:true});
if(process.argv[3]==='v2-control'){
 const old=exec('git',['show',prev+':'+targ+'/native.mjs'],{encoding:'utf8'});fs.writeFileSync(path.join(dst,targ,'native.mjs'),old);
}
function patch(f,imp,key,replace){let p=path.join(dst,f),s=fs.readFileSync(p,'utf8');assert.equal(s.split(key).length,2);fs.writeFileSync(p,imp+'\n'+s.replace(key,replace));}
patch('src/explore/native-six-flight.js',"import {createNativeEffect as ochreSection} from '../celestial-observers/arr-belt/native.mjs';",'const targets = new Map([',"const targets = new Map([\n  ['arr-belt',['arrakis-dune',ochreSection,'角砾剖面对照',null,{defaultOnEntry:true}]],");
patch('src/explore/cinematic-dives.js',"import {quarryPass} from '../celestial-observers/arr-belt/camera.mjs';",'  // 恒星 / 蓝超巨星安全球面净空钳制','  // Keep the stock belt path for the ship; track one inertial sample with the exterior camera.\n  if (ctx.systemId===\'arrakis-dune\' && spec.id===\'arr-belt\') return quarryPass(spec,u,ctx,pose);\n  // 恒星 / 蓝超巨星安全球面净空钳制');
for(const f of ['build-html.mjs','tools/build-explore.mjs'])exec(process.execPath,[f],{cwd:dst,stdio:'inherit'});
