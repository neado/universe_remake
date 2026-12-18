// A short penumbra deposited on the real terrain from each angular slab.
// Coordinates are shared with its exact instanced geometry and host sun.
import {DataTexture,RGBAFormat,LinearFilter} from 'three';
export function createContactMap(){
 const w=768,h=384,data=new Uint8Array(w*h*4),texture=new DataTexture(data,w,h,RGBAFormat);
 texture.minFilter=texture.magFilter=LinearFilter;
 return {texture,deposit(x,y,size,dx,dy){
 const xx=(x/2.4+.5)*w,yy=(y/.96+.5)*h,rx=Math.max(1,size*1.45*w/2.4),ry=Math.max(1,size*1.02*h/.96),sx=dx*w/2.4,sy=dy*h/.96,den=sx*sx+sy*sy+.0001;
 for(let j=Math.max(0,Math.floor(yy+Math.min(0,sy)-2*ry));j<=Math.min(h-1,Math.ceil(yy+Math.max(0,sy)+2*ry));j++)
 for(let i=Math.max(0,Math.floor(xx+Math.min(0,sx)-2*rx));i<=Math.min(w-1,Math.ceil(xx+Math.max(0,sx)+2*rx));i++){
 const ux=i+.5-xx,uy=j+.5-yy,t=Math.max(0,Math.min(1,(ux*sx+uy*sy)/den)),dd=((ux-sx*t)/rx)**2+((uy-sy*t)/ry)**2;
 const strength=Math.min(1,.86*Math.exp(-dd*1.6)*(1-.65*t)+.30*Math.exp(-((ux/rx)**2+(uy/ry)**2)*.7));const k=4*(j*w+i);data[k]=Math.max(data[k],Math.round(255*strength));data[k+3]=255;
 }},finish(){texture.needsUpdate=true;},dispose(){texture.dispose();}};
}
