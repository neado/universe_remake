import assert from 'node:assert/strict';
import { CEN_MOON_ID, CEN_MOON_SYSTEM, CEN_MOON_PARENT, CEN_MOON_ROUTE,
  CEN_MOON_IMPACTS, CEN_MOON_GLSL, isCenMoon } from '../../../src/celestial-observers/proxima-b-i/model.mjs';
import { createCenMoonGlobe, updateCenMoonParentLight } from '../../../src/celestial-observers/proxima-b-i/globe.mjs';

const exact = { id:CEN_MOON_ID, systemId:CEN_MOON_SYSTEM, parentId:CEN_MOON_PARENT, isMoon:true };
assert.equal(CEN_MOON_ROUTE, 'atlas-orbit:proxima-b-i');
assert.ok(isCenMoon(exact));
for (const delta of [{id:'proxima-b'},{id:'proxima-d'},{id:'cen-moon-i'},
  {parentId:'proxima-c'},{systemId:'sol'},{isMoon:false},{isMoon:undefined}]) {
  assert.equal(isCenMoon({...exact,...delta}),false);
}
assert.equal(isCenMoon(),false);
assert.equal(CEN_MOON_IMPACTS.length,24);
assert.equal((CEN_MOON_GLSL.match(/c \+= cmImpact/g) ?? []).length,24);
const radii = new Set();
for (const {axis,radius,depth} of CEN_MOON_IMPACTS) {
  assert.ok(Math.abs(Math.hypot(...axis)-1) < 1e-14);
  assert.ok(axis.every(Number.isFinite));
  assert.ok(radius > 0.05 && radius < 0.30 && depth >= 0.5 && depth <= 1);
  radii.add(radius);
}
assert.ok(radii.size >= 18);
const lon = CEN_MOON_IMPACTS.map(({axis}) => Math.atan2(axis[0],axis[2]));
assert.ok(lon.some(a=>a>2) && lon.some(a=>a < -2), 'must have farside impacts west and east');
assert.ok(CEN_MOON_IMPACTS.some(({axis})=>axis[1]>.9) && CEN_MOON_IMPACTS.some(({axis})=>axis[1]<-.8));
assert.match(CEN_MOON_GLSL,/length\(fwidth\(p\)\)/);

// The factory is dependency-injected. This checks the lifecycle and data
// contract used by Three; the EGL proof separately compiles and renders GLSL.
class V {
  constructor(x,y,z) { Object.assign(this,{x,y,z,isVector3:true}); }
  lengthSq() { return this.x*this.x + this.y*this.y + this.z*this.z; }
  clone() { return new V(this.x,this.y,this.z); }
  copy(v) { Object.assign(this,{ x:v.x,y:v.y,z:v.z }); return this; }
  normalize() {
    const n=Math.sqrt(this.lengthSq()) || 1;
    this.x/=n; this.y/=n; this.z/=n; return this;
  }
}
class Geometry { constructor(...args) { this.args=args; } }
class Material { constructor(spec) { Object.assign(this,spec); } }
class Mesh { constructor(geometry,material) { Object.assign(this,{geometry,material,userData:{}}); } }
const THREE={ Vector3:V,SphereGeometry:Geometry,ShaderMaterial:Material,Mesh };
for (const radius of [0,-1,Infinity,NaN,'7']) assert.throws(()=>createCenMoonGlobe(THREE,radius),RangeError);
const direction = new V(3,0,-4);
const globe = createCenMoonGlobe(THREE,950,{lightingDirection:direction});
assert.deepEqual(globe.geometry.args,[950,112,72]);
assert.deepEqual(globe.userData,{celestialObserverId:CEN_MOON_ID,airless:true});
const u=globe.material.uniforms;
assert.notEqual(u.uLight.value,direction);
assert.equal(direction.lengthSq(),25);
assert.ok(Math.abs(u.uLight.value.lengthSq()-1)<1e-12);
assert.equal(u.uParentLight.value,0);
assert.match(globe.material.fragmentShader,/cmShade/);
assert.equal(updateCenMoonParentLight({},direction,.1),false);
assert.equal(updateCenMoonParentLight(globe,direction,1),true);
assert.equal(u.uParentLight.value,.15);
assert.ok(Math.abs(u.uParentLightDir.value.lengthSq()-1)<1e-12);
assert.equal(direction.lengthSq(),25);
for (const input of [new V(0,0,0),new V(Infinity,0,0),undefined]) {
  updateCenMoonParentLight(globe,input,.1);
  assert.equal(u.uParentLight.value,0);
}
updateCenMoonParentLight(globe,direction,NaN);
assert.equal(u.uParentLight.value,0);
updateCenMoonParentLight(globe,direction,-.2);
assert.equal(u.uParentLight.value,0);
const other=createCenMoonGlobe(THREE,100);
assert.notEqual(u.uLight.value,other.material.uniforms.uLight.value,'stage uniforms must not be shared');
const fallback=other.material.uniforms.uLight.value;
for (const bad of [new V(0,0,0),new V(Infinity,0,0),new V(NaN,0,0),new V(1e308,0,0)]) {
  const actual=createCenMoonGlobe(THREE,100,{lightingDirection:bad}).material.uniforms.uLight.value;
  assert.ok(Number.isFinite(actual.lengthSq()),'non-finite initial light must not reach GLSL');
  assert.deepEqual(actual,fallback);
}
console.log('OK: identity, crater descriptors, shader contract, geometry and lighting lifecycle.');
