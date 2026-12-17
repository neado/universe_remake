import test from 'node:test';
import assert from 'node:assert/strict';
import {openNativeStudy} from '../../../src/celestial-observers/bin-icegiant/index.js';
import {camera,probe} from '../../../src/celestial-observers/bin-icegiant/model.js';

// Lifecycle simulation only. Missing WebGL intentionally exercises the
// original instrument's visible fallback, not its actual browser rendering.
function fixture(){
  const nodes=new Map(), frames=new Map();
  let raf=0, host=null;
  const doc={};
  class Element extends EventTarget {
    isConnected=true;
    hidden=false;
    open=false;
    dataset={};
    querySelector(key){if(!nodes.has(key)) nodes.set(key,new Element());return nodes.get(key);}
    querySelectorAll(){return [];}
    attachShadow(){return new Element();}
    showModal(){this.open=true;}
    close(){this.open=false;}
    focus(){doc.activeElement=this;}
    closest(){return this.hidden?this:null;}
    setAttribute(){}
    hasAttribute(){return false;}
    cloneNode(){return new Element();}
    replaceWith(){}
    getContext(){return null;}
    append(x){host=x;}
    remove(){if(host===this)host=null;this.isConnected=false;}
  }
  doc.body=new Element();
  doc.createElement=()=>new Element();
  doc.getElementById=()=>nodes.get('explore');
  doc.defaultView={requestAnimationFrame(fn){frames.set(++raf,fn);return raf;},
    cancelAnimationFrame(id){frames.delete(id);}};
  const canvas=new Element(); nodes.set('explore',canvas);
  const trigger=new Element(); trigger.focus();
  const dive={active:true,systemId:'cygnus-binary',bodyId:'bin-icegiant',mode:'body:bin-icegiant',paused:false};
  const scene={wonderDive:dive,currentSystemId:'cygnus-binary',warpState:'idle',telescopeTarget:null};
  let exits=0, resets=0;
  return {doc,scene,dive,trigger,canvas,nodes,
    host:()=>host,exits:()=>exits,resets:()=>resets,
    frames:()=>frames.size,tick(){for(const [id,cb] of [...frames]){frames.delete(id);cb(1);}},
    open:(s=scene)=>openNativeStudy({doc,scene:s,trigger,
      onExit(){++exits;},resetFlightInput(){++resets;}})};
}

test('native launch is exact; ordinary travel and neighboring routes do not mount',()=>{
  const f=fixture();
  for(const patch of [{mode:'system-showcase'},{active:false},{bodyId:'bin-moon'},{systemId:'arrakis-dune'}])
    assert.equal(f.open({...f.scene,wonderDive:{...f.dive,...patch}}),null);
  for(const patch of [{currentSystemId:'arrakis-dune'},{warpState:'cruise'},{telescopeTarget:{id:'obs-m1'}}])
    assert.equal(f.open({...f.scene,...patch}),null);
  assert.equal(f.host(),null);
});

test('original exit returns focus and existing pause state; close is idempotent',()=>{
  const f=fixture();
  const handle=f.open();
  assert.ok(handle&&f.host()); assert.equal(f.open(),null);
  assert.equal(f.dive.paused,true); assert.equal(f.nodes.get('.open').hidden,true);
  assert.equal(f.nodes.get('dialog').open,true);
  f.nodes.get('#exit').onclick();
  handle.close(); handle.close();
  assert.equal(f.exits(),1); assert.equal(f.resets(),2);
  assert.equal(f.frames(),0); assert.equal(f.host(),null);
  assert.equal(f.dive.paused,false); assert.equal(f.doc.activeElement,f.trigger);
  f.dive.paused=true;
  f.open().close();
  assert.equal(f.dive.paused,true); assert.equal(f.exits(),2);
});

test('route loss or replacement cleans up once and returns to the flight canvas',()=>{
  for(const replacement of [true,false]){
    const f=fixture(), handle=f.open();
    if(replacement) f.scene.wonderDive={...f.dive,paused:false};
    else f.scene.wonderDive.active=false;
    f.tick(); handle.close();
    assert.equal(f.host(),null);assert.equal(f.frames(),0);
    assert.equal(f.dive.paused,false);assert.equal(f.doc.activeElement,f.canvas);
    assert.equal(f.exits(),1);
  }
});

test('preserved ring probe reproduces the original indexed measurement',()=>{
  const point=probe(camera(5,1600/900),(584-800)/900,.5-155/900);
  assert.equal(point.blue.cosine.toFixed(2),'0.84');
  assert.equal(point.blue.crossing.toFixed(2),'1.56');
  assert.equal(point.red.cosine.toFixed(2),'0.66');
  assert.equal(point.red.crossing,Infinity);
});
