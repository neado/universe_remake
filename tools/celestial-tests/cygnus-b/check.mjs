import assert from 'node:assert/strict';
import {DEFAULTS,localLighting} from '../../../src/celestial-observers/cygnus-b/model.js';
import {isCygnusBOrbit,syncCygnusBObservation} from '../../../src/celestial-observers/cygnus-b/index.js';
const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t,[a,b]);
const day=localLighting(DEFAULTS.phase,DEFAULTS.hour);
assert.ok(day.stars.every(s=>s.illuminating));
assert.ok(day.angle>42 && day.angle<45);
const close=localLighting(14,27);
assert.ok(close.angle>2 && close.angle<6);
const sunset=localLighting(90,90);
assert.deepEqual(sunset.stars.map(s=>s.illuminating),[false,true]);
assert.ok(sunset.stars[1].length>5.9);
assert.equal(sunset.angle,null);
const dark=localLighting(90,132);
assert.equal(dark.total,0);assert.deepEqual(dark.stars.map(s=>s.tip),[null,null]);
const single=localLighting(DEFAULTS.phase,DEFAULTS.hour,[true,false]);
assert.equal(single.total,day.stars[0].flux);
assert.equal(single.stars[1].tip,null);
assert.deepEqual(single.stars[0].tip,day.stars[0].tip);
assert.deepEqual(localLighting(NaN,Infinity),day);
const conjunction=localLighting(0,27);
assert.ok(conjunction.angle<1e-4);
for(let p=0;p<360;p+=9)for(let h=-180;h<=180;h+=5){
  const result=localLighting(p,h);
  near(result.stars.reduce((sum,s)=>sum+s.flux,0),result.total);
  for(const s of result.stars){
    const [x,y,z]=s.local;
    near(Math.hypot(x,y,z),1);
    assert.ok([s.distance,s.flux,s.elevation].every(Number.isFinite));
    if(s.tip){
      const [u,v]=s.tip;
      const cot=1/Math.tan(s.elevation*Math.PI/180);
      near(Math.hypot(u,v),cot,1e-6);
      near(x+u*z,0);near(y+v*z,0);
      assert.ok(x*u+y*v<0);
      near(s.flux*s.distance**2/(3.2**2*s.lum),Math.sin(s.elevation*Math.PI/180));
    }else {
      assert.equal(s.flux,0);
      assert.ok(z<1e-9);
    }
  }
}
assert.equal(isCygnusBOrbit('cygnus-binary','cygnus-b'),true);
for(const [system,id] of [['cygnus-binary','cygnus-c'],['cygnus-binary','cygnus-binary-star'],['cygnus-binary','bin-lava'],['vela-pulsar','cygnus-b'],['cygnus-binary','cygnus-d']]){
  assert.equal(isCygnusBOrbit(system,id),false);
  syncCygnusBObservation({},system,id);
}
console.log('Cygnus b: exact scope, intersection, normalized incidence flux, mutual two-shadow direction, horizon and observation-only controls PASS');
