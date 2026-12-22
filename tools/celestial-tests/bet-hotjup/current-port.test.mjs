// CPU integration only. No browser, frame capture, trusted input or performance claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {createNativeSixFlight,hasNativeSixFlight} from '../../../src/explore/native-six-flight.js';
const system=STAR_SYSTEMS.find(s=>s.id==='betelgeuse-supergiant');
const spec=system.wonders.find(w=>w.id==='bet-hotjup'), neighbor=system.wonders.find(w=>w.id==='bet-icegiant');
const ctx={systemId:system.id,starPos:system.starPos,wonders:system.wonders,THREE:T,aspect:1.6};
function group(spec) {
  const b=new T.Group(); b.position.fromArray(spec.pos); b.userData.planetBody=new T.Mesh(); b.add(b.userData.planetBody);
  b.userData.sunDir=new T.Vector3(...system.starPos).sub(b.position).normalize(); b.updateMatrixWorld(true);return b;
}
function mockDoc(){
  const doc={}; class Elem{
    constructor(){this.children=[];this.style={};this.dataset={};this.handlers={};this.attrs={};this.isConnected=true}
    append(...cs){this.children.push(...cs)} setAttribute(k,v){this.attrs[k]=v} hasAttribute(k){return Object.hasOwn(this.attrs,k)}
    addEventListener(k,f){this.handlers[k]=f} click(){this.handlers.click()} contains(o){return this===o||this.children.some(c=>c.contains?.(o))}
    closest(){return null} focus(){doc.activeElement=this}
  }
  doc.createElement=()=>new Elem();doc.body=new Elem();return doc;
}
test('real catalog spec takes the side-on route before the generic gas rail; 101 samples stay clear of the solid body',()=>{
  assert.equal(spec.radius,34); assert.equal(spec.planetType,'gas'); assert(hasNativeSixFlight(spec.id,system.id));
  assert(!hasNativeSixFlight(spec.id,'ancient-gate')); let last=null,motion=0;
  for(let i=0;i<=100;i++){const q=sampleBodyShowcase(spec,i/100,ctx),r=new T.Vector3(...spec.pos);
    assert.equal(q.mode,'body:bet-hotjup');assert.equal(q.fov,51);
    assert(q.shipWorld.distanceTo(r)>2.5*spec.radius&&q.camWorld.distanceTo(r)>2.5*spec.radius);
    if(last)motion+=q.shipWorld.distanceTo(last);last=q.shipWorld;
  }
  assert(motion>4*spec.radius);assert.notEqual(sampleBodyShowcase(neighbor,.32,ctx).fov,51);
  assert.notEqual(sampleBodyShowcase(spec,.32,{...ctx,systemId:'other'}).fov,51);
});
test('production registry on a CPU DOM double: default mount, G, compare through shader attributes, reset, remount and neighbor cleanup',()=>{
  const doc=mockDoc(),cv=doc.createElement('canvas'),b=group(spec),other=group(neighbor);
  const sc={currentSystemId:system.id,warpState:'idle',telescopeTarget:null,clock:{elapsedTime:1},camera:new T.PerspectiveCamera(),
    wonderMeshes:[{spec,mesh:b},{spec:neighbor,mesh:other}],stopWonderDive(){this.wonderDive.active=false}};
  const route=s=>({active:true,systemId:system.id,mode:'body:'+s.id,bodyId:s.id,u:.59,paused:false});
  sc.wonderDive=route(spec);const api=createNativeSixFlight(doc,sc,cv,()=>{}),hud=doc.body.children[0],buttons=hud.children[1].children;
  const compare=buttons.find(x=>x.dataset.nativeFlightAction==='compare'),leave=buttons.find(x=>x.dataset.nativeFlightAction==='exit');
  const pressG=()=>assert(api.handleKey({code:'KeyG',target:cv,preventDefault(){}}));
  const plume=()=>b.children.find(c=>c.isMesh&&c.material.uniforms?.extension);
  const axisExtent=()=>{const p=plume(),g=p.geometry,m=p.material,a=g.getAttribute('position'),l=g.getAttribute('longPosition'),u=m.uniforms.extension.value;
    assert.match(m.vertexShader,/mix\(position,longPosition,extension\)/);assert.match(m.fragmentShader,/vDye\.a\*feather\*vEdge\.y/);
    let max=0, core=0;for(let i=0;i<a.count;i++){const z=(a.getZ(i)*(1-u)+l.getZ(i)*u)*p.scale.z/spec.radius;max=Math.max(max,z);
      const dye=g.getAttribute('dye'),fade=g.getAttribute('fades');
      if(Math.abs(fade.getX(i))<.04&&dye.getW(i)*fade.getY(i)>.01)core=Math.max(core,z);
    }return {max,core}};
  cv.focus();api.sync(.25);let orig=plume();assert(orig);assert.equal(compare.hidden,true);assert.equal(hud.dataset.route,'deep-approach:bet-hotjup');
  const a=axisExtent();assert(Math.abs(a.max-1.8)<.00011);pressG();assert.equal(doc.activeElement,compare);
  compare.click();const otherMode=axisExtent();assert.equal(plume(),orig);assert(Math.abs(otherMode.max-5.4)<.00011);
  assert(otherMode.core-a.core>1.5);assert(otherMode.core<otherMode.max); // geometrical tip is not the last visibly lit pixel
  compare.click();assert.deepEqual(axisExtent(),a);compare.click();pressG();assert.deepEqual(axisExtent(),a);assert.equal(plume(),orig);
  pressG();leave.click();assert(!plume());assert.equal(doc.activeElement,cv);
  sc.wonderDive=route(neighbor);api.sync(.25);assert(!plume());assert(!other.children.some(c=>c.material?.uniforms?.extension));assert.equal(hud.dataset.route,'');
  sc.wonderDive=route(spec);api.sync(.25);assert.notEqual(plume(),orig);assert.deepEqual(axisExtent(),a);
});
