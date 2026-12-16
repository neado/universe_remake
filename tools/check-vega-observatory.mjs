import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { vegaProjection, vegaSurfaceSample, vegaDustSketch } from '../src/atlas-vega-observatory.js';
import { VEGA_MIRI_JPEG } from '../src/atlas-vega-observation-image.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { COSMIC_WONDERS_CATALOG } from '../src/data/cosmic-wonders-catalog.js';

const pole = vegaProjection(0), edge = vegaProjection(90), earth = vegaProjection(6.2);
assert.equal(pole.ratio,1);
assert.equal(pole.projectedVelocity,0);
assert.ok(Math.abs(edge.ratio-2.418/2.726)<1e-12);
assert.ok(earth.ratio>.998&&earth.ratio<1);
assert.ok(earth.projectedVelocity>20&&earth.projectedVelocity<22);
assert.ok(edge.projectedVelocity>190);
assert.equal(vegaSurfaceSample(0,0,pole).temperature,10070);
assert.equal(vegaSurfaceSample(0,0,edge).temperature,8910);
assert.equal(vegaSurfaceSample(0,1,edge),null);
assert.ok(vegaDustSketch(60)<vegaDustSketch(53));
assert.ok(vegaDustSketch(60)<vegaDustSketch(70));
assert.ok(vegaDustSketch(105)>vegaDustSketch(64));
assert.equal(vegaDustSketch(255),0);
const system=STAR_SYSTEMS_CATALOG.find(x=>x.id==='vega');
assert.ok(system.planets.every(p=>p.name.includes('虚构')));
assert.equal(buildIntraSystemWarpTargets(system).find(x=>x.id==='vega-star').isStar,true);
assert.equal(COSMIC_WONDERS_CATALOG.find(x=>x.id==='vega-debris-disk').targetId,'vega-c');
assert.equal(createHash('sha256').update(Buffer.from(VEGA_MIRI_JPEG.split(',')[1],'base64')).digest('hex'),
  '37ebfc8820eee99a2fb230708434b20a7dcce042d2c9382b6f19f4102925ff98');
console.log('Vega: 6.2° projection, oblate section, warmer pole, toy shallow dip, exact MIRI JPEG, 3 invented planets and distinct route OK');
