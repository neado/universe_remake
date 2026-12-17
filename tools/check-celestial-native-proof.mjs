import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyNativeProof } from './celestial-native-proof.mjs';

const d=mkdtempSync(join(tmpdir(),'atlas-native-unit-'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const recFile=join(d,'proof.json');
const create=(file,b)=>{
  writeFileSync(join(d,file),b);return {file,sha256:sha(b)};
};
const read=v=>{
  writeFileSync(recFile,JSON.stringify(v));return verifyNativeProof(recFile);
};
try {
  const products=Object.fromEntries(['atlas-drift.html','explore/atlas-explore.html'].map(p=>[p,create(p.replace('/','-'),'synthetic product '+p)]));
  const build=sha(Object.keys(products).map(k=>k+' '+products[k].sha256+'\n').join(''));
  const route='deep-approach:test-id';
  // Synthetic headers test metadata/path validation only; never commit these as acceptance evidence.
  const frames=Array.from({length:8},(_,i)=>{
    const b=Buffer.alloc(34);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);
    b.writeUInt32BE(13,8);b.write('IHDR',12);b.writeUInt32BE(800,16);b.writeUInt32BE(600,20);b[33]=i;
    return {...create('view-'+i+'.png',b),caption:'test view '+i,route,build,origin:'game-capture',captureScope:'viewport',viewport:[800,600]};
  });
  const operations={kind:'flight-scene',entry:'G → test target',exit:'Esc restores cruise',reset:'G restores initial mode',
    neighbor:'Neighbor route lacks this effect',focus:'Guide regained focus',report:create('test.txt','synthetic test report'),
    change:{channel:'main-renderer',action:'Change dimmer',before:1,after:0}};
  const v={schema:'ATLAS-NATIVE-PROOF v1',id:'test-id',sourceCommit:'d'.repeat(64),build,products,routes:{[route]:operations},frames,sheet:create('sheet.txt','synthetic sheet')};
  assert.equal(read(v).frames,8);
  const trial=(mutate,pattern)=>{const copy=structuredClone(v);mutate(copy);assert.throws(()=>read(copy),pattern);};
  trial(x=>{x.frames[2].origin='component-capture'},/original full game/);
  trial(x=>{x.frames[2].file='absent.png'},/ENOENT/);
  trial(x=>{x.frames[2].sha256='f'.repeat(64)},/mismatching SHA/);
  trial(x=>{x.frames[2].viewport=[640,480]},/declared viewport/);
  trial(x=>{x.frames[2]={...x.frames[1],caption:'Another view'}},/Duplicate frame/);
  trial(x=>{x.routes[route].change.channel='instrument-renderer'},/promised renderer/);
  trial(x=>{x.routes[route].change.after=1},/promised renderer/);
  trial(x=>{x.routes[route].exit='pass'},/real route actions/);
  trial(x=>{x.routes['atlas-orbit:test-id']=operations},/coverage is incomplete/);
  trial(x=>{x.build='f'.repeat(64)},/Build does not match/);
  console.log('PASS: verifies real file hashes, route/scope, build, viewport and coverage; rejects missing evidence and component frames');
} finally {rmSync(d,{recursive:true,force:true});}
