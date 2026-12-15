import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from "node:url";
const THREE = await import(process.env.ATLAS_THREE_MODULE ? pathToFileURL(process.env.ATLAS_THREE_MODULE).href : "three");
const require=createRequire(import.meta.url);
const {wrapPort,createTransfer}=require('./b07-runtime.js');

const paths=process.argv.slice(2);
assert.equal(paths.length,2);
const dig = val=>createHash('sha256').update(val).digest('hex');
const unpack=(zip)=>execFileSync('python3',['-c',"import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read('explore/atlas-explore.html'))",zip],{maxBuffer:20*1024*1024}).toString();
const [baseline,candidate]=paths.map(unpack);
assert.equal(dig(baseline),'a902c42cecb7a9f6ba49499893994fab05d53bf0af6ef0af3b5a250fa9b0e223');
assert.equal(dig(candidate),'a4b2954e17f45a92edcac712d6860d06e0260485f33c35e8d45e3d905788c38d');
assert(candidate.includes('B07_LakesideTransfer'));
const js=/<script defer>([\s\S]*)<\/script>/.exec(candidate)?.[1];
assert(js?.includes('T_=recovered.makePort;l8=recovered.bind'));
execFileSync(process.execPath,['--check'],{input:js,maxBuffer:1e6});
const piece=(a,b)=>{
 const i=candidate.indexOf(a),j=candidate.indexOf(b,i+a.length);
 assert(i>=0&&j>i);
 return candidate.slice(i,j);
};
// Exercise the archived A03 walker, arrival/rail state and camera functions.
// Only A03 art mesh constructors and pixel submission are replaced, not their
// game state. B07 scenery, materials and camera are the actual new code.
const old=new Function('T', `
const {Vector3:R,Matrix4:at,Group:le,Scene:Ii,PerspectiveCamera:ri,MathUtils:ie}=T;
const Wu=[1383.5,-21.05,0], b9=()=>({train:new le,panels:[new le,new le]}), x_=()=>new le;
`+piece('var Uh=24,Gh=','function x_()')+
   piece('var S_=1/1e4,','function b9(')+
   piece('function T_(i=!1){','var __=(i,e=0,t=1)')+
   ';return {make:T_,anchor:E_,orient:mg,scale:S_}')(THREE);
const THREEAPI={Scene:THREE.Scene,Camera:THREE.PerspectiveCamera,Group:THREE.Group,
  Vector:THREE.Vector3,Mesh:THREE.Mesh,Box:THREE.BoxGeometry,Torus:THREE.TorusGeometry,
  Standard:THREE.MeshStandardMaterial,Basic:THREE.MeshBasicMaterial,Point:THREE.PointLight,
  Hemi:THREE.HemisphereLight,anchor:old.anchor,orient:old.orient,scale:old.scale};
const world=new THREE.Matrix4().makeRotationY(.5).setPosition(19,41,-80);
const frame=()=>({worldEye:new THREE.Vector3(),worldAim:new THREE.Vector3(),worldUp:new THREE.Vector3(),fov:0});
for(const aspect of [1280/800,390/844,844/390]){
 const baseline=old.make(false),p=wrapPort(old.make(false),THREEAPI);
 const f=frame(),control=frame();
 assert.equal(p.recoveredCommand('select'),false,'no bypass from the ship door');
 baseline.pose(1/60,aspect,world,control);
 p.pose(1/60,aspect,world,f);
 assert.deepEqual(f,control,'original A03 view untouched before new service');
 function step(){p.pose(1/60,aspect,world,f);
   for(const v of [f.worldEye,f.worldAim,f.worldUp])assert(v.toArray().every(Number.isFinite));
   return p.read();}
 function until(test,n=2200){for(let i=0;i<n;i++){const w=step();if(test(w))return w;}assert.fail('route timed out');}
 p.walker.guide(1);
 until(w=>w.atLookout&&!w.guide);
 assert(p.recoveredCommand('select'));
 assert.equal(p.read().rail.phase,'arriving');
 until(w=>w.rail.phase==='ready');
 assert(p.recoveredCommand('board'));
 assert.equal(p.recoveredCommand('off'),false,'cannot leave moving train');
 assert.equal(p.recoveredCommand('return'),false);
 const trainStart=f.worldEye.clone();
 until(w=>w.rail.phase==='returned');
 assert(f.worldEye.distanceTo(trainStart)>25,'B07 is offset along the ring, not relabeled A03');
 assert(p.recoveredCommand('off'));
 assert.equal(p.read().recovered.station,'b07');
 assert.equal(p.recoveredCommand('inspect'),false,'terminal requires being near');
 assert.equal(p.recoveredCommand('return'),false,'requires reservation and station door');
 assert(p.recoveredCommand('lookout'));
 until(w=>w.recovered.atDesk&&!w.recovered.guide);
 assert(p.recoveredCommand('inspect'));
 assert.equal(p.recoveredCommand('inspect'),false,'once per visit');
 assert(p.recoveredCommand('reserve'));
 assert.equal(p.recoveredCommand('return'),false,'requires physical return to station entrance');
 const fakeRenderer={autoClear:true,clearDepth(){this.d=1;},render(scene,camera){
   assert.equal(scene.name,'B07_LakesideTransfer');
   for(const name of ['Hatch_Jamb','Elliptic_Bents','Lake_Window','Quiet_Seat','Cryo_Board_Ink',
     'Ice_Dispatch_Map','Ice_Observed_Trace','A03_Reservation_Trace']){
       assert(scene.getObjectByName(name)?.isMesh,name);
   }
   assert(scene.children.length<=90,'material batches avoid loose per-piece geometries');
   assert.equal(scene.children.filter(child=>child.isLight).length,3);
   const geometry=scene.getObjectByName('Quiet_Seat').geometry;
   geometry.computeBoundingBox();
   assert(geometry.boundingBox.max.x < -2.28,'seats leave the corridor collision envelope clear');
   const boardBounds=scene.getObjectByName('Cryo_Desk_Walnut').geometry;
   boardBounds.computeBoundingBox();
   assert(boardBounds.boundingBox.min.x>2.28,'board leaves the route clear');
   assert.equal(scene.getObjectByName('Ice_Observed_Trace').material.color.getHex(),0xa1d0ce);
   assert.equal(scene.getObjectByName('A03_Reservation_Trace').material.color.getHex(),0xeecd99);
   assert.equal(camera.aspect,aspect);assert(this.d);this.calls=(this.calls??0)+1;
 }};
 step(); p.draw(fakeRenderer);assert.equal(fakeRenderer.calls,1);assert(fakeRenderer.autoClear);
 assert(p.recoveredCommand('door'));
 until(w=>w.recovered.atDoor&&!w.recovered.guide);
 assert(p.recoveredCommand('return'));
 until(w=>w.rail.phase==='returned');
 assert(p.recoveredCommand('off'));
 assert.equal(p.read().recovered.station,'a03');
 assert(p.read().atLookout);
 p.walker.guide(-1);
 until(w=>w.atGate&&!w.guide);
 assert.equal(p.read().rail.aboard,false,'old reboarding eligibility remains');
 assert(p.read().visited);
 p.dispose();p.dispose();baseline.dispose();
}
const candidateCode=readFileSync(new URL('./b07-runtime.js',import.meta.url),'utf8');
assert(!/\b(?:localStorage|sessionStorage|fetch|XMLHttpRequest)\s*[.(]/.test(candidateCode),'new module does not write old journals or use network');
const tr=createTransfer();assert.equal(tr.beginBack(),false);assert.equal(tr.alight('riding'),false);
console.log(JSON.stringify({status:'PASS',savedA03ActualTrainAndCamera:true, B07Geometry:true,
  aspectCases:[1280/800,390/844,844/390],actionGuards:true, noNewStorageOrNetwork:true,
  originalA03CameraEqual:true, visualPixels:false,browserPerformance:false},null,2));
