import * as T from 'three';

// Original repeatable woven finish, 128 px. No licensed textures, DOM,
// fetch, or per-character/per-frame shader work. Ridges follow UV grain.
let shared;
export function civicWeave(){
  if(shared)return shared;
  const n=128, heights=new Float32Array(n*n), normals=new Uint8Array(n*n*4), rough=new Uint8Array(n*n*4);
  const tau=2*Math.PI;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n;
    const warp=(.5+.5*Math.cos(tau*(u*16+.059*Math.sin(v*tau*8))))**2;
    const weft=(.5+.5*Math.cos(tau*(v*18+.068*Math.sin(u*tau*8))))**2;
    const picks=.5+.5*Math.cos(tau*(u*8+v*9));
    heights[y*n+x]=(.88*warp*picks+.74*weft*(1-picks))*.095
      +.004*Math.sin(tau*(u*37-v*39))+.004*Math.cos(tau*(u*47+v*43));
    const r=Math.round(205+26*warp-12*weft+6*picks);
    rough.set([r,r,r,255],(y*n+x)*4);
  }
  const h=(x,y)=>heights[((y+n)%n)*n+(x+n)%n];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(h(x-1,y)-h(x+1,y))*2.6,dy=(h(x,y-1)-h(x,y+1))*2.6,z=1;
    const l=Math.hypot(dx,dy,z);
    normals.set([Math.round(127.5+127.5*dx/l),Math.round(127.5+127.5*dy/l),Math.round(127.5+127.5/l),255],(y*n+x)*4);
  }
  function texture(data,name){
    const t=new T.DataTexture(data,n,n,T.RGBAFormat);
    t.name=name;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    return t;
  }
  return shared={normalMap:texture(normals,'Original civic woven normal'),
    roughnessMap:texture(rough,'Original civic woven roughness')};
}
