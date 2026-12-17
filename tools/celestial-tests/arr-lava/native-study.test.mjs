import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { createNativeStudyLauncher, nativeStudyActive } from '../../../src/celestial-observers/arr-lava/native-study.mjs';
import { openNativeStudy, relativeFlux } from '../../../src/celestial-observers/arr-lava/index.mjs';
import { panel } from '../../../src/celestial-observers/arr-lava/panel.mjs';

function flight() {
  return {
    currentSystemId:'arrakis-dune',
    lockedWonderId:'arr-lava',
    warpState:'idle',
    wonderDive:{active:true,systemId:'arrakis-dune',bodyId:'arr-lava',mode:'body:arr-lava',u:.56},
    wonderMeshes:[{spec:{id:'arr-lava',planetType:'lava'},mesh:new Group()}],
  };
}
function local() {
  const doc={body:{}}, scene=flight(), track=[];
  const trigger={ownerDocument:doc,isConnected:true,focus:opts=>track.push(['focus',opts])};
  const request={doc,scene,trigger,onExit:()=>track.push('exit')};
  return {request,doc,scene,track,trigger};
}

test('actual exported launcher rejects a fixture approach, neighbor, stale lock/orbit and telescope',()=>{
  const valid=flight();
  assert.equal(nativeStudyActive(valid),true);
  const wrong = [
    {...valid,wonderDive:null,flightController:{autopilot:{arrived:true,targetId:'arr-lava'}}},
    {...valid,lockedWonderId:'arr-desert'},
    {...valid,currentSystemId:'cygnus-binary'},
    {...valid,warpState:'outgoing'},
    {...valid,telescopeTarget:{id:'arr-lava'}},
    {...valid,wonderDive:{...valid.wonderDive,active:false}},
    {...valid,wonderDive:{...valid.wonderDive,systemId:'cygnus-binary'}},
    {...valid,wonderDive:{...valid.wonderDive,bodyId:'arr-desert'}},
    {...valid,wonderDive:{...valid.wonderDive,mode:'atlas-orbit:arr-lava'}},
    {...valid,wonderMeshes:[]},
    {...valid,wonderMeshes:[null,{spec:{id:'arr-lava',planetType:'water'},mesh:new Group()}]},
    {...valid,wonderMeshes:[{spec:{id:'arr-lava',planetType:'lava'},mesh:{}}]},
  ];
  for (const scene of wrong) {
    assert.equal(nativeStudyActive(scene),false);
    assert.equal(openNativeStudy({doc:{body:{}},scene}),null);
  }
});

test('same dive gets one mount; normal exit destroys and focuses same-route trigger exactly once',()=>{
  const {request,doc,track} = local();
  let dismiss;
  const open = createNativeStudyLauncher((owner,onUserExit)=>{
    assert.equal(owner,doc);
    dismiss=onUserExit;
    track.push('mount');
    return {open:()=>track.push('open'),remove:()=>track.push('remove')};
  });
  const session=open(request);
  assert.equal(open({...request,onExit:()=>assert.fail('duplicate must not replace owner')}),session);
  dismiss();
  session.close();
  dismiss();
  assert.deepEqual(track,['mount','open','remove',['focus',{preventScroll:true}],'exit']);
  assert.notEqual(open(request),session);
});

test('route-loss close tears down without focusing the stale trigger; replacement gets an independent lease',()=>{
  const { request, scene, track }=local();
  const open=createNativeStudyLauncher(()=>({open(){track.push('open');},remove(){track.push('remove');}}));
  const old=open(request);
  // The engine can replace the dive with another object even if the ID stays the same.
  scene.wonderDive={...scene.wonderDive,u:0};
  const newSession=open(request);
  assert.notEqual(old,newSession);
  old.close();
  assert.deepEqual(track,['open','remove','exit','open']);
  scene.wonderDive.active=false;
  assert.equal(open(request),null);
  newSession.close();
  assert.deepEqual(track,['open','remove','exit','open','remove','exit']);
});

test('native host is removed on open failure, no false exit, and a second try is possible',()=>{
  const { request, track }=local();
  let failures=1;
  const open=createNativeStudyLauncher(()=>({
    open(){if(failures-- > 0) throw new Error('could not show modal');track.push('open');},
    remove(){track.push('remove');},
  }));
  assert.throws(()=>open(request),/could not show modal/);
  assert.deepEqual(track,['remove']);
  const session=open({...request,trigger:{...request.trigger,isConnected:false}});
  session.close();
  assert.deepEqual(track,['remove','open','remove','exit']);
});

test('original real survey controls and wavelength maths remain wired through the target entry',()=>{
  assert.equal(typeof openNativeStudy,'function');
  assert.match(panel,/2 μm/);
  assert.match(panel,/4.5 μm/);
  assert.match(panel,/min="800" max="2400"/);
  assert.match(panel,/curve/);
  const cool=1100, hot=2300;
  assert.ok(relativeFlux(2,hot)>relativeFlux(2,cool));
  assert.ok(relativeFlux(4.5,hot)>relativeFlux(4.5,cool));
  assert.ok(relativeFlux(2,hot)/relativeFlux(4.5,hot)>relativeFlux(2,cool)/relativeFlux(4.5,cool));
});
