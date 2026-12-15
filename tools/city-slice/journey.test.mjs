import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT, createJourney, interaction, advance, use } from './journey.mjs';
const step=(s,x,z,count)=>{for(let i=0;i<count;i++)s=advance(s,{x,z},1/60);return s;};

test('spawn to local access: function only near reader, secured gate cannot be penetrated',()=>{
  const initial=createJourney();
  assert.strictEqual(use(initial),initial);
  let s=step(initial,0,1,280);
  assert(s.z<LAYOUT.gate);
  assert.equal(s.passed,false);
  assert.equal(s.door,'secured');
  assert(interaction(s).enabled);
  s=use(s);
  assert.equal(s.door,'opening');
  s=advance(s,{z:1},9); // frozen tab never opens door or advances the character in a jump
  assert(s.panel<=.08);
  s=step(s,0,1,26);
  assert(s.z<LAYOUT.gate);
  s=step(s,0,1,34);
  assert(s.passed);
});
test('open door still requires the real aperture and later requires the actual lobby desk',()=>{
  let s=use(step(createJourney(),0,1,280));
  s=step(s,-1,0,50);
  s=step(s,0,1,90);
  assert.equal(s.door,'open');
  assert(s.z<LAYOUT.gate);
  s=step(s,1,0,50);
  s=step(s,0,1,36);
  assert(s.passed);
  assert.equal(interaction(s).enabled,false);
  s=step(s,0,1,92);
  assert(interaction(s).enabled);
  assert(s.z < 7.20, "walk halts at the real counter");
  s=use(s);
  assert(s.complete);
  assert.strictEqual(use(s),s);
});
test('the resident may walk back out through an open gate; walls remain bounded',()=>{
  let s=createJourney();
  s=use(step(s,0,1,280));s=step(s,0,1,115);
  assert(s.passed);
  s=step(s,0,-1,170);
  assert(s.z<LAYOUT.gate);
  s=step(s,-1,-1,900);
  assert(s.x>=-LAYOUT.width/2+LAYOUT.avatar && s.z>=LAYOUT.start);
  assert(Number.isFinite(advance(s,{x:Infinity,z:NaN},.06).z));
});
