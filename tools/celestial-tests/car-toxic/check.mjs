import assert from 'node:assert/strict';
import { advect, measure, originAt, rate, tracers, wrap, DEG } from '../../../src/celestial-observers/car-toxic/model.js';
import { views } from '../../../src/celestial-observers/car-toxic/projection.js';
import { bakeRows, sample } from '../../../src/celestial-observers/car-toxic/clouds.js';

const near = (x,y,epsilon = 1e-7) => assert(Math.abs(x-y) < epsilon, x+' != '+y);
const equator = measure({lon:179,lat:0},12);
near(equator.end, -150.4);
near(equator.km, 6200 * 30.6 * DEG);
near(equator.speed, 6200 * 2.55 * DEG / 3.6);
assert.equal(measure(tracers[0],0).speed,null);
assert.throws(()=>measure(tracers[1],13),RangeError);
assert.throws(()=>measure({lon:0,lat:-91},4),RangeError);
assert.throws(()=>measure({lon:NaN,lat:20},6),RangeError);
for (let lat=-90; lat<=90; lat+=.5) {
  assert(rate(lat)>0 && rate(lat)*12<180);
  const point = originAt(advect(174,lat,10.5),lat,10.5);
  near(point.lon,174);
  near(measure(point,1).speed,measure(point,12).speed);
}
near(measure({lon:-20,lat:90},1).speed,0);
let tested = 0;
for (const view of ['disk','eye','night','pole','south','chart','pair']) {
  for (const tracer of tracers) for (const v of views(1050,690,{view,tracer,hours:12})) {
    const p = {};
    assert.equal(v.trace(-10000,0,p),false);
    for (let lon=-176;lon<=176;lon+=11) for (let lat=-80;lat<=80;lat+=10) {
      const proj = v.point(lon,lat);
      if (!proj.visible) continue;
      if (!v.trace(proj.x,proj.y,p)) {
        near(Math.hypot(proj.x-v.cx,proj.y-v.cy),v.radius);
        continue;
      }
      // Near-tangent inverse orthographic rays amplify floating-point error.
      const epsilon = p.mu < 1e-5 ? 1e-5 : 1e-7;
      near(p.lat,lat,epsilon);
      near(wrap(p.lon-lon),0,epsilon);
      tested++;
    }
  }
}
assert(tested>6000);
const rows=bakeRows();
let last;
do { last = rows.next(); } while (!last.done);
const cloud=last.value;
for (const tracer of tracers) {
  const {lon,lat} = tracer;
  const a = sample(cloud,lon,lat);
  const b = sample(cloud,advect(lon,lat,12) - rate(lat)*12,lat);
  near(a,b);
  assert(a<100, 'tracer should mark a dark core');
  near(sample(cloud,180,lat),sample(cloud,-180,lat));
}
console.log('PASS: atmospheric transport, chart seam, texture,',tested,'projection rays');
