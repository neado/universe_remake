import * as T from 'three';
import {frostSite,pocketEmission,scarpBand} from './model.mjs';

function splitFaces(faces, mid){
 const out=[];
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2];
  const u=mid(a,b),v=mid(b,c),w=mid(c,a),mask=(u>=0?1:0)+(v>=0?2:0)+(w>=0?4:0);
  switch(mask){
   case 0: out.push(a,b,c);break;
   case 1: out.push(a,u,c,u,b,c);break;
   case 2: out.push(a,b,v,a,v,c);break;
   case 3: out.push(b,v,u,a,u,c,u,v,c);break;
   case 4: out.push(a,b,w,w,b,c);break;
   case 5: out.push(a,u,w,u,b,c,u,c,w);break;
   case 6: out.push(c,w,v,w,a,b,w,b,v);break;
   case 7: out.push(a,u,w,u,b,v,w,v,c,u,v,w);break;
  }
 }
 return out;
}

const smooth=(x)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
function continuousNormal(out, x,y,z){
 const d=new T.Vector3(x,y,z).normalize(), t=new T.Vector3(d.z,0,-d.x).normalize();
 const b=d.clone().cross(t);
 const p=(axis,s)=>{
  const v=d.clone().addScaledVector(axis,.0011*s).normalize();
  return v.multiplyScalar(1+frostSite(v.x,v.y,v.z)[0]);
 };
 const u=p(t,1).sub(p(t,-1)),v=p(b,1).sub(p(b,-1));
 out.copy(u.cross(v)).normalize();
 if(out.dot(d)<0)out.negate();
 return out;
}

// Mesh unchanged in the distant sphere; edge decisions are shared by both
// incident faces. A second split is allowed only where curvature still exceeds
// a fixed radial error after the first pass. There is no view-dependent LOD.
export function buildFrostSurface(radius,{refine=true,pockets=true}={}){
 const base=new T.SphereGeometry(1,360,180);
 const p=base.attributes.position, uv=base.attributes.uv, n=p.count, dirs=[],heights=[],iPos=[],fields=[],masks=[],tex=[];
 let sum=0,peak=0,minimum=Infinity;
 const append=(x,y,z,mask,site,u,v)=>{
  const i=heights.length,r=radius*(1+site[0]),e=pockets?pocketEmission(x,y,z,site):site[2];
  dirs.push(x,y,z);heights.push(site[0]);masks.push(mask);tex.push(u,v);
  iPos.push(r*x,r*y,r*z);fields.push(site[1],e,site[3],site[4]);
  sum+=e;peak=Math.max(peak,e);minimum=Math.min(minimum,site[0]);
  return i;
 };
 for(let i=0;i<n;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  append(x,y,z,refine?scarpBand(x,y,z):0,frostSite(x,y,z),uv.getX(i),uv.getY(i));
 }
 let faces=base.index.array;
 if(refine){
  for(const [delta,minimumBand] of [[.00120,.22],[.00255,.45]]){
   const passCount=heights.length, done=new Map();
   const mid=(a,b)=>{
    if(Math.max(masks[a],masks[b])<.09)return -1;
    const k=Math.min(a,b)*passCount+Math.max(a,b);
    if(done.has(k))return done.get(k);
    const x=dirs[3*a]+dirs[3*b],y=dirs[3*a+1]+dirs[3*b+1],z=dirs[3*a+2]+dirs[3*b+2];
    const h=Math.hypot(x,y,z),nx=x/h,ny=y/h,nz=z/h,band=scarpBand(nx,ny,nz);
    let index=-1;
    if(band>=minimumBand){
     const f=frostSite(nx,ny,nz);
     // Midpoint error is measured against true chord geometry, not UV space.
     const est=.5*Math.hypot(
      dirs[3*a]*(1+heights[a])+dirs[3*b]*(1+heights[b]),
      dirs[3*a+1]*(1+heights[a])+dirs[3*b+1]*(1+heights[b]),
      dirs[3*a+2]*(1+heights[a])+dirs[3*b+2]*(1+heights[b]),
     )-1;
     if(Math.abs(f[0]-est)>delta)index=append(nx,ny,nz,band,f,(tex[2*a]+tex[2*b])*.5,(tex[2*a+1]+tex[2*b+1])*.5);
    }
    done.set(k,index);
    return index;
   };
   faces=splitFaces(faces,mid);
  }
 }
 const g=new T.BufferGeometry();
 g.setIndex(new T.BufferAttribute(new Uint32Array(faces),1));
 g.setAttribute('position',new T.Float32BufferAttribute(iPos,3));
 g.setAttribute('facies',new T.Float32BufferAttribute(fields,4));
 g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
 g.computeVertexNormals();
 if(refine){
  const q=g.attributes.normal, near=new T.Vector3(), blend=new T.Vector3();
  for(let i=0;i<masks.length;i++){
   if(masks[i]<.075)continue;
   continuousNormal(near,dirs[3*i],dirs[3*i+1],dirs[3*i+2]);
   blend.fromBufferAttribute(q,i).lerp(near,smooth((masks[i]-.075)/.77)).normalize();
   q.setXYZ(i,blend.x,blend.y,blend.z);
  }
 }
 g.computeBoundingSphere();
 base.dispose();
 return {g,sum,peak,minimum};
}
