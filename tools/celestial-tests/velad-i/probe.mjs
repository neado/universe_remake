import assert from 'node:assert/strict';
import { REMNANT_I, REMNANT_CENTRES, REMNANT_GRID, REMNANT_GLSL, matchesRemnantI } from '../../../src/celestial-observers/velad-i/model.mjs';
import { createRemnantIObserver } from '../../../src/celestial-observers/velad-i/globe.mjs';
import { bindRemnantIControls } from '../../../src/celestial-observers/velad-i/controls.mjs';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { encodeAtlasReturn, decodeAtlasReturn } from '../../../src/atlas-return.js';

const sys=getStarSystemPreset(REMNANT_I.systemId);
const entries=buildIntraSystemWarpTargets(sys);
const scope=entries.find(x=>x.id===REMNANT_I.id);
assert.ok(scope?.isMoon&&matchesRemnantI(scope));
assert.equal(scope.name,'Remnant I');
assert.equal(scope.parentId,'vela-d');
for(const s of entries) if(s!==scope) assert.equal(matchesRemnantI(s),false,'neighbor should not activate');
assert.ok(entries.some(x=>x.name==='Beacon I'&&x.parentId==='vela-c'));
for (const patch of [{parentId:'vela-c'},{systemId:'sol'},{route:'atlas-orbit:velad-x'},{isMoon:false}])
  assert.equal(matchesRemnantI({...scope,...patch}),false);
const frozen=encodeAtlasReturn({view:'solar',scaleId:7,selectedSystemId:sys.id,
  selectedSystemPlanet:'vela-d',selectedMoon:'velad-i',observation:{zoom:1.2},timeScale:1});
const restored=decodeAtlasReturn(frozen);
assert.ok(restored);
assert.equal(restored.selectedSystemId,'vela-pulsar');
assert.equal(restored.selectedSystemPlanet,'vela-d');
assert.equal(restored.selectedMoon,'velad-i');
assert.equal(REMNANT_CENTRES.length,18);
assert.equal((REMNANT_GLSL.match(/hit \+= riCrater/g)??[]).length,18);
for(const c of REMNANT_CENTRES) assert.ok(Math.abs(Math.hypot(...c.axis)-1)<1e-14);
assert.match(REMNANT_GLSL,/float riRadius/);
assert.match(REMNANT_GLSL,/fineQuality/);

class V {
  constructor(x,y,z){Object.assign(this,{x,y,z,isVector3:true});}
  lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z;}
  normalize(){const l=Math.sqrt(this.lengthSq())||1; this.x/=l;this.y/=l;this.z/=l;return this;}
  copy(v){Object.assign(this,{x:v.x,y:v.y,z:v.z});return this;}
  clone(){return new V(this.x,this.y,this.z);}
}
class G{
  constructor(radius,cols,rows){this.radius=radius;this.grid=[cols,rows];}
  computeBoundingSphere(){this.boundingSphere={radius:this.radius};}
  dispose(){this.releases=(this.releases??0)+1;}}
class S{constructor(values){Object.assign(this,values);} dispose(){this.releases=(this.releases??0)+1;}}
class M{constructor(geometry,material){Object.assign(this,{geometry,material,userData:{}});} removeFromParent(){this.removed=true;}}
const THREE={Vector3:V,SphereGeometry:G,ShaderMaterial:S,Mesh:M};
assert.equal(createRemnantIObserver(THREE,{scope:entries.find(x=>x.id==='vela-d'),radius:3}),null);
assert.throws(()=>createRemnantIObserver(THREE,{scope,radius:0}),RangeError);
const direction=new V(Infinity,0,0);
const observer=createRemnantIObserver(THREE,{scope,radius:3,lightingDirection:direction,quality:'high'});
const u=observer.mesh.material.uniforms;
assert.deepEqual(observer.mesh.geometry.grid,REMNANT_GRID);
assert.ok(observer.mesh.geometry.boundingSphere.radius>3.4);
assert.match(observer.mesh.material.vertexShader,/position\*riRadius\(riLocal\)/);
assert.match(observer.mesh.material.vertexShader,/riClearance\(riLocal,/);
assert.match(observer.mesh.material.fragmentShader,/riHorizon/);
assert.ok(observer.mesh.userData.airless);
assert.ok(Math.abs(u.uLight.value.lengthSq()-1)<1e-14);
assert.equal(observer.setKeyLight(direction),false);
assert.equal(observer.setKeyLight(new V(3,0,4)),true);
assert.ok(Math.abs(u.uLight.value.lengthSq()-1)<1e-14);
assert.equal(observer.setQuality('low'),true);
assert.equal(u.uFine.value,0);
assert.equal(observer.setQuality('undefined'),false);
assert.match(observer.mesh.material.fragmentShader,/riShade/);

// Scoped DOM contract exercised without mounting the native game.
class El {
  constructor(doc){this.ownerDocument=doc;this.children=[];this.handlers=new Map();this.attrs=new Map();}
  append(el){el.parent=this;this.children.push(el);}
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
  setAttribute(k,v){this.attrs.set(k,v);}
  addEventListener(k,f){this.handlers.set(k,f);}
  removeEventListener(k,f){if(this.handlers.get(k)===f)this.handlers.delete(k);}
  contains(el){return this===el||this.children.some(x=>x.contains(el));}
  closest(){return this.editable?this:null;}
}
const doc={createElement:()=>new El(doc)}, root=new El(doc);
const unmount=bindRemnantIControls({root,observer});
const group=root.children[0],[visible,relief,strata,status]=group.children;
assert.equal(visible.attrs.get('aria-pressed'),'true');
relief.handlers.get('click')();
assert.equal(observer.band.id,'relief');
assert.equal(relief.attrs.get('aria-pressed'),'true');
assert.equal(u.uBand.value,1);
const key=(extras={})=>{
  const e={target:relief,code:'KeyM',preventDefault(){this.defaultPrevented=true;},...extras};
  group.handlers.get('keydown')(e); return e.defaultPrevented;
};
for(const extra of [{repeat:true},{altKey:true},{isComposing:true},{code:'Escape'},{target:new El(doc)}])
  assert.equal(key(extra),undefined);
relief.editable=true;assert.equal(key(),undefined);relief.editable=false;
assert.equal(key(),true);
assert.equal(observer.band.id,'strata');
assert.equal(strata.attrs.get('aria-pressed'),'true');
assert.match(status.textContent,/不代表实测/);
assert.equal(key(),true);assert.equal(observer.band.id,'natural');
unmount();unmount();
assert.equal(root.children.length,0);
assert.equal(group.handlers.size,0);
assert.equal(relief.handlers.size,0);
const mesh=observer.mesh; const released=[];
assert.equal(observer.dispose({retireMaterial:x=>released.push(x)}),true);
assert.equal(observer.dispose(),false);
assert.equal(mesh.removed,true);
assert.equal(mesh.geometry.releases,1);
assert.deepEqual(released,[mesh.material]);
assert.equal(mesh.material.releases,undefined);
assert.equal(observer.cycleBand(),false);
const shared=createRemnantIObserver(THREE,{scope,radius:2});
assert.equal(shared.dispose({releaseMesh:false}),true);
assert.equal(shared.mesh.geometry.releases,undefined);
assert.notEqual(shared.mesh.material.uniforms,mesh.material.uniforms);
console.log('OK: native catalog/warp target and atlas return helpers; neighbor exclusion; shader API; scoped inputs; teardown.');
