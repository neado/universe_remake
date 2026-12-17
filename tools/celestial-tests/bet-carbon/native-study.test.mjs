import test from 'node:test';
import assert from 'node:assert/strict';
import { isNativeStudyRoute, openNativeStudy } from '../../../src/celestial-observers/bet-carbon/index.mjs';
import { ID,SYSTEM,ROUTE,stations,lenses,project } from '../../../src/celestial-observers/bet-carbon/model.mjs';

function scene(){
  return {
    currentSystemId:SYSTEM, lockedWonderId:ID, warpState:'idle',
    wonderDive:{active:true,bodyId:ID,systemId:SYSTEM,mode:'body:'+ID,paused:false},
    wonderMeshes:[{spec:{id:ID,planetType:'obsidian',planetVariant:1},mesh:{isObject3D:true}}],
  };
}

test('native route refuses generic flight, neighbours, wrong system and transient modes',()=>{
  assert.equal(isNativeStudyRoute(scene()),true);
  assert.equal(isNativeStudyRoute({currentSystemId:SYSTEM,lockedWonderId:ID,warpState:'idle',
    flightController:{autopilot:{targetId:ID,active:true}}}),false);
  for(const patch of [
    {currentSystemId:'cygnus-binary'},{lockedWonderId:'bet-hotjup'},{warpState:'charging'},
    {telescopeTarget:'bet-star'},{wonderMeshes:[]},
  ]){
    const s={...scene(),...patch};
    assert.equal(isNativeStudyRoute(s),false);
    assert.equal(openNativeStudy({doc:stubDocument(),scene:s}),null);
  }
  for(const patch of [{active:false},{bodyId:'bet-icegiant'},{systemId:'vela-pulsar'},{mode:'generic'}]){
    const s=scene();
    Object.assign(s.wonderDive,patch);
    assert.equal(isNativeStudyRoute(s),false);
  }
});

class NodeStub extends EventTarget {
  constructor(doc,tag){
    super();
    this.ownerDocument=doc;this.tagName=tag;this.children=[];this.style={};this.dataset={};
    this.open=false;this.hidden=false;
  }
  setAttribute(){}
  append(child){this.children.push(child);child.parent=this;}
  attachShadow(){
    const shadow=new NodeStub(this.ownerDocument,'shadow');
    this.append(shadow);
    return shadow;
  }
  get isConnected(){return this.tagName==='body'||Boolean(this.parent?.isConnected);}
  closest(){return (this.hidden||this.inert)?this:(this.parent?.closest()||null);}
  remove(){
    if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
  }
  focus(){this.ownerDocument.activeElement=this;}
  showModal(){this.open=true;}
  close(){this.open=false;this.dispatchEvent(new Event('close'));}
  getContext(){return null;}
}

function stubDocument(){
  const doc=new EventTarget(),win=new EventTarget(),watch=new Map();
  let seq=0;
  doc.body=new NodeStub(doc,'body');doc.defaultView=win;
  doc.querySelector=()=>doc.body.children.find(n=>n.tagName==='dialog'&&n.open)||null;
  doc.createElement=tag=>new NodeStub(doc,tag);
  win.AbortController=AbortController;
  win.cancelAnimationFrame=id=>watch.delete(id);
  win.clearTimeout=()=>{};
  win.requestAnimationFrame=cb=>{watch.set(++seq,cb);return seq;};
  doc.tick=()=>{
    const pending=[...watch.values()];
    watch.clear();
    for(const cb of pending)cb();
  };
  doc.pending=()=>watch.size;
  return doc;
}

test('one modal, compatible unsupported-GPU exit, restore focus, release pause and re-entry',()=>{
  const doc=stubDocument(),s=scene(),trigger=doc.createElement('button');
  doc.body.append(trigger);
  trigger.focus();
  let exited=0,resets=0;
  const args={doc,scene:s,trigger,onExit:()=>exited++,resetInput:()=>resets++};
  const a=openNativeStudy(args),dialog=doc.querySelector();
  assert(a);
  assert.equal(dialog.dataset.nativeStudy,ROUTE);
  assert.equal(doc.activeElement.tagName,'canvas');
  assert.equal(s.wonderDive.paused,true);
  assert.equal(openNativeStudy(args),null);
  // Our stub deliberately supplies no GL context. A UI message is not a successful draw.
  assert.equal(a.getReadout().state,'failed');
  assert.equal(a.getReadout().draws,0);
  dialog.dispatchEvent(new Event('cancel',{cancelable:true}));
  a.close();
  assert.equal(exited,1);
  assert.equal(resets,2);
  assert.equal(doc.querySelector(),null);
  assert.equal(doc.pending(),0);
  assert.equal(doc.activeElement,trigger);
  assert.equal(s.wonderDive.paused,false);

  s.wonderDive.paused=true; // shared flight controls had previously held the pose
  const b=openNativeStudy(args);
  assert(b);
  b.close();
  assert.equal(s.wonderDive.paused,true);
  assert.equal(exited,2);
});

test('route replacement clears the dialog without modifying the next flight or focusing a detached trigger',()=>{
  const doc=stubDocument(),s=scene(),trigger=doc.createElement('button');
  doc.body.append(trigger);
  let exited=0;
  assert(openNativeStudy({doc,scene:s,trigger,onExit:()=>exited++}));
  trigger.remove();
  s.wonderDive={ ...s.wonderDive, bodyId:'bet-hotjup', paused:false };
  s.lockedWonderId='bet-hotjup';
  doc.tick();
  assert.equal(exited,1);
  assert.equal(doc.querySelector(),null);
  assert.equal(doc.pending(),0);
  assert.notEqual(doc.activeElement,trigger);
  assert.equal(s.wonderDive.paused,false);
});

test('preserved four source channels use the same projection; six original stations remain distinct',()=>{
  assert.deepEqual(lenses.map(([name])=>name),['合成','反光','热脉','高程']);
  const poses=stations.map((s,i)=>project(i,1600,900,s.spin,0));
  assert.equal(new Set(poses.map(JSON.stringify)).size,6);
  for(const mode of [1,2,3]){
    const got=project(0,1600,900,stations[0].spin,mode);
    assert.deepEqual(got,{...poses[0],lens:mode});
  }
});
