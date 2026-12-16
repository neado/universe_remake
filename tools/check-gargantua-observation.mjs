import assert from 'node:assert/strict';
import { kerrCriticalCurve, KERR_SPIN_LIMIT } from '../src/data/kerr-critical-curve.js';
import { createGargantuaObservation, syncGargantuaObservation } from '../src/ui/gargantua-observation.js';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { MILKY_WAY_EXPLORE_MAP } from '../src/scene/milky-way-extras.js';
import { getStarSystemPreset } from '../src/data/star-systems-catalog.js';
import { COSMIC_WONDERS_CATALOG } from '../src/data/cosmic-wonders-catalog.js';

function close(a, b, eps = 1e-10) {
  assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b + ' (tolerance ' + eps + ')');
}
const lim = KERR_SPIN_LIMIT;
const bSchwarz = 3 * Math.sqrt(3);
assert.throws(() => kerrCriticalCurve(1,90), RangeError);
assert.throws(() => kerrCriticalCurve(NaN,90), RangeError);
assert.throws(() => kerrCriticalCurve(.2,Infinity), RangeError);
assert.throws(() => kerrCriticalCurve(.2,90.01), RangeError);
assert.throws(() => kerrCriticalCurve(-.01,0), RangeError);

const staticView = kerrCriticalCurve(0,90);
close(staticView.width, 2 * bSchwarz);
close(staticView.height, 2 * bSchwarz);
close(staticView.outerHorizon, 2);
close(staticView.displacement, 0);
for (const pt of staticView.curve) close(Math.hypot(...pt), bSchwarz);
assert.deepEqual(kerrCriticalCurve(0,0),staticView);
assert.deepEqual(staticView,kerrCriticalCurve(0,39));

const pole = kerrCriticalCurve(lim,0);
const edge = kerrCriticalCurve(lim,90);
close(pole.width, pole.height);
close(pole.displacement, 0);
close(edge.height, 2 * bSchwarz); // Equatorial critical curve attains beta_max at r=3.
close(edge.outerHorizon, 1 + Math.sqrt(1-lim**2));
assert.ok(edge.displacement > 2.3 && edge.displacement < 2.5);
assert.ok(edge.width < pole.width && pole.width < staticView.width);
assert.ok(edge.outerHorizon < pole.width/2);

// Independent radial double-root test: infer lambda and eta from a pixel and
// find the radius where dR/dr=0 by bracketing around all physically allowed
// spherical photon orbits. In Kerr, R=0 there for a critical impact parameter.
function verifyPotential(a, inclination, [alpha,beta]) {
  const theta = inclination * Math.PI / 180, s = Math.sin(theta), c = Math.cos(theta);
  const lambda = -alpha * s;
  const eta = beta * beta + (alpha * alpha - a*a) * c*c;
  const a2 = a * a, k = eta + (lambda-a)**2;
  const derivative = r => 4*r*(r*r+a2-a*lambda) - (2*r-2)*k;
  const horizon = 1 + Math.sqrt(1-a2);
  let lo, hi, prev = 4.05;
  // The derivative can have an additional inner turning point. Find the
  // outermost minimum by scanning inward, then independently bisect.
  for (let j=1;j<=512;j++) {
    const r = 4.05 - j*(4.05-horizon)/512;
    if (derivative(r) <= 0 && derivative(prev) >= 0) { lo=r; hi=prev; break; }
    prev=r;
  }
  assert.ok(Number.isFinite(lo) && Number.isFinite(hi), [a,inclination,alpha,beta]);
  for (let i=0;i<53;i++) {
    const mid = (lo+hi)/2;
    if(derivative(mid)>0) hi=mid; else lo=mid;
  }
  const r = (lo+hi)/2, delta = r*r - 2*r + a2;
  close((r*r+a2-a*lambda)**2-delta*k, 0, 2e-7);
}
for (const a of [.01,.36,.72,.98,.99]) {
  for (const deg of [0,1,15,47,65,89,90]) {
    const m = kerrCriticalCurve(a,deg);
    for (const pix of m.curve.filter((_,i)=>i%16===0)) verifyPotential(a,deg,pix);
  }
}
for (const a of [0,1e-10,1e-6,.01,.5,.9,.98,.99]) for (const deg of [0,1e-6,.001,.01,1,15,60,89,90]) {
  const m = kerrCriticalCurve(a,deg);
  assert.equal(m.curve.length,256);
  assert.ok(m.curve.flat().every(Number.isFinite), [a,deg]);
  assert.ok([m.width,m.height,m.displacement,m.outerHorizon].every(Number.isFinite), [a,deg]);
  assert.ok(m.width>8.5 && m.width<10.5 && m.height>9 && m.height<10.6, [a,deg,m.width,m.height]);
  assert.ok(m.displacement>=-1e-3 && m.displacement<2.5, [a,deg,m.displacement]);
  assert.ok(m.curve.every(([x,y])=>Math.abs(x)<7.1 && Math.abs(y)<5.3),[a,deg]);
}

const preset = getStarSystemPreset('gargantua');
assert.equal(preset.star.phenomenon,'black-hole');
assert.match(preset.name,/虚构/);
assert.equal(preset.planets.length,4);
const sector = STAR_SYSTEMS.find(s => s.id==='gargantua-bh');
const alias = sector.wonders.find(w => w.id==='bh-core');
assert.match(alias.name,/虚构/);
assert.match(alias.desc,/不是亮发射环或事件视界/);
assert.equal(alias.isDysonAnchor,true); // existing Guide classification/routing contract
assert.equal(sector.isBlackHole,true);
assert.match(MILKY_WAY_EXPLORE_MAP.get(sector.id).desc,/虚构/);
const record = COSMIC_WONDERS_CATALOG.find(w=>w.id==='gargantua-singularity');
assert.equal(record.targetId,'gargantua-star');
assert.match(record.scienceNote,/虚构/);
assert.match(record.choices[0].outcomeText,/不是观测推断/);
assert.equal(record.choices[0].credits,360);
assert.equal(record.choices[1].credits,520);
assert.equal(createGargantuaObservation('bh-gas', ()=>{}, {}),null);
assert.equal(createGargantuaObservation('bin-stars', ()=>{}, {}),null);
assert.equal(createGargantuaObservation('gargantua-star', ()=>{}, {}),null);
assert.equal(syncGargantuaObservation({},'gargantua','gargantua-miller',() => {}),undefined);
assert.equal(syncGargantuaObservation({},'cygnus-binary','gargantua-star',() => {}),undefined);
console.log('Gargantua: analytic Schwarzschild limit, Kerr symmetry/asymmetry, null-potential double roots, finite edge cases and route boundaries PASS');
