import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createNativeEffect,grainBuffers,jetOutlet,jetCenterline} from '../../../src/celestial-observers/bin-comet/native.mjs';
import {cometPass} from '../../../src/celestial-observers/bin-comet/camera.mjs';
const vec=()=>new T.Vector3(), digest=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
function fixture(){
 const b=new T.Group(); b.add(new T.Mesh(new T.IcosahedronGeometry(1,0)));
 const e=createNativeEffect({body:b,id:'bin-comet',systemId:'cygnus-binary',route:'deep-approach:bin-comet',radius:1/.9});
 b.updateMatrixWorld(true);return {b,e,core:b.children.at(-1).children[0]};
}
test('21 separate sub-outlets fall on the actual three indexed pit surfaces and leave outward',()=>{
 const {e,core}=fixture(),g=core.geometry,p=g.attributes.position,faceSet=new Set();
 for(let i=0;i<g.index.count;i+=3) faceSet.add([g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)].join(','));
 const ray=new T.Raycaster();core.material.side=T.DoubleSide;
 for(let vi=0;vi<3;vi++){
  let z=[];
  for(let f=0;f<7;f++){
   const o=jetOutlet(vi,f),c=t=>jetCenterline(vi,f,t),tri=new T.Triangle(...o.face.map(i=>vec().fromBufferAttribute(p,i)));
   assert(faceSet.has(o.face.join(',')));assert(tri.closestPointToPoint(o.at,vec()).distanceTo(o.at)<1e-8);
   assert(tri.getNormal(vec()).distanceTo(o.normal)<1e-7);assert(o.at.distanceTo(c(0))<1e-10);
   for(let j=0;j<f;j++)assert(o.at.distanceTo(jetOutlet(vi,j).at)>.025);
   const d=c(1e-6).sub(c(0)).divideScalar(1e-6);assert(d.distanceTo(o.tangent)<.00001);assert(d.dot(o.normal)>.1);
   const angle=c(.05).sub(c(0)).angleTo(c(.20).sub(c(.10)))*180/Math.PI;assert(angle>3&&angle<45);
   z.push(c(.15).z);
   // Check actual outermost intersection on fixed 13 ages, not just the nominal relief.
   for(const t of [.005,.01,.02,.04,.06,.08,.12,.16,.20,.24,.30,.36,.42]){
    const p=c(t),dir=p.clone().normalize();ray.set(dir.clone().multiplyScalar(4),dir.clone().negate());
    const hit=ray.intersectObject(core,false)[0];assert(hit);assert(p.length()-(4-hit.distance)>.001);
   }
   for(const t of [.03,.13,.31,.47999,.48,.48001]){
    const h=.00001,left=c(t).sub(c(t-h)).divideScalar(h),right=c(t+h).sub(c(t)).divideScalar(h);
    assert(left.distanceTo(right)<.003);
   }
  }
  assert(Math.max(...z)-Math.min(...z)>.14);
 }
 e.dispose();
});
test('R2 solid nucleus and point properties are bit-exact; broad fog, halo and distal samples are not changed',()=>{
 const {core,e}=fixture(),g=core.geometry;
 assert.equal(digest(g.attributes.position.array),'3af414aa2a19bbd312effdba3aeca84ce7e669297ba3f9f790e82530e1924dfb');
 assert.equal(digest(g.attributes.normal.array),'2724b99b77fada4b20dc7fd15ba77f2b00c0dabeec481c5bc045c10ae964d080');
 assert.equal(digest(g.attributes.color.array),'26645e6aff47d967e79cd226bdb3f353e42a1493a7c8f35629ff189023fc1631');
 assert.equal(digest(g.index.array),'124eaae2f58025a224322e9fbb2ce264aa140abd7be0c270b591ed2fba1cb684');
 const {pos,props}=grainBuffers();assert.equal(digest(props),'b6ebb2f1cd9ea94b6c92dac39a5f6c16d831f7edc00021ad78e87c496778d408');
 const far=[];for(let i=0;i<props.length;i+=3)if(props[i]>.48||props[i+2]!==0)far.push(pos[i],pos[i+1],pos[i+2]);
 assert.equal(far.length/3,14323);assert.equal(digest(Float32Array.from(far)),'0507061111559efdd74d9b0eae5e4691876d422055c4908aaf1f5622b48b5c7f');e.dispose();
});
test('only official Cygnus/bin-comet approach uses the authored camera and default-on host row',()=>{
 const spec={id:'bin-comet',radius:5.5,pos:[1120,280,-1980]},ctx={systemId:'cygnus-binary',THREE:T};
 assert.equal(cometPass({...spec,id:'bin-station'},.31,ctx),null);assert.equal(cometPass(spec,.31,{...ctx,systemId:'vela-pulsar'}),null);
 assert.equal(cometPass(spec,.31,ctx).mode,'body:bin-comet');
 const src=f=>readFileSync(new URL('../../../src/explore/'+f,import.meta.url),'utf8');
 assert.match(src('cinematic-dives.js'),/ctx\.systemId === 'cygnus-binary' && spec\?\.id === 'bin-comet'\) \{\s*const pass = binaryCometPass\(spec, uRaw, ctx\); if \(pass\) return pass;/);
 assert.match(src('native-six-flight.js'),/\['bin-comet',\['cygnus-binary',binaryComet,'活动核颈 · 双星尘丝',null,\{defaultOnEntry:true\}\]\]/);
});
