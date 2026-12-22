// Full-resolution two-epoch Vela front, lossless: RGB channel/epoch/left prediction,
// plus exact IEEE-754 little-endian vertex multipliers. No fetch, global cache or startup decode.
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js';
export const tagID='atlas-vela-front-v1-data', WIDTH=1280,HEIGHT=640,SEG_X=216,SEG_Y=132;
const L=WIDTH*HEIGHT,H=(SEG_X+1)*(SEG_Y+1),header='AVF1:',rawSize=6*L+16*H;
export function decodeFrontPayload(encoded){
 if(typeof encoded!=='string'||!encoded.startsWith(header)||encoded.length>rawSize*2)throw new Error('Invalid Vela front v1 header/size');
 const str=encoded.slice(header.length);let bytes;
 if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(str);
 else {const b=atob(str);bytes=new Uint8Array(b.length);for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);}
 if(bytes.length<6)throw new Error('Incomplete Vela front v1');
 const raw=unzlibSync(bytes,new Uint8Array(rawSize));if(raw.length!==rawSize)throw new Error('Wrong Vela front field size');
 // The lockfile fflate decompressor does not check its trailing Adler-32.
 let a=1,b=0;
 for(let i=0;i<raw.length;){const end=Math.min(i+4096,raw.length);while(i<end){a+=raw[i++];b+=a;}a%=65521;b%=65521;}
 if((((b<<16)|a)>>>0)!==new DataView(bytes.buffer,bytes.byteOffset+bytes.length-4,4).getUint32(0,false))
  throw new Error('Vela front v1 checksum mismatch');
 const decks=[];
 for(let m=0;m<2;m++){
  const rgba=new Uint8Array(L*4),ref=m?decks[0].rgba:null,off=m*3*L;
  // Restore exact RGB values. No half precision, interpolation or colour-space round trip.
  for(let j=0;j<HEIGHT;j++){let g=0,r=0,b=0;
   for(let i=0;i<WIDTH;i++){const n=j*WIDTH+i,k=n*4;g=(g+raw[off+n])&255;r=(r+raw[off+L+n])&255;b=(b+raw[off+2*L+n])&255;
    rgba[k]=r+g+(ref?ref[k]:0);rgba[k+1]=g+(ref?ref[k+1]:0);rgba[k+2]=b+g+(ref?ref[k+2]:0);rgba[k+3]=255;
   }
  }
  const factors=new Uint8Array(H*8),previous=m?new Uint8Array(decks[0].factors.buffer):null;
  for(let k=0;k<8;k++)for(let i=0,offset=6*L+(m*8+k)*H;i<H;i++)factors[8*i+k]=raw[offset+i]^(previous?previous[8*i+k]:0);
  decks.push({rgba,factors:new DataView(factors.buffer)});
 }
 return decks;
}
// Consult the inert script only after the actual target/native route and stock mesh match.
// Unbundled/source-only or Node callers retain the author's procedural reference.
export function readFrontPayload(doc){
 const tag=doc?.getElementById(tagID);if(!tag)return null;
 if(tag.type!=='application/octet-stream')throw new Error('Vela front payload tag mismatch');
 return decodeFrontPayload(tag.textContent);
}
