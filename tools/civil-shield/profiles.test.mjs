import test from 'node:test';
import assert from 'node:assert/strict';
import {CIVIL_SHIELD_DESIGN, civilShieldReview} from './profiles.mjs';

test('all design candidates preserve the underlying route and name a local fallback',()=>{
  const profiles=Object.values(CIVIL_SHIELD_DESIGN);
  assert.equal(profiles.length,8);
  for(const p of profiles){
    assert.ok(Object.isFrozen(p) && p.fallback);
    assert.equal(p.fullEnvelope||p.makeGameplayState||p.blocksExistingRoute,false);
    assert.ok(p.extraNearTransparent<=1 && p.extraNearOpaque<=2);
  }
  assert.equal(CIVIL_SHIELD_DESIGN['jupiter-orbital'].readiness,'proposal');
});

test('screen bounds do not flicker; far and invalid sizes spend no additional draws',()=>{
  const id='vela-outpost';
  assert.ok(civilShieldReview(id,120).near);
  assert.equal(civilShieldReview(id,119).near,false);
  assert.ok(civilShieldReview(id,96,{wasNear:true}).near);
  assert.equal(civilShieldReview(id,95,{wasNear:true}).near,false);
  for(const v of [0,40,-10,NaN,Infinity]){
    const r=civilShieldReview(id,v,{phase:'handoff'});
    assert.equal(r.extraOpaque+r.extraTransparent,0);
  }
});

test('handoff-only membrane; H02/surface assets never add a pane and reduced motion has none',()=>{
  for(const id of ['atlas-imp-station','vela-outpost']){
    assert.equal(civilShieldReview(id,200,{phase:'normal'}).extraTransparent,0);
    assert.equal(civilShieldReview(id,200,{phase:'maintenance'}).extraTransparent,0);
    assert.equal(civilShieldReview(id,200,{phase:'handoff'}).extraTransparent,1);
    assert.equal(civilShieldReview(id,200,{phase:'handoff',reducedMotion:true}).extraTransparent,0);
  }
  for(const id of ['h02','mars-eco','moon-l1','folded-tide','earth-observatory','jupiter-orbital']){
    assert.equal(civilShieldReview(id,200,{phase:'handoff'}).extraTransparent,0);
  }
  assert.equal(civilShieldReview('jupiter-orbital',200,{phase:'handoff'}).extraOpaque,0);
});

test('cannot convert arbitrary scene IDs into valid active profiles',()=>{
  for(const id of ['__proto__','constructor','mars','h02-random','combat-ship',undefined])
    assert.throws(()=>civilShieldReview(id,200),TypeError);
  assert.throws(()=>civilShieldReview('h02',200,{phase:'breach'}),TypeError);
});
