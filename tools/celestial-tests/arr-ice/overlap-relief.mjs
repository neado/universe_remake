// Native mesh depth verification; not a renderer for producing evidence images.
import {readFileSync} from 'node:fs';import * as T from 'three';import assert from 'node:assert/strict';
import {createNativeEffect,route,system} from '../../../src/celestial-observers/arr-ice/native.mjs';
import {rafts,trace} from '../../../src/celestial-observers/arr-ice/terrain.mjs';
import {survey} from '../../../src/celestial-observers/arr-ice/survey.mjs';
const R=14,w=1280,h=800,body=new T.Group(),orb=new T.Mesh(new T.SphereGeometry(R),new T.MeshBasicMaterial());body.add(orb);
body.userData.planetBody=orb;body.userData.sunDir=new T.Vector3(-1,.1,.3).normalize();
const fx=createNativeEffect({body,id:'arr-ice',radius:R,systemId:system,route}),mesh=body.children.at(-1),geom=mesh.geometry,attr=geom.attributes.position;
const ref=Math.atan2(-2860,1120);
function feature(p){const a=Math.atan2(p.z,p.x)-ref,u=Math.atan2(Math.sin(a),Math.cos(a)),v=Math.asin(p.y/p.length());let top=0,id=-1;
 for(let i=0;i<rafts.length;i++){const r=rafts[i];if(u<r[0]||u>r[1])continue;const q=trace(r,u),d=(v-q.zc)*q.turn/q.w,
 rise=q.h*(d<0?Math.exp(-((d/.29)**2)):Math.exp(-1.45*d**1.5));if(rise>top){top=rise;id=i;}}
 return {raft:top>.009?id:null,lon:u,lat:v,relief:p.length()/R-1};}
// Explore may override the cinematic script's requested FOV; use the
// actual drawn camera metadata from this frozen build's native HUD.
const input=JSON.parse(readFileSync(process.argv[2],'utf8')),trial=input.trial??input;
const poses=new Map(trial.frames.map(f=>[f.phase,f.before.camera]));
const fov=poses.get(86)[7];assert([...poses.values()].every(v=>v[7]===fov));
const stats=[];
for(const phase of [.32,.59,.70,.78,.86]){
 const s=survey(T,body,R,phase),cam=new T.PerspectiveCamera(fov,w/h,.10,1e5);cam.position.copy(s.camWorld);cam.up.copy(s.camUpWorld);cam.lookAt(s.lookWorld);cam.updateMatrixWorld();
 const actual=poses.get(Math.round(100*phase));if(actual){
  const q=new T.Quaternion(...actual.slice(3,7)).normalize();
  assert(cam.quaternion.angleTo(q)<.00002,'prescribed orientation differs from actual HUD camera');
 }
 const m=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse),xs=new Float32Array(attr.count),ys=xs.slice(),zs=xs.slice(),ws=xs.slice(),P=new T.Vector4();
 for(let i=0;i<attr.count;i++){P.set(attr.getX(i),attr.getY(i),attr.getZ(i),1).applyMatrix4(m);xs[i]=(P.x/P.w+1)*w/2;ys[i]=(1-P.y/P.w)*h/2;zs[i]=P.z/P.w;ws[i]=P.w;}
 const depth=new Float32Array(w*h).fill(2),ind=geom.index.array;
 for(let j=0;j<ind.length;j+=3){const a=ind[j],b=ind[j+1],c=ind[j+2];if(ws[a]<=0||ws[b]<=0||ws[c]<=0)continue;
  const ax=xs[a],ay=ys[a],bx=xs[b],by=ys[b],cx=xs[c],cy=ys[c],lx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),hx=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),
   ly=Math.max(0,Math.floor(Math.min(ay,by,cy))),hy=Math.min(h-1,Math.ceil(Math.max(ay,by,cy))),den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
  if(lx>hx||ly>hy||Math.abs(den)<1e-6)continue;
  for(let y=ly;y<=hy;y++)for(let x=lx;x<=hx;x++){const a1=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,b1=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,c1=1-a1-b1;
   if(Math.min(a1,b1,c1)<0)continue;const z=a1*zs[a]+b1*zs[b]+c1*zs[c],idx=w*y+x;if(z<depth[idx])depth[idx]=z;}}
 const examples={};const attrs=geom.attributes;
 for(let i=0;i<attr.count;i++){const x=Math.floor(xs[i]),y=Math.floor(ys[i]);if(x<360||x>935||y<190||y>615)continue;
  const front=new T.Vector3((x+.5)*2/w-1,1-(y+.5)*2/h,depth[y*w+x]).unproject(cam),point=new T.Vector3().fromBufferAttribute(attr,i);
  if(point.distanceTo(front)>.045)continue;
  const values={olderGroove:attrs.deposits.getY(i),frostFan:attrs.deposits.getX(i),youngRidge:attrs.geology.getX(i)};
  for(const [label,value] of Object.entries(values)){
   if(value<.48)continue;const score=value-.16*Math.hypot((x-640)/420,(y-405)/370);if(!examples[label]||score>examples[label].score)examples[label]={score,weight:value,pixel:[x,y],meshVertex:i};
  }
 }
 const candidates=[];
 for(let i=0;i<attr.count;i++){const point=new T.Vector3().fromBufferAttribute(attr,i),f=feature(point);
  if(f.lon<.2||f.lon>1.65||Math.abs(f.lat)>.55)continue;const x=Math.floor(xs[i]),y=Math.floor(ys[i]);if(x<140||x>=1100||y<20||y>=705||(x>920&&y<240))continue;
  const z=depth[y*w+x];if(z>=1)continue;const front=new T.Vector3((x+.5)*2/w-1,1-(y+.5)*2/h,z).unproject(cam),gap=front.distanceTo(point);
  if(gap<.17||point.distanceTo(cam.position)<front.distanceTo(cam.position))continue;// Reject samples hidden already by the reference sphere; measure high
  // relief rather than the planet blocking its far hemisphere.
  const vec=point.clone().sub(cam.position),k=Math.max(0,Math.min(1,-cam.position.dot(vec)/vec.lengthSq()));
  const refClearance=cam.position.clone().addScaledVector(vec,k).length()-R;
  if(refClearance<R*.021)continue;
  const hit=feature(front);if(hit.raft===null||hit.raft===f.raft)continue;
  candidates.push({meshVertex:i,referenceSphereClearance:refClearance,target:f,occluder:hit,gap:Number(gap.toFixed(5)),pixel:[x,y]});}
 candidates.sort((a,b)=>b.gap-a.gap);const pair=candidates.find(x=>x.target.raft!==null)??candidates[0];
 stats.push({phase,registeredLiveCamera:!!actual,visibleLandmarks:examples,qualifyingOccludedVertices:candidates.length,distinctRaftToRaft:candidates.filter(x=>x.target.raft!==null).length,example:pair});
}
console.log(JSON.stringify({meshVertexCount:attr.count,viewport:[w,h],fovFromActualNativeHold:fov,method:'Depth test on exposed native mesh with body-local survey camera. Different raft or floor behind an opaque nearer raft, gap >0.17 world units, interior viewport, excludes areas covered by HUD; sightline clears a sphere enclosing the unrafted background and older groove lips (radius 1.021R). Supplemental analysis, not gameplay.',stats},null,2));
assert(stats.some(x=>x.distinctRaftToRaft>=12));fx.dispose();
