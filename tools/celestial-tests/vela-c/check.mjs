import assert from 'node:assert/strict';
import { isVelaCOrbit,syncVelaCObservation } from '../../../src/celestial-observers/vela-c/index.js';
import { axisZ, norm, DIPOLE_PRESET as D,dot,dipoleFrame,fieldLine, project } from '../../../src/celestial-observers/vela-c/dipole.js';

const close=(a,b,t=1e-11)=>assert.ok(Math.abs(a-b)<t,[a,b]);
const aligned=fieldLine(dipoleFrame(0,0,0),D.L,0);
const expected=Math.acos(Math.sqrt(1/D.L))*180/Math.PI;
close(aligned.north.latitude,expected);
close(aligned.south.latitude,-expected);
close(dipoleFrame(NaN,Infinity,Infinity).offset,0);
close(dipoleFrame(120,-90,10).tilt,75);
close(dipoleFrame(30,-90,0).phase,270);
assert.equal(project([0,1,0]).hidden,true);
assert.equal(project([0,-1,0]).hidden,false);
assert.equal(project([2,1,0]).hidden,false);
const spherical = (f,p) => {
  const q=p.map((x,j)=>x-f.center[j]);
  const r=norm(q); const cos=dot(q,f.m)/r;
  return r/(1-cos*cos);
};
for(const t of [0,18,42,59,75])for(const phase of [0,38,90,218,359])for(const d of [0,.12,.3]){
  const f=dipoleFrame(t,phase,d);
  for(const a of [f.m,f.u,f.v])close(norm(a),1);
  close(dot(f.m,axisZ),Math.cos(t*Math.PI/180));
  close(dot(f.m,f.u),0);close(dot(f.m,f.v),0);close(dot(f.u,f.v),0);
  for(const phi of [0,.92,3.15,5.82]) {
    const q=fieldLine(f,D.L,phi,53);
    close(norm(q.north.position),1);close(norm(q.south.position),1);
    const rotated=fieldLine(dipoleFrame(t,phase+177,d),D.L,phi);
    close(q.north.latitude,rotated.north.latitude);
    close(q.south.latitude,rotated.south.latitude);
    for(const p of q.points){
      const s=project(p);
      assert.ok([s.x,s.y,s.depth].every(Number.isFinite));
      assert.ok(norm(p)>=1-1e-12);
      close(spherical(f,p),D.L);
    }
  }
}
const centered=fieldLine(dipoleFrame(59,38,0),D.L,D.meridian);
const shifted=fieldLine(dipoleFrame(59,38,.30),D.L,D.meridian);
assert.ok(Math.abs(centered.north.latitude-shifted.north.latitude)>15);
assert.ok(Math.abs(centered.south.latitude-shifted.south.latitude)>9);
assert.notDeepEqual(project(shifted.north.position),project(fieldLine(dipoleFrame(59,218,.3),D.L,D.meridian).north.position));
assert.equal(isVelaCOrbit('vela-pulsar','vela-c'),true);
for(const [s,id] of [['vela-pulsar','vela-b'],['vela-pulsar','vela-d'],['vela-pulsar','velac-i'],['vela-pulsar','vela-pulsar-star'],['cygnus-binary','vela-c']]){
  assert.equal(isVelaCOrbit(s,id),false);syncVelaCObservation({},s,id);
}
console.log('Vela c: ideal-dipole geometry, orthonormal frame, intersection, phase invariance, finite projection and exact scope PASS');
