import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {at,pits,spine,stratigraphy} from '../../../src/celestial-observers/kep-lava/terrain.mjs';
import {createNativeEffect,levels} from '../../../src/celestial-observers/kep-lava/native.mjs';
import {skylightTrack} from '../../../src/celestial-observers/kep-lava/trajectory.mjs';
import {drawHeldLavaFrame} from '../../../src/celestial-observers/kep-lava/hold.mjs';
function body(){const b=new T.Group(),m=new T.Mesh();b.add(m);b.userData.planetBody=m;b.userData.sunDir=new T.Vector3(1,0,0);return b;}
const args=b=>({id:'kep-lava',systemId:'kepler-oceanica',route:'deep-approach:kep-lava',radius:11.4,body:b});
test('shoreline retreats on a fixed surveyed crust; both permanent roofs and persistent liquid exist',()=>{let wet=0,dry=0,wall=0;for(let i=0;i<400;i++){let a=-1+i*.008;for(let j=0;j<45;j++){let h=1+stratigraphy(a,spine(a)-.2+.009*j);if(h<levels[1])wet++;else if(h<levels[0])wall++;else dry++;}}assert(wet>400&&dry>3000&&wall>750);assert(pits.length>=5);});
test('one scoped owner, real liquid mesh radius, default reset & idempotent restoration',()=>{const b=body();assert.equal(createNativeEffect({...args(b),id:'kep-desert'}),null);const api=createNativeEffect(args(b));assert.equal(createNativeEffect(args(b)),null);assert.equal(b.userData.planetBody.visible,false);const pool=b.children[1].children[1];assert.equal(pool.scale.x,levels[0]);api.toggle();assert.equal(pool.scale.x,levels[1]);assert.equal(api.resetDefault().mode,0);api.dispose();api.dispose();assert.equal(b.children.length,1);assert.equal(b.userData.planetBody.visible,true);assert.equal(api.getReadout(),null)});
test('near/limb passes have real motion at constant safe radius',()=>{const b=body();b.position.set(-680,-8,-420);let last,s=0;for(let i=0;i<=100;i++){let v=skylightTrack(T,b,11.4,i/100);assert(v.camWorld.distanceTo(b.position)>11.4*1.45);assert(v.shipWorld.distanceTo(b.position)>11.4*1.07);if(last)s+=v.camWorld.distanceTo(last);last=v.camWorld;}assert(s>44);assert(Math.abs(at(.5,-.3).length()-1)<1e-12)});
test('neighbor never enters held rendering path',()=>{assert.equal(drawHeldLavaFrame({wonderDive:{active:true,bodyId:'kep-desert'}}),false)});
test('draining divides lateral choke pits from the surviving master lake and leaves continuous stone bridges',()=>{
 const radius=(x,y)=>1+stratigraphy(x,y),floor=pits.map(([x,,,d,off])=>radius(x,spine(x)+off));
 assert(Math.max(...floor)-Math.min(...floor)>.11);
 assert(floor.filter(v=>v>levels[1]&&v<levels[0]).length>=3);
 assert(floor[5]<levels[1]-.08);
 for(let x=.22;x<=.29;x+=.002)for(let off=-.048;off<=.048;off+=.003) assert(radius(x,spine(x)+off)>levels[0]+.006);
});
test('cooling rafts are relief geometry carried by the pool while the scree stays on fixed banks',()=>{
 const b=body(),f=createNativeEffect(args(b)),[shell,pool,scree]=b.children.at(-1).children, raft=pool.children[0],v=new T.Vector3().fromBufferAttribute(raft.geometry.getAttribute('position'),0);assert(raft.geometry.index.count>500);
 b.updateMatrixWorld(true);const p0=raft.localToWorld(v.clone()),oldBank=scree.matrixWorld.clone(),oldShell=shell.matrixWorld.clone();
 f.setMode(1);b.updateMatrixWorld(true);const p1=raft.localToWorld(v.clone());assert(p1.distanceTo(p0)>.08*11.4);
 assert(scree.matrixWorld.equals(oldBank)&&shell.matrixWorld.equals(oldShell));f.dispose();
});
test('fine grid is regional; fractured plate crowns have relief and clipped broken margins',()=>{
 const b=body(),api=createNativeEffect(args(b)),[crust,pool]=b.children.at(-1).children;
 const coarse=380*192,cells=crust.geometry.userData.refinedCells;assert(cells>1000 && cells<.09*coarse);
 const rp=pool.children[0].geometry.getAttribute('position'),q=new T.Vector3();let crown=0,contact=0;
 for(let i=0;i<rp.count;i++){let r=q.fromBufferAttribute(rp,i).length()/11.4;if(r>1.007)crown++;if(r<1.0004)contact++;}
 assert(crown>10&&contact>500);api.dispose();
});
test('offline radial field tracks the analytic map within one quantization step at every vertex',async()=>{
 const {buildCrust,crust}=await import('../../../src/celestial-observers/kep-lava/terrain.mjs'),ref=buildCrust(1,380,192,null),g=crust(1);
 assert.deepEqual(ref.index.array,g.index.array);assert(g.index.count/3<225000);
 const a=g.attributes.altitude,b=ref.attributes.altitude;for(let i=0;i<a.count;i++)assert(Math.abs(a.getX(i)-b.getX(i))<1/131072);
 assert(g.attributes.normal.normalized);assert(g.userData.medium>1200);ref.dispose();g.dispose();
});
