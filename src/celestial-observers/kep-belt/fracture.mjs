import * as T from 'three';
import {faultWall} from './fault-wall.mjs';

export const fractureMesh=lod=>faultWall(lod);

// A single opaque baked mineral map shared by all three physical LODs. Angular clasts,
// branching microcracks and irregular mineral grains are fixed in object UVs.
const frac=x=>x-Math.floor(x), mix=(a,b,t)=>a+(b-a)*t, sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
export function silicateMaterial(){
 const w=256,data=new Uint8Array(w*w*4),n=128,tile=new Float32Array(n*n);
 let seed=0x4a3e9f21;for(let i=0;i<tile.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;tile[i]=seed/4294967296;}
 const hash=(x,y,k)=>tile[((y+17*k)&127)*n+((x+23*k)&127)];
 const noise=(x,y,k)=>{const i=Math.floor(x),j=Math.floor(y),u=frac(x),v=frac(y),s=u*u*(3-2*u),t=v*v*(3-2*v);
  return mix(mix(hash(i,j,k),hash(i+1,j,k),s),mix(hash(i,j+1,k),hash(i+1,j+1,k),s),t);};
 function stones(u,v,k){
  const i=Math.floor(u),j=Math.floor(v);let best=99,next=99,kind=0,angle=0;
  for(let b=j-1;b<=j+1;b++)for(let a=i-1;a<=i+1;a++){
   const x=a+.12+.76*hash(a,b,k)-u,y=b+.12+.76*hash(a,b,k+1)-v,d=x*x+y*y;
   if(d<best){next=best;best=d;kind=hash(a,b,k+2);angle=hash(a,b,k+3);}
   else if(d<next)next=d;
  }return [Math.sqrt(next)-Math.sqrt(best),kind,angle];}
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/w,q=noise(u*7.4,v*7.1,1),r=noise(14*u,10*v,2),s=noise(37*u,34*v,3);
  const grain=noise(91*u,87*v,4),speck=hash(x,y,6);
  const [edge,mineral,aspect]=stones(19*u+4.1*v+1.3*q,25*v-6*u+.7*r,7);
  const patch=smooth(.32,.78,q+.14*Math.sin(9*v-5*u));
  const flake=smooth(.015,.11,edge)*smooth(.53,.91,mineral)*(.38+.62*patch);
  const fiss=(1-smooth(.009,.057,edge))*smooth(.35,.74,mineral)*(.28+.72*patch);
  const warped=v*19+5.5*u+1.2*q+.39*r+.19*s;
  const plane=1-Math.abs(2*frac(warped)-1);
  const micro=(noise(104*u+18*v,179*v-30*u,5)-.5);
  const oxide=smooth(.58,.85,q+.15*(r-.5))*smooth(.2,.66,s),mica=smooth(.68,.86,speck)*(.30+.70*flake);
  const l=.30+.29*q+.20*r+.19*s+.13*grain+.17*micro+
   .17*flake-.29*fiss+.18*smooth(.80,.98,plane)*(.40+.60*patch)+.12*mica;
  const i=4*(y*w+x);
  data[i]=255*sat(l*(1+.12*oxide-.035*flake));
  data[i+1]=255*sat(l*(.975-.065*oxide+.076*flake));
  data[i+2]=255*sat(l*(.965-.11*oxide+.14*flake*(.65+.35*aspect)));data[i+3]=255;
 }
 const tex=new T.DataTexture(data,w,w,T.RGBAFormat);tex.name='kep:breccia-albedo-relief';
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:false,roughness:.94,metalness:.018,map:tex,bumpMap:tex,bumpScale:.055});
 return {material,texture:tex};
}
