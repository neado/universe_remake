import assert from 'node:assert/strict';
import { tallyAcceptance as check } from './celestial-acceptance.mjs';
const build = 'a'.repeat(64);
const cat={authored:[{id:'moon-a',category:'natural',views:[{route:'atlas-orbit',id:'moon-a'},{route:'deep-approach',id:'a-copy'}]},
  {id:'built-a',category:'built',views:[{route:'deep-approach',id:'built-a'}]}]};
const proof={build,origin:'production-browser',artifact:'qa/browser-report.json',browser:'Chromium',observed:'Matched orbit object and recorded switch + return',
  checks:{entry:'pass',visual:'pass',observation:'pass',return:'pass'}};
const ev={scope:'fixed-natural-v1',build,targets:{'moon-a':{progress:'candidate',science:{basis:'observed-plus-model',
  source:'https://science.nasa.gov/',label:'Modeled relief',checkedInEntry:true},routes:{'atlas-orbit:moon-a':proof}}}};
assert.equal(check(cat,ev).total,1);
assert.equal(check(cat,ev).counts.accepted,0);
assert.equal(check(cat,ev).counts.candidate,1);
ev.targets['moon-a'].routes['deep-approach:a-copy']={...proof,origin:'isolated-component'};
assert.equal(check(cat,ev).counts.accepted,0);
ev.targets['moon-a'].routes['deep-approach:a-copy']={...proof,build:'b'.repeat(64)};
assert.equal(check(cat,ev).counts.accepted,0);
ev.targets['moon-a'].routes['deep-approach:a-copy']=proof;
assert.equal(check(cat,ev).counts.accepted,0);
const frames=Array.from({length:8},(_,i)=>({sha256:String(i).repeat(64),origin:'game-capture',caption:'Mode '+i}));
ev.targets['moon-a'].sheet={artifact:'moon-a.jpg',frames:[...frames,frames[0]]};
assert.equal(check(cat,ev).counts.accepted,0);
ev.targets['moon-a'].sheet.frames=frames;
assert.equal(check(cat,ev).counts.accepted,1);
ev.targets['moon-a'].sheet.frames=frames.map(f=>({...f,origin:'component-capture'}));
assert.equal(check(cat,ev).counts.accepted,0,'component-only gallery must remain a candidate');
ev.targets['moon-a'].sheet.frames=frames.map((f,i)=>i===0?{...f,origin:'component-capture'}:f);
assert.equal(check(cat,ev).counts.accepted,0,'mixed gallery must remain a candidate');
ev.targets['moon-a'].sheet.frames=frames;
assert.equal(check(cat,ev).counts.accepted,1);
delete ev.targets['moon-a'].science;
assert.equal(check(cat,ev).counts.accepted,0);
ev.targets['built-a']={};
assert.throws(()=>check(cat,ev),/non-natural/);
console.log('PASS: excludes infrastructure; requires every route, same build, direct evidence, and provenance');
