import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ID,SYSTEM,ROUTE,ANCHOR,YAW,makeFamily,sampleTrack} from '../../../src/celestial-observers/kep-belt/model.mjs';
import {createNativeEffect,attachFamily,flightPose} from '../../../src/celestial-observers/kep-belt/native.mjs';

function belt() {
  const group=new T.Group(), inst=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial(),420);
  const d=new T.Object3D();
  for(let i=0;i<420;i++){
    const frac=(v)=>Math.abs(v)%1;
    const a=frac(Math.sin(i*12.9898+4.1414)*43758.5453);
    const b=frac(Math.sin(i*78.233+1.7182)*24634.6345);
    const c=frac(Math.sin(i*39.425+9.2131)*19532.3123);
    const ang=i/420*2*Math.PI+(a-.5)*.25,r=1560+b*300,k=2.1+a**2.2*8.2;
    d.position.set(Math.cos(ang)*r,(c-.5)*48,Math.sin(ang)*r);
    d.rotation.set(a*6.28,b*6.28,c*6.28);d.scale.set(k*(.8+b*.5),k*(.7+c*.4),k);d.updateMatrix();inst.setMatrixAt(i,d.matrix);
  }
  group.position.set(0,12,-280);group.rotation.set(.05,.03,-.04);group.add(inst);group.userData.rockInst=inst;return group;
}
const args=body=>({id:ID,systemId:SYSTEM,route:ROUTE,body});
const ctx=(body,aspect)=>({THREE:T,systemId:SYSTEM,wonders:[{id:ID,mesh:body}],aspect});
const spec={id:ID,isAsteroidBelt:true};
function wrap(body,a){return body.localToWorld(new T.Vector3(...a).applyAxisAngle(new T.Vector3(0,1,0),YAW).add(new T.Vector3(...ANCHOR)));}
function camAt(body,t,aspect){
 const pose=flightPose(spec,t,ctx(body,aspect)),cam=new T.PerspectiveCamera(pose.fov,aspect,.1,5000);
 cam.position.copy(pose.camWorld);cam.up.copy(pose.camUpWorld);cam.lookAt(pose.lookWorld);cam.updateMatrixWorld(true);
 return cam;
}
test('selects only the claimed native game route; neighbor geometry stays intact',()=>{
 const a=belt();assert.equal(attachFamily(SYSTEM,{id:"kep-gas",isAsteroidBelt:true},a),null);assert.equal(createNativeEffect(args(a)),null);for(const change of [{systemId:'ancient-gate'},{id:'kep-icegiant'},{route:'deep-approach:ori-belt'},{route:undefined}]){
 assert.equal(createNativeEffect({...args(a),...change}),null);}
 assert.equal(flightPose({id:ID,isAsteroidBelt:false},.5,ctx(a,1)),null);
 assert.equal(flightPose(spec,.5,{...ctx(a,1),systemId:'ancient-gate'}),null);assert.equal(a.children.length,1);
});
test('two spatially separated fan lobes persist at every grain scale',()=>{
 const m=makeFamily();assert.deepEqual(m,makeFamily());
 for(const arr of Object.values(m)){
   const envelope=arr.map(o=>Math.abs(o.p[1]-1.9)-Math.max(o.s[1],o.s[2])-.45*o.s[0]);
   assert.ok(Math.min(...envelope)>.6,'empty wedge is wider than the oriented fragments');
   assert.ok(Math.max(...arr.map(o=>o.p[2]))-Math.min(...arr.map(o=>o.p[2]))>22);
   assert.ok(arr.some(o=>o.lobe===1)&&arr.some(o=>o.lobe===-1));
 }
});
test('mode A→B→A changes actual scene drawables; telemetry counts actual matrices',()=>{
 const g=belt(), original = g.userData.rockInst, base=Array.from(original.instanceMatrix.array);
 const owner=attachFamily(SYSTEM,spec,g),e=createNativeEffect(args(g)),r=g.getObjectByName('kep-belt:collision-family');
 const near=r.getObjectByName('kep:resolved-blocks'),fines=r.getObjectByName('kep:resolved-fines');
 const visible=()=>{const a=[];r.traverseVisible(n=>{if(n.isMesh)a.push(n.uuid);});return a;}, a=visible();
 assert.equal(e.getReadout().canonicalRocks,420);assert.equal(near.count,30);assert.equal(fines.count,190);
 assert.ok(a.includes(near.uuid)&&!a.includes(fines.uuid));
 e.toggle();assert.equal(e.getReadout().selectedFragments,fines.count);assert.ok(!visible().includes(near.uuid)&&visible().includes(fines.uuid));
 e.update(.4);e.resetDefault();assert.deepEqual(visible(),a);assert.equal(e.getReadout().selectedFragments,near.count);
 assert.deepEqual(Array.from(original.instanceMatrix.array),base);assert.equal(original.visible,true);
 let nd=0,md=0,id=0;const counted=new Set();
 r.traverse(o=>{if(!o.isMesh)return;
 if(o.isInstancedMesh)o.addEventListener('dispose',()=>id++);
 for(const [part,fn] of [[o.geometry,()=>nd++],[o.material,()=>md++]])if(!counted.has(part)){counted.add(part);part.addEventListener('dispose',fn);}
 });
 e.toggle();e.dispose();assert.deepEqual(visible(),a);assert.ok(g.children.includes(r),'takeover keeps default family');
 const reopened=createNativeEffect(args(g));assert.equal(reopened.getReadout().mode,0);reopened.dispose();
 owner.dispose();owner.dispose();assert.deepEqual([nd,md,id],[3,1,3]);assert.deepEqual(g.children,[original]);
 assert.equal(createNativeEffect(args(g)),null);
});
test('every fractured surface is closed, consistently outward wound, and lit by the scene',()=>{
 const body=belt(), effect=attachFamily(SYSTEM,spec,body);
 for(const name of ['kep:parent-keel','kep:spalled-cap','kep:permanent-wake']){
   const mesh=body.getObjectByName(name);assert.ok(mesh.material.isMeshStandardMaterial);
   assert.equal(mesh.material.emissive.getHex(),0);assert.equal(mesh.material.transparent,false);
   const p=mesh.geometry.attributes.position,edges=new Map();
   const key=pt=>pt.toArray().map(v=>v.toFixed(5)).join(',');let volume=0;
   for(let i=0;i<p.count;i+=3){
     const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j));
     assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()>1e-13,'nondegenerate face');
     volume+=a.dot(b.clone().cross(c))/6;
     for(const [u,v] of [[a,b],[b,c],[c,a]]){
       const k=key(u),l=key(v),e=k<l?k+'/'+l:l+'/'+k,entry=edges.get(e)??[0,0];
       entry[k<l?0:1]++;edges.set(e,entry);
     }
   }
   // A concave ledge need not point away from the origin; the winding of both
   // incident faces around every edge, plus signed volume, tests outwardness.
   assert.ok([...edges.values()].every(([a,b])=>a===1&&b===1));
   assert.ok(volume>1,'positive oriented volume '+volume);
 } effect.dispose();
});
test('rail follows its rotating local frame; fixed ROI sees depth-dependent parallax',tc=>{
 const g=belt(),aspect=16/9,near=[10,12,11],far=[10,12,-11];
 const project=(a,t)=>wrap(g,a).project(camAt(g,t,aspect));
 const sep=t=>project(near,t).x-project(far,t).x;
 const parallaxDelta=Math.abs(sep(.26)-sep(.74));tc.diagnostic('CPU pair disparity Δ: '+parallaxDelta.toFixed(6)+' normalized X; 26%→74%');
 assert.ok(parallaxDelta>.055,'not a screen-space billboard');
 for(const a of [16/9,1,390/844]){
   for(const t of [0,.25,.5,.75,1]){
     const cam=camAt(g,t,a), p=wrap(g,[-26,4,0]).project(cam), mid=wrap(g,[18,5,0]).project(cam);
     assert.ok(Math.abs(p.x)<.98&&Math.abs(p.y)<.9&&Math.abs(mid.x)<.98&&Math.abs(mid.y)<.9,'main fragment and middle fan stay on-screen '+JSON.stringify({a,t,p,mid}));
   }
 }
 const first=flightPose(spec,.47,ctx(g,aspect));g.rotation.y+=1.34;
 const second=flightPose(spec,.47,ctx(g,aspect));assert.ok(first.camWorld.distanceTo(second.camWorld)>500);
 assert.ok(Math.abs(first.camWorld.distanceTo(first.lookWorld)-second.camWorld.distanceTo(second.lookWorld))<1e-8);
});
test('camera and ship clear canonical rocks and the added fragments across the full route',tc=>{
 const g=belt(), e=attachFamily(SYSTEM,spec,g);g.updateWorldMatrix(true,true);
 const solids=[];
 function capture(obj){const geo=obj.geometry;geo.computeBoundingSphere();const m=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion();
 for(let i=0;i<(obj.isInstancedMesh?obj.count:1);i++){
 if(obj.isInstancedMesh){obj.getMatrixAt(i,m);m.premultiply(obj.matrixWorld);}else m.copy(obj.matrixWorld);
 m.decompose(p,q,s);const ctr=geo.boundingSphere.center.clone().applyMatrix4(m);
 solids.push([ctr,geo.boundingSphere.radius*Math.max(s.x,s.y,s.z)*(obj===g.userData.rockInst?1.14:1)]);
 }}
 g.traverse(o=>{if(o.isMesh)capture(o);});
 let gap=Infinity,hullGap=Infinity;for(const a of [21/9,16/9,4/3,1,390/844])for(let i=0;i<=400;i++){
 const p=flightPose(spec,i/400,ctx(g,a));
 for(const [c,r] of solids){gap=Math.min(gap,c.distanceTo(p.camWorld)-r,c.distanceTo(p.shipWorld)-r);
   hullGap=Math.min(hullGap,c.distanceTo(p.shipWorld)-r-8); // extra conservative 8-unit ship envelope
 }
 }
 tc.diagnostic('CPU minimum conservative clearance: '+gap.toFixed(3)+' units, ship clearance incl. 8-unit envelope: '+hullGap.toFixed(3)+'; 2005 poses, '+solids.length+' solids');
 assert.ok(gap>10&&hullGap>9,'minimum signed clearance '+gap+'/'+hullGap);e.dispose();
});
