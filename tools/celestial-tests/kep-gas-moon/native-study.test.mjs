import assert from 'node:assert/strict';
import test from 'node:test';
import {openNativeStudy} from '../../../src/celestial-observers/kep-gas-moon/native-study.mjs';
import {ID, SYSTEM, ROUTE, STATIONS, phaseGain, sourceTrace} from '../../../src/celestial-observers/kep-gas-moon/model.mjs';

function fixture(){
  const doc={defaultView:{AbortController},getElementById:id=>id==='explore-canvas'?canvas:null};
  class Element extends EventTarget {
    constructor(){
      super();
      this.open=false;
      this.dataset={};
      this.style={};
      this.attr={};
      this.isConnected=true;
    }
    setAttribute(k,v){this.attr[k]=v;}
    hasAttribute(k){return k in this.attr;}
    closest(){return null;}
    focus(){doc.activeElement=this;}
    showModal(){this.open=true;this.focus();}
    close(){this.open=false;this.dispatchEvent(new Event('close'));}
    remove(){this.isConnected=false;if(doc.activeElement===this)doc.activeElement=doc.body;}
    append(n){n.isConnected=true;}
  }
  const canvas=new Element(),trigger=new Element(), mounted=[], exits=[];
  doc.body=new Element();
  doc.activeElement=trigger;
  doc.createElement=tag=>{assert.equal(tag,'dialog');return new Element();};
  const dive={active:true,mode:'body:'+ID,bodyId:ID,systemId:SYSTEM,paused:false};
  const mesh={isObject3D:true};
  const item={spec:{id:ID,parentId:'kep-gas',planetType:'ice'},mesh};
  const scene={currentSystemId:SYSTEM,warpState:'idle',wonderDive:dive,wonderMeshes:[item]};
  const workerFactory=()=>{throw Error('fake mount must only receive this factory');};
  const options={doc,scene,trigger,workerFactory,onExit:info=>exits.push(info)};
  const mount=(el,o)=>{
    assert.equal(el.open,true);
    assert.equal(o.workerFactory,workerFactory);
    const m={el,o,released:0};
    mounted.push(m);
    return {destroy(){m.released++;}};
  };
  return {doc,canvas,trigger,scene,dive,item,mount,mounted,exits,options};
}

test('real flight effect identity gates instrument mounting',()=>{
  for(const change of [f=>f.scene.warpState='charging',f=>f.scene.currentSystemId='dyson-horizon',
    f=>f.dive.systemId='dyson-horizon',f=>f.dive.active=false,f=>f.dive.bodyId='kep-gas',
    f=>f.dive.mode='telescope:kepler',f=>f.item.spec.parentId='dys-gas',f=>f.item.mesh=null,
    f=>f.scene.telescopeTarget={}]) {
    const f=fixture();change(f);
    assert.equal(openNativeStudy(f.options,f.mount),null);
    assert.deepEqual(f.mounted,[]);
  }
});

test('open once, release once, resume the same flight and restore launcher focus',()=>{
  const f=fixture(), a=openNativeStudy(f.options,f.mount);
  assert.equal(a.closed,false);
  assert.equal(a.element.dataset.route,ROUTE);
  assert.equal(a.element.dataset.channel,'instrument-renderer');
  assert.equal(f.doc.activeElement,a.element);
  assert.equal(f.dive.paused,true);
  assert.equal(openNativeStudy(f.options,f.mount),a);
  assert.equal(f.mounted.length,1);
  f.mounted[0].o.onExit({lastStation:3});
  a.close();
  a.destroy();
  assert.equal(f.mounted[0].released,1);
  assert.equal(a.element.isConnected,false);
  assert.equal(f.doc.activeElement,f.trigger);
  assert.equal(f.dive.paused,false);
  assert.deepEqual(f.exits,[{id:ID,system:SYSTEM,route:ROUTE,reason:'closed',lastStation:3}]);
});

test('route change and native dismiss leave no resources; already paused state is preserved',()=>{
  const f=fixture();
  f.dive.paused=true;
  const a=openNativeStudy(f.options,f.mount);
  f.scene.currentSystemId='dyson-horizon';
  assert.equal(a.sync(),false);
  assert.equal(f.mounted[0].released,1);
  assert.equal(f.dive.paused,true);
  assert.equal(f.exits[0].reason,'route-changed');
  f.scene.currentSystemId=SYSTEM;
  const b=openNativeStudy(f.options,f.mount);
  const event=new Event('cancel',{cancelable:true});
  b.element.dispatchEvent(event);
  assert.equal(event.defaultPrevented,true);
  assert.equal(f.mounted[1].released,1);
  assert.equal(f.dive.paused,true);
  assert.equal(f.exits[1].reason,'closed');
  const c=openNativeStudy(f.options,f.mount);
  c.destroy();
  assert.equal(f.mounted[2].released,1);
  assert.equal(f.exits.length,2);
});

test('unhandled Escape fallback closes the instrument without taking over flight',()=>{
  const f=fixture(), a=openNativeStudy(f.options,f.mount);
  let prevented=false;
  assert.equal(a.handleKey({key:'Escape',preventDefault(){prevented=true;}}),true);
  assert.equal(prevented,true);
  assert.equal(f.dive.active,true);
  assert.equal(f.dive.paused,false);
  assert.equal(f.doc.activeElement,f.trigger);
});

test('fixed-pose phase detector distinguishes phase brightness from source projection',()=>{
  const backlight={...STATIONS[2],phase:158};
  const side={...backlight,phase:90};
  assert.equal(phaseGain(backlight.phase).toFixed(2),'12.89');
  assert.equal(phaseGain(side.phase),1);
  assert.deepEqual(sourceTrace(backlight),sourceTrace(side));
  assert.notDeepEqual(sourceTrace(backlight),sourceTrace({...backlight,yaw:70}));
});
