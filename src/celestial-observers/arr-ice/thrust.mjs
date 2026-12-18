// Fictional imbricated ice at one thrust toe. Angular coordinates in radians,
// heights scaled by host radius; no textured cards or screen-space geometry.
import {BufferGeometry,Float32BufferAttribute,Mesh,Vector3} from 'three';
import {dir,surface,trace,rafts} from './terrain.mjs';
const layers=[
 [.820,.099,.052,-.007,.012,[[-1,-.26],[-.73,-.83],[-.41,-.91],[-.10,-.78],[.18,-.96],[.37,-.86],[.85,-.72],[1,-.14],[.85,.57],[.45,.82],[-.08,.97],[-.56,.74],[-.87,.48]]],
 [.833,.088,.045,.006,.023,[[-.94,-.52],[-.79,-.70],[-.55,-1.05],[-.17,-.81],[.18,-.86],[.50,-.63],[.80,-.69],[.90,-.18],[.95,.43],[.5,.76],[.12,.91],[-.43,.89],[-.81,.55],[-1,.13]]],
 [.842,.060,.032,.015,.034,[[-1,-.24],[-.76,-.76],[-.46,-.79],[-.25,-1.05],[.18,-.83],[.52,-.80],[.86,-.49],[.94,.04],[.75,.61],[.35,.80],[-.15,.89],[-.63,.67],[-.86,.23]]]
];
const S=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
export function thrust(R,material,onBed){
 const vertices=[],records=[],parts=[],anchors=[];
 function tri(a,b,c,id){for(const p of [a,b,c]){vertices.push(...p[0]);records.push(p);}parts.push(id);}
 function vertex(u,v,h,face=0,id=3){
   const q=dir(u,v),sample=onBed(u,v);
   return [q.map(x=>R*x*Math.max(1.0002,1+surface(...q).exposed+h)),sample,h,face,id];}
 for(const [id,[center,length,width,offset,height,polygon]] of layers.entries()){
  // Splintered perimeter: long segment silhouettes include uneven chips,
  // not a uniformly extruded flat outline. Each root tapers into the native bed.
  const contour=[];for(let j=0;j<polygon.length;j++){const a=polygon[j],b=polygon[(j+1)%polygon.length],
   dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
   const chip=[.04,.16,.07,.00,.12,.02,.09][(j*3+id)%7];
   for(const [k,cut] of [[0,0],[.29,.015],[.41,chip],[.58,chip*.8],[.70,.011]]){
    contour.push([a[0]+k*dx-dy*cut/length,a[1]+k*dy+dx*cut/length]);}}
  const make=([x,y],r,l,face)=>{const a=x*r,b=y*r,u=center+a*length,v=trace(rafts[4],u).zc+offset+b*width-.010*a
      +.007*Math.sin(a*5.4+id*1.6)*r+.004*Math.sin(14*a+id)*r*r;
   const root=S((1-a)/.78),pinch=.63+.37*S((b+.68)*1.22),crown=(.92+.12*Math.sin(5.1*a+2.4*b+id)+.07*Math.cos(12*b-2.6*a));
   const bedBias=.0026*Math.sin(6*a-3*b+id)+.0014*Math.sin(10*a+9*b+.4*id);
   const roof=-.003+root*(.003+height*pinch*crown+.0035*(1-b)*(.6+.4*(1-r))+bedBias);
   const base=Math.min(roof-.0009,[-.002,.002,.0065][id]);
   const h=base+(roof-base)*l;
   if(face===2 && l===0 && roof>.001 && h<.0075)anchors.push([u,v,.13*(1-S(Math.max(0,h)/.009))]);
   return vertex(u,v,h,face,id);};
  let last;const n=contour.length;
  for(let k=0;k<=12;k++){
   const cur=contour.map(p=>make(p,k/12,1,0));
   if(k)for(let j=0;j<n;j++){const i=(j+1)%n;tri(last[j],cur[i],cur[j],id);if(k>1)tri(last[j],last[i],cur[i],id);}
   last=cur;
  }
  last=contour.map(p=>make(p,1,1,1));
  for(const [r,l,f] of [[1.012,.78,1],[1.008,.31,1],[.984,.14,2],[.964,0,2]]){
   const cur=contour.map(p=>make(p,r,l,f));
   for(let j=0;j<n;j++){const i=(j+1)%n;tri(last[j],cur[i],cur[j],id);tri(last[j],last[i],cur[i],id);}last=cur;
  }
 }
 let seed=5971164;const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
 for(let n=0;n<100;n++){const t=rnd(),s=rnd()-.5,branch=n%4===0?-1:1,originalU=.867-.040*t+s*(.007+.031*t)+.008*branch*t,
  originalV=trace(rafts[3],Math.min(.871,originalU)).zc-.009+.037*t+.013*s+.003*branch,// Keep V4 deposit, plus two short, tapering scatters at lip contacts.
  edge=n%2?1:-1,u=n<82?originalU:(edge===1?.771:.878)+.016*t+.0018*s,
  v=n<82?originalV:trace(rafts[4],u).zc+(edge===1?-.020:.0365)+.004*Math.sin(3*t)+.004*s,
  du=(n<82?1:.58)*(.0015+.0033*rnd())*(1.2-.55*t),dv=du*(.35+.5*rnd()),yaw=rnd()*3.14,
  lo=[],hi=[];rnd(); // Retain the V4 fragment outlines.
  for(let j=0;j<5;j++){const a=(j+.20*rnd())*2*Math.PI/5,x=du*Math.cos(a),y=dv*Math.sin(a),xx=x*Math.cos(yaw)-y*Math.sin(yaw),yy=x*Math.sin(yaw)+y*Math.cos(yaw);
   lo.push(vertex(u+xx,v+yy,-.0006,2));hi.push(vertex(u+.82*xx,v+.82*yy,du*(.18+.25*rnd()),0));}
  for(let j=0;j<5;j++){const k=(j+1)%5;tri(lo[j],hi[k],lo[k],3);tri(lo[j],hi[j],hi[k],3);if(j>0&&j<4)tri(hi[0],hi[k],hi[j],3);}
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(vertices,3));
 g.computeVertexNormals();const norm=g.attributes.normal,fields=[],deposits=[],bins=new Map();
 // Area-weighted normals connect coplanar fan sectors. Do not weld across
 // the free roof/lip crease; separate domains retain a sharp physical edge.
 const keys=records.map(([p,,h,face,id],i)=>{
   const key=id+':'+(face===0?'top':'side')+':'+p.map(x=>Math.round(x*1e6)).join(',');
   const v=bins.get(key)??new Vector3(), t=i-i%3,pos=g.attributes.position;
   if(i%3===0){faceNormal.subVectors(PB.fromBufferAttribute(pos,t+1),PA.fromBufferAttribute(pos,t));
     faceNormal.cross(PC.fromBufferAttribute(pos,t+2).sub(PA));}
   v.add(faceNormal);bins.set(key,v);return key;
 });
 for(let i=0;i<records.length;i++){
   const [,s,h,face,id]=records[i],bed=new Vector3(...s.n).normalize(),actual=bins.get(keys[i]).clone();
   if(actual.lengthSq()<1e-12)actual.copy(bed);else actual.normalize();
   // Bedrock takes over at the join. Emerging faces gradually recover their
   // own relief normal; an irregular horizontal fracture edge remains crisp.
   const exposure=S((h+.00015)/.019);
   // Small broken ice scatters need their own facet immediately above the bed.
   // Unlike the large joined rafts, their full relief is only a small fraction of one game unit.
   const relief=id===3?.45+.15*exposure:(face===0?.54:.78)*exposure;
   const n=bed.lerp(actual,relief).normalize();norm.setXYZ(i,n.x,n.y,n.z);
   fields.push(s.g[0]*(1-.14*exposure),s.g[1]*(1-.33*exposure),s.g[2],face===0?0:.052*exposure);
   deposits.push(...s.d);
 }
 g.setAttribute('geology',new Float32BufferAttribute(fields,4));g.setAttribute('deposits',new Float32BufferAttribute(deposits,2));
 const mesh=new Mesh(g,material);mesh.name='arr-ice:imbricated-toe';mesh.userData.groupAtTriangle=parts;mesh.userData.contactAnchors=anchors;return mesh;
}
const PA=new Vector3(),PB=new Vector3(),PC=new Vector3(),faceNormal=new Vector3();
