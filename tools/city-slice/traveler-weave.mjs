import * as T from 'three';

// Fictional microcell relief. This is only an authored optical material,
// not a simulation of a physical technology. The same pigment goes onto
// every piece. Mip averaging erases the cell structure at a normal camera.
let shared;
export function civicWeave(){
  if(shared)return shared;
  const n=128, h=new Float32Array(n*n), normals=new Uint8Array(n*n*4), rough=new Uint8Array(n*n*4);
  const tau=2*Math.PI;
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n;
    const x=u*16+.015*Math.sin(tau*v*8),y=v*20+.017*Math.cos(tau*u*8);
    // Soft paired diagonals and staggered hex-like cells (no painted grid).
    // Periodicity produces seamless repeat with no transition seam at UV 0.
    const a=Math.cos(tau*(x+y*.50)),b=Math.cos(tau*(x-y*.50)),c=Math.cos(tau*y);
    const skin=smooth(-.19,.68,(a+b+c)/3);
    const web=smooth(-.50,.45,.5*Math.sin(tau*(v*38+u*42))+.5*Math.cos(tau*(u*38-v*46)));
    h[j*n+i]=(.035*skin+.005*web)*(1+.11*Math.cos(tau*(u*3+v*4)));
    const r=Math.round(mix(223,226,skin)+4*web);
    rough.set([r,r,r,255],(j*n+i)*4);
  }
  const get=(x,y)=>h[((y+n)%n)*n+(x+n)%n];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const dx=(get(i-1,j)-get(i+1,j))*8.5,dy=(get(i,j-1)-get(i,j+1))*8.5,l=Math.hypot(dx,dy,1);
    normals.set([Math.round(127.5+127.5*dx/l),Math.round(127.5+127.5*dy/l),
      Math.round(127.5+127.5/l),255],(j*n+i)*4);
  }
  function texture(data,name){
    const t=new T.DataTexture(data,n,n,T.RGBAFormat);
    t.name=name;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    return t;
  }
  return shared={normalMap:texture(normals,'Quartz nanocell normal'),
    roughnessMap:texture(rough,'Quartz nanocell roughness')};
}
