import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {position,regimes} from '../../../src/celestial-observers/bet-comet/model.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/bet-comet/native.mjs';
import {cometFlight} from '../../../src/celestial-observers/bet-comet/camera.mjs';
const opts={id:'bet-comet',systemId:'betelgeuse-supergiant',radius:5.8,route:'deep-approach:bet-comet'};
const sample=(g,b,t=.8)=>position(t,g,.22,.36,.42,b);
test('radiation-pressure comparison repositions fine dust farther than coarse dust, leaving transverse coordinates invariant',()=>{for(const g of [.16,.78]){const a=sample(g,regimes[0].beta),b=sample(g,regimes[1].beta);assert(a[0]>b[0]);assert.deepEqual(a.slice(1),b.slice(1));}const dx=g=>sample(g,1)[0]-sample(g,.32)[0];assert(dx(.78)>dx(.16)*2);});
test('zero-age emission anchor not displaced; deflection grows with grain age squared',()=>{assert.deepEqual(sample(.8,1,0),sample(.8,.32,0));const dx=t=>sample(.8,1,t)[0]-sample(.8,.32,t)[0];assert(Math.abs(dx(.8)/dx(.4)-4)<1e-9);});
test('claimed body only; native replacement restores the original individual visibility flags on disposal',()=>{const body=new T.Group();for(const g of [new T.IcosahedronGeometry(1,0),new T.PlaneGeometry(),new T.CylinderGeometry(),new T.CylinderGeometry()])body.add(new T.Mesh(g));body.children[1].visible=false;assert.equal(createNativeEffect({...opts,body,systemId:'cygnus-binary'}),null);const a=createNativeEffect({...opts,body});assert.equal(createNativeEffect({...opts,body}),a);let s=a.getReadout();assert(s.geometryMounted&&s.grains>20000);a.toggle();assert.notDeepEqual(s.positionSample,a.getReadout().positionSample);a.resetDefault();assert.deepEqual(s,a.getReadout());a.dispose();a.dispose();assert.deepEqual(body.children.map(b=>b.visible),[true,false,true,true]);});
test('moving physical camera and craft, continuous finite trail at all sampled points; not registered off-target',()=>{const spec={id:'bet-comet',pos:[-1860,240,1180],radius:5.8},ctx={systemId:opts.systemId,THREE:T,starPos:[0,20,-320]};assert.equal(cometFlight(spec,0,{...ctx,systemId:'wrong'}),null);let prev,d=0;for(let i=0;i<=100;i++){let p=cometFlight(spec,i/100,ctx);if(prev){const step=p.shipWorld.distanceTo(prev.shipWorld);assert(step>0&&step<20);d+=step;}prev=p;}assert(d>100);});

import {surfaceVents,dustSeed,dustPosition,ionSeed,ionPosition} from '../../../src/celestial-observers/bet-comet/plumes.mjs';
import {rng} from '../../../src/celestial-observers/bet-comet/model.mjs';
test('actual mesh anchors at zero age; no detector-template gaps before first lanes',()=>{
 const p=new T.Float32BufferAttribute([.8,.4,-.5,.4,.8,.3,.72,-.11,-.66],3),roots=surfaceVents(p),r=rng(3275);
 assert.equal(new Set(roots.map(a=>a.join())).size,3);
 const bins=roots.map(()=>Array(40).fill(0));
 for(let i=0;i<14000;i++){const s=dustSeed(r),a=roots[s.v];bins[s.v][Math.min(39,Math.floor(s.t*40))]++;
  if(i<320){const start=dustPosition({...s,t:0},a,1);start.forEach((n,j)=>assert(Math.abs(n-a[j])<1e-12));
   assert.deepEqual(ionPosition({...ionSeed(r),t:0},a),a);
   const x=dustPosition(s,a,1),y=dustPosition(s,a,.32);assert(x[0]>=y[0]);assert.deepEqual(x.slice(1),y.slice(1));}}
 assert(bins.flat().every(n=>n>35));
});
test('ion axis stays nearly anti-stellar, yet width increases and the outer filaments fade',()=>{
 const r=rng(931),a=[.9,.4,-.3],near=[],far=[],head=[],tail=[];
 for(let i=0;i<10000;i++){const s=ionSeed(r),q=ionPosition(s,a);if(s.t>.08){assert(Math.hypot(q[1]-a[1],q[2]-a[2])/(q[0]-a[0])<.18);}
 if(s.t>.08&&s.t<.14){near.push(q[2]);head.push(s.alpha);}if(s.t>.89){far.push(q[2]);tail.push(s.alpha);}}
 const width=a=>Math.max(...a)-Math.min(...a),mean=a=>a.reduce((b,c)=>b+c,0)/a.length;
 assert(width(far)>width(near)*4);assert(mean(tail)<.2*mean(head));
});
