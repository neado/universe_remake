import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAcenIIIRockGlobe} from '../../../src/celestial-observers/acen-iii/index.js';
import {overprint, packHeight} from '../../../src/celestial-observers/acen-iii/regolith.mjs';
import {syncTolimanIIIWeathering} from '../../../src/celestial-observers/acen-iii/survey.mjs';

test('the younger asymmetric doublet cuts the old floor and raises fresh lips',()=>{
  const floor=overprint(.165,-.236,.5), rim=overprint(.237,-.236,.5);
  const pit=overprint(.277,-.166,.5);
  assert.ok(floor.h < -.008 && pit.h<-.003 && pit.h>floor.h);
  assert.ok(rim.h>.004 && rim.fresh>.28);
  assert.equal(overprint(-.4,.5,1),null);
  assert.notEqual(overprint(.322,-.236,.7).fresh,overprint(.165,-.079,.7).fresh);
  assert.deepEqual([-.2,0,.2].map(packHeight),[0,128,255]);
});

test('radial displacement, welded seam/poles, immutable CPU bake and separate GPU lifetimes',()=>{
  assert.throws(()=>createAcenIIIRockGlobe(THREE,NaN), RangeError);
  const first=createAcenIIIRockGlobe(THREE,580);
  const next=createAcenIIIRockGlobe(THREE,7);
  assert.notEqual(first.geometry,next.geometry);
  const at=(m,i)=>new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position,i);
  const {widthSegments:w,heightSegments:h}=first.geometry.parameters;
  let lo=Infinity,hi=-Infinity;
  for(let j=0;j<=h;j++){
    const start=j*(w+1);
    assert.ok(at(first,start).distanceTo(at(first,start+w))<.0002,'seam');
    for(let i=start;i<=start+w;i++){
      const p=at(first,i).divideScalar(580), q=at(next,i).divideScalar(7);
      lo=Math.min(lo,p.length());hi=Math.max(hi,p.length());
      assert.ok(p.distanceTo(q)<2e-7);
      if(j===0 || j===h) assert.ok(at(first,start).distanceTo(at(first,i))<.0002,'pole');
    }
  }
  assert.ok(lo<.97 && lo>.93 && hi>1.015 && hi<1.07);
  const u=first.material.uniforms,v=next.material.uniforms;
  assert.equal(u.uTolimanBand.value,0);
  u.uTolimanBand.value=1;
  assert.equal(v.uTolimanBand.value,0);
  let releases=0;
  for(const k of ['uRockColor','uRockNormal','uBasinColor','uBasinNormal']){
    assert.notEqual(u[k].value,v[k].value);
    assert.equal(u[k].value.image.data,v[k].value.image.data);
    u[k].value.addEventListener('dispose',()=>releases++);
  }
  assert.ok(u.uBasinNormal.value.image.data.some((x,i)=>i%4===3 && x>135));
  first.material.dispose(); first.geometry.dispose();
  assert.equal(releases,4);
  next.material.dispose();next.geometry.dispose();
});

test('no panel for sibling stages or stages without the authored rock marker',()=>{
  const app={get ownerDocument(){throw Error('must not touch DOM');}};
  syncTolimanIIIWeathering(app,{tolimanIIIComposition:{},primary:{userData:{tolimanIIIRock:true}}},false);
  syncTolimanIIIWeathering(app,{tolimanIIIComposition:{},primary:{userData:{}}},true);
  syncTolimanIIIWeathering(app,null,true);
});

test('material controls preserve live-stage choice but reject stale clicks on exit or replacement',()=>{
  class Element {
    constructor(tag){this.tag=tag;this.dataset={};this.children=[];this.events={};this.attrs={};}
    append(...children){for(const c of children){c.parent=this;this.children.push(c);}}
    remove(){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
    get isConnected(){return this.tag==='app'||Boolean(this.parent?.isConnected);}
    setAttribute(k,v){this.attrs[k]=v;}
    addEventListener(name,listener){this.events[name]=listener;}
  }
  const app=new Element('app');
  app.ownerDocument={createElement:tag=>new Element(tag)};
  const make=()=>({tolimanIIIComposition:{},primary:{userData:{tolimanIIIRock:true},
    material:{uniforms:{uTolimanBand:{value:0}}}}});
  let resets=0,wakes=0;
  const stage=make(),second=make();
  const show=s=>syncTolimanIIIWeathering(app,s,true,()=>{resets++},()=>{wakes++});
  const buttons=()=>app.children[0].children.find(x=>x.tag==='div').children;
  show(stage);show(stage);
  assert.equal(app.children.length,1);
  const initial=buttons();
  assert.deepEqual(initial.map(b=>b.dataset.tolimanIiiBand),['natural','rake','profile']);
  initial[1].events.click();initial[1].events.click();
  assert.equal(stage.primary.material.uniforms.uTolimanBand.value,1);
  assert.equal(resets,1);assert.equal(wakes,1);
  syncTolimanIIIWeathering(app,stage,false);
  assert.equal(app.children.length,0);
  initial[2].events.click();
  assert.equal(stage.primary.material.uniforms.uTolimanBand.value,1);
  show(stage);
  assert.equal(buttons()[1].attrs['aria-pressed'],'true');
  const stale=buttons()[2];
  show(second);stale.events.click();
  assert.equal(buttons()[0].attrs['aria-pressed'],'true');
  assert.equal(stage.primary.material.uniforms.uTolimanBand.value,1);
  assert.equal(second.primary.material.uniforms.uTolimanBand.value,0);
  assert.equal(wakes,1);
});
