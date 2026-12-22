import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {field} from '../../../src/celestial-observers/vela-toxic/front.mjs';
import {createNativeEffect,id,route,systemId} from '../../../src/celestial-observers/vela-toxic/native.mjs';
test('periodic seam, bounded stratified field and distinct epochs',()=>{let delta=0;for(let x=0;x<6.3;x+=.16)for(let y=-1.56;y<1.56;y+=.07){
 const f=field(x,y),wrap=field(x+2*Math.PI,y); assert(f.rgb.every(v=>v>=0&&v<=1));assert(f.height>=0&&f.height<.059);
 assert(Math.abs(f.height-wrap.height)<1e-10);delta+=Math.abs(f.height-field(x,y,1).height);}assert(delta>1.5)});
test('only claimed target in correct native system',()=>{assert.equal(createNativeEffect({id:'vela-moon',systemId,route,body:new T.Group()}),null)});
test('real vertex probe, reversible field, one owner, exact stock restoration',()=>{const body=new T.Group(),g=new T.SphereGeometry(3),m=new T.MeshBasicMaterial(),planet=new T.Mesh(g,m);body.add(planet);body.userData={planetBody:planet,sunDir:new T.Vector3(1,.3,.2)};
 const ctx={id,systemId,route,body,radius:3},eff=createNativeEffect(ctx),a=eff.getReadout();assert.equal(createNativeEffect(ctx),null);assert(a.deck&&a.vertices>27000);const b=eff.toggle();assert.notEqual(a.actualProbeR,b.actualProbeR);assert.equal(b.crestVertex,a.crestVertex);assert.deepEqual(a,eff.resetDefault());eff.dispose();eff.dispose();assert.equal(g,planet.geometry);assert.equal(m,planet.material);assert.equal(eff.getReadout(),null);});
test('each vortex packet has continuous colour and relief at its neighbour boundary',()=>{
 const phase=x=>11*x+.74*Math.sin(2*x+.5)+.53*Math.sin(3*x-1.9);
 for(let k=0;k<11;k++){let l=0,h=2*Math.PI;for(let i=0;i<50;i++){const x=(l+h)/2;if(phase(x)<(2*k+1)*Math.PI)l=x;else h=x;}
 for(let y=-.7;y<.7;y+=.025){const a=field(l-1e-7,y),b=field(h+1e-7,y);assert.ok(a.rgb.every((v,i)=>Math.abs(v-b.rgb[i])<1e-4));assert.ok(Math.abs(a.height-b.height)<1e-5);}}});
