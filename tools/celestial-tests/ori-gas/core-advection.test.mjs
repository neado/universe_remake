import test from 'node:test';
import assert from 'node:assert/strict';
import {fragmentShader} from '../../../src/celestial-observers/ori-gas/shaders.mjs';
import {displacement} from '../../../src/celestial-observers/ori-gas/model.mjs';

// Scalar mirror of the above target shader, not a WebGL/visual acceptance test.
const rad=Math.PI/180, wrap=x=>x-2*Math.PI*Math.floor((x+Math.PI)/(2*Math.PI));
function shifted(lon,lat,h){
  const jet=rad*displacement(lat/rad,h),centre=rad*displacement(18,h);
  const rr=Math.hypot(wrap(lon-centre)/.61,(lat-18*rad)/.26);
  const t=Math.max(0,Math.min(1,(rr-.48)/.84)),core=1-t*t*(3-2*t),d=jet-centre;
  return jet-core*.82*d/Math.sqrt(1+d*d/(.18*.18));
}
test('only a compact storm moves differently: anchors, reset, periodic seam and remote deck stay unchanged',()=>{
  assert.match(fragmentShader,/length\(vec2\(dx\/\.61,\(lat-centreLat\)\/\.26\)\)/);
  assert.match(fragmentShader,/core=1\.-smoothstep\(\.48,1\.32,rr\)/);
  assert.match(fragmentShader,/shift-=core\*\.82\*d\*inversesqrt\(1\.\+d\*d\/\(\.18\*\.18\)\)/);
  for(let l=-80;l<=80;l+=2)for(const h of [0,12,36]){
    const c=rad*displacement(18,h);
    for(const d of [1.1,2,-2,Math.PI])assert.ok(Math.abs(shifted(c+d,l*rad,h)-rad*displacement(l,h))<1e-12);
    for(const d of [-.4,0,.3])assert.ok(Math.abs(shifted(c+d+2*Math.PI,l*rad,h)-shifted(c+d,l*rad,h))<1e-12);
    assert.equal(shifted(c+.1,l*rad,0),0);
  }
  for(let l=-180;l<=180;l+=3)for(const h of [0,12,36])for(const lat of [-28,18]){
    assert.ok(Math.abs(shifted(l*rad,lat*rad,h)-rad*displacement(lat,h))<1e-12);
  }
});
test('inverse longitude map does not fold and resolves differential shear in the eyewall, without stopping drift',()=>{
  for(const h of [12,36])for(let lon=-180;lon<180;lon+=3)for(let l=-50;l<=70;l+=2){
    const x=lon*rad, d=1e-5, slope=1-(shifted(x+d,l*rad,h)-shifted(x-d,l*rad,h))/(2*d);
    assert.ok(slope>=.56 && slope<=1.44,`bad local stretch ${slope}`);
  }
  for(const h of [12,36]){
    const centre=rad*displacement(18,h), north=24*rad;
    const raw=Math.abs(rad*displacement(24,h)-centre),adjusted=Math.abs(shifted(centre,north,h)-centre);
    assert.ok(adjusted<.55*raw && shifted(centre,north,h)>0);
  }
});
