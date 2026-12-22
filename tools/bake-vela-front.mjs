// Offline build step, never imported by game code. Generate fields, not screenshots.
import * as T from 'three';
import {deflateSync} from 'node:zlib';
import {field} from '../src/celestial-observers/vela-toxic/front.mjs';
import {tagID,WIDTH,HEIGHT,SEG_X,SEG_Y} from '../src/celestial-observers/vela-toxic/packed.mjs';
export {tagID};
export function bakeVelaFront(){
 const L=WIDTH*HEIGHT,H=(SEG_X+1)*(SEG_Y+1),g=new T.SphereGeometry(1,SEG_X,SEG_Y),uv=g.attributes.uv;
 const rgb=[],factor=[];
 for(let m=0;m<2;m++){
  const colors=new Uint8Array(L*3),f=Buffer.alloc(8*H);
  for(let j=0;j<HEIGHT;j++)for(let i=0;i<WIDTH;i++){
   const out=field(2*Math.PI*(i+.5)/WIDTH,Math.PI*((j+.5)/HEIGHT-.5),m),p=3*(j*WIDTH+i);
   for(let c=0;c<3;c++)colors[p+c]=Math.round(255*out.rgb[c]);
  }
  for(let n=0;n<H;n++){const u=uv.getX(n),v=uv.getY(n);f.writeDoubleLE(1+field(2*Math.PI*u,Math.PI*(v-.5),m).height,8*n);}
  rgb.push(colors);factor.push(f);
 }
 g.dispose();
 const raw=Buffer.alloc(6*L+16*H),order=[1,0,2]; // G, (R-G), (B-G)
 for(let m=0;m<2;m++){
  for(let k=0;k<3;k++){const c=order[k],off=(3*m+k)*L;
   for(let row=0;row<HEIGHT;row++){let prev=0;for(let i=0;i<WIDTH;i++){
    const n=row*WIDTH+i,p=3*n;let cur=rgb[m][p+c]-(m?rgb[0][p+c]:0);
    if(k)cur-=rgb[m][p+1]-(m?rgb[0][p+1]:0);raw[off+n]=cur-prev;prev=cur;
   }}
  }
  for(let k=0;k<8;k++)for(let n=0,off=6*L+(8*m+k)*H;n<H;n++)raw[off+n]=factor[m][8*n+k]^(m?factor[0][8*n+k]:0);
 }
 return 'AVF1:'+deflateSync(raw,{level:6}).toString('base64');
}
