import assert from 'node:assert/strict';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import {
  modelTrappistTransit, trappistObservationFor, TRAPPIST_PLANETS,
  TRAPPIST_HOST, TRAPPIST_FICTION, TRAPPIST_EXAMPLE_SPOT,
} from '../src/data/trappist-observation.js';

const atlas = STAR_SYSTEMS_CATALOG.find(s => s.id === 'trappist-1');
const explore = STAR_SYSTEMS.find(s => s.id === 'trappist-seven');
assert.deepEqual(atlas.planets.map(p => p.id), [...'bcdefgh'].map(k => 'trappist-1'+k));
assert.deepEqual(explore.wonders.map(p => p.id), ['tr1-star', ...[...'bdefgh'].map(k=>'tr1-'+k), 'tr1-comet']);
assert.equal(trappistObservationFor('trappist-1-star'), TRAPPIST_HOST);
assert.equal(trappistObservationFor('tr1-star'), TRAPPIST_HOST);
assert.equal(TRAPPIST_HOST.experiment, 'b');

for (const key of 'bcdefgh') {
  const p = TRAPPIST_PLANETS[key];
  assert.equal(trappistObservationFor('trappist-1'+key), p);
  assert.equal(trappistObservationFor('tr1-'+key), p);
  const route = atlas.planets.find(p => p.id === 'trappist-1'+key);
  assert.equal(route.observedOrbitDays, p.periodDays);
  assert.equal(route.scienceKind, '地球尺度行星');
  assert.match(route.atmosphere,/^游戏设定/);
  assert.match(p.illustrative,/游戏设定|不代表现实/);
  const other = explore.wonders.find(o => o.id === 'tr1-'+key);
  if (key === 'c') assert.equal(other,undefined);
  else assert.ok(other.desc.includes(p.science) && other.desc.includes(p.illustrative));

  assert.deepEqual(modelTrappistTransit(p,-1.28),{x:-1.28,ppm:0,phase:'凌外'});
  assert.equal(modelTrappistTransit(p,-.98).phase, '入凌');
  assert.equal(modelTrappistTransit(p,.98).phase, '出凌');
  const mid=modelTrappistTransit(p,0);
  assert.ok(Math.abs(mid.ppm-1e6*p.ratio**2)<1e-8);
  assert.equal(mid.phase,'盘内');
  const quiet=modelTrappistTransit(p,TRAPPIST_EXAMPLE_SPOT.x,false).ppm;
  const active=modelTrappistTransit(p,TRAPPIST_EXAMPLE_SPOT.x,true).ppm;
  assert.ok(active>0 && active<quiet*.55,'A spot crossing must brighten relative to the quiet transit');
  assert.ok(modelTrappistTransit(p,-.4,true).ppm>modelTrappistTransit(p,-.4,false).ppm);
  console.log(p.name, p.periodDays.toFixed(3)+' d', Math.round(quiet)+' → '+Math.round(active)+' ppm',
    key==='c'?'Atlas only':'dual aliases');
}
for (const id of Object.keys(TRAPPIST_FICTION)) assert.equal(trappistObservationFor(id),null);
assert.equal(trappistObservationFor('trappist-1b:own-seed'),null);
assert.equal(trappistObservationFor('solar'),null);
for (const moon of atlas.planets.flatMap(o=>o.moons)) assert.equal(moon.isFictional,true);
assert.equal(explore.wonders.find(o=>o.id==='tr1-comet').isFictional,true);
console.log('TRAPPIST-1 host + b–h: route aliases, evidence labels and light curve verified');
