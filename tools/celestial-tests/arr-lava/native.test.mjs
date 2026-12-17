// Object-level tests. These are NOT the in-game proof; the coordinator must
// capture the player route from the frozen native artifacts independently.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { createNativeEffect } from '../../../src/celestial-observers/arr-lava/native.mjs';

const exact = {
  systemId: 'arrakis-dune', id: 'arr-lava', route: 'deep-approach:arr-lava', radius: 11.5,
};
function host() {
  const body = new Group();
  const uLight = { value: new Vector3(620,8,-420).normalize() };
  const surface = new Mesh(new SphereGeometry(exact.radius,80,52),new ShaderMaterial({uniforms:{uLight}}));
  const plume = new Group();
  surface.add(plume);
  body.userData.planetBody = surface;
  body.add(surface);
  return {body, surface, uLight, plume};
}

test('guard: refuse neighbors, aliases, stale route, wrong system and invalid radius without touching the host',()=>{
  const {body,surface,plume} = host();
  for (const mismatch of [
    {id:'arr-desert'}, {id:'arr-moon'}, {id:'bin-lava'}, {route:'deep-approach:arr-moon'},
    {route:'atlas-orbit:arr-lava'}, {systemId:'cygnus-binary'}, {radius:NaN}, {radius:0},
    {radius:Infinity}, {body:null},
  ]) assert.equal(createNativeEffect({...exact,body,...mismatch}),null);
  assert.deepEqual(surface.children,[plume]);
  const foreign=host();
  body.userData.planetBody=foreign.surface;
  assert.equal(createNativeEffect({...exact,body}),null);
  assert.deepEqual(foreign.surface.children,[foreign.plume]);
});

test('terrain is a non-flat depth-tested indexed shell in the existing rotating frame',()=>{
  const {body,surface,uLight,plume}=host();
  const fx=createNativeEffect({...exact,body});
  const skin=surface.children.find(x=>x.name==='arr-lava:thermal-relief');
  assert.ok(skin.isMesh && skin.material.isShaderMaterial);
  assert.equal(skin.material.uniforms.uLight,uLight);
  assert.equal(skin.material.depthTest,true);
  assert.equal(skin.material.depthWrite,true);
  assert.equal(skin.material.transparent,false);
  assert.equal(surface.children[0],plume);
  assert.equal(fx.getReadout().draws,0);
  assert.equal(fx.getReadout().drawnMode,null);
  const g=skin.geometry, p=g.getAttribute('position'), n=g.getAttribute('normal'), field=g.getAttribute('arrField');
  assert.ok(p.count>20000 && g.index.count>100000);
  assert.equal(p.count,field.count);
  assert.equal(p.count,fx.getReadout().vertexCount);
  let min=Infinity, max=-Infinity, peak=-Infinity, low=-Infinity, high=-Infinity;
  let hotH=0, coldH=0, hotN=0, coldN=0;
  const v=new Vector3();
  for(let i=0; i<p.count; ++i){
    const r=v.fromBufferAttribute(p,i).length()/exact.radius;
    const T=field.getX(i);
    assert.ok(r>1 && r<1.03);
    assert.ok(Math.abs(v.fromBufferAttribute(n,i).length()-1)<.00001);
    min=Math.min(min,r); max=Math.max(max,r); peak=Math.max(peak,T);
    if (T>=1750){hotH+=r; hotN++;}
    if (T<1000){coldH+=r; coldN++;}
    if (i%225===0){
      low=field.getX(i);
      high=field.getX(i+224);
      assert.equal(low,high);
    }
  }
  assert.ok(max-min>.01);
  assert.ok(hotN>1000 && coldN>5000 && coldH/coldN>hotH/hotN+.005);
  assert.equal(peak,fx.getReadout().peakK);
  assert.ok(fx.getReadout().hotFraction>.03 && fx.getReadout().hotFraction<.3);
  fx.dispose();
});

test('the actual draw uniforms change, while stale draw and invisible host stay unverified',()=>{
  const {body,surface}=host();
  const fx=createNativeEffect({...exact,body});
  assert.equal(createNativeEffect({...exact,body:surface}),fx);
  const skin=surface.getObjectByName('arr-lava:thermal-relief');
  const {uMode,uGain,uTime}=skin.material.uniforms;
  assert.equal(uMode.value,0);
  assert.equal(fx.getReadout().channel,'main-renderer');
  assert.equal(fx.getReadout().visible,true);
  const start=uGain.value;
  fx.update(NaN); fx.update(-1); fx.update(0);
  assert.equal(uTime.value,0);
  fx.update(.07); assert.equal(uTime.value,.07);
  assert.equal(fx.toggle(),true);
  assert.equal(uMode.value,1);
  assert.ok(uGain.value>start);
  assert.equal(fx.getReadout().heatGain,uGain.value);
  assert.equal(fx.getReadout().drawnMode,null);
  assert.equal(fx.getReadout().draws,0);
  assert.equal(fx.setMode(-1),false);
  assert.equal(fx.setMode('0'),false);
  assert.equal(uMode.value,1);
  body.visible=false; assert.equal(fx.getReadout().visible,false);
  body.visible=true; assert.equal(fx.getReadout().visible,true);
  assert.equal(fx.toggle(),true);
  assert.equal(uMode.value,0);
  assert.equal(uGain.value,start);
  fx.dispose();
});

test('exit frees only owned resources once; reopen restores default mode and deterministic relief',()=>{
  const {body,surface,plume}=host();
  const fx=createNativeEffect({...exact,body});
  const skin=surface.getObjectByName('arr-lava:thermal-relief');
  const firstField=skin.geometry.attributes.arrField.array;
  const disposed=[];
  for (const [name,obj] of [
    ['skin',skin.geometry],['shader',skin.material],['noise',skin.material.uniforms.uNoise.value],
    ['host-geometry',surface.geometry],['host-material',surface.material],
  ]) obj.addEventListener('dispose',()=>disposed.push(name));
  fx.setMode(1); fx.dispose(); fx.dispose();
  assert.deepEqual(disposed.sort(),['noise','shader','skin']);
  assert.deepEqual(surface.children,[plume]);
  assert.equal(fx.toggle(),false);
  assert.equal(fx.getReadout().visible,false);
  const fresh=createNativeEffect({...exact,body});
  assert.notEqual(fresh,fx);
  assert.equal(fresh.getReadout().mode,0);
  const replacement=surface.getObjectByName('arr-lava:thermal-relief');
  assert.deepEqual(replacement.geometry.attributes.arrField.array,firstField);
  fresh.dispose();
});
