import { deflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { sampleBrokenIce, surfaceNormal, CYGNUS_LIGHTS, LIGHT_MODES, dot,add,cross,unit,clamp,hash3 } from '../../../src/celestial-observers/cygd-i/broken-ice.mjs';
export const VIEWS=Object.freeze([
  {id:'01-approach', az:22, el:14, scale:.86, mode:'survey'},
  {id:'02-survey', az:22, el:14, scale:1.27, mode:'survey'},
  {id:'03-warm', az:22, el:14, scale:1.42, mode:'warm'},
  {id:'04-cool', az:22, el:14, scale:1.42, mode:'cool'},
  {id:'05-fault', az:22, el:14, scale:2.65, mode:'survey'},
  {id:'06-oblique', az:74, el:15, scale:1.48, mode:'cool'},
  {id:'07-back', az:199, el:4, scale:1, mode:'warm'},
  {id:'08-departure', az:-44, el:-12, scale:.61, mode:'survey'},
].map(Object.freeze));

const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const srgb=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
const film=x=>(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
const glow=[.068,.079,.113],warm=[1.22,.91,.67],cool=[.59,.91,1.22];
/** CPU-only detached component evidence; inputs use the same surface and light definitions as the Three adapter. */
export function renderIce(view,width=704,height=448){
  const az=view.az*Math.PI/180,el=view.el*Math.PI/180;
  const eye=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];
  const right=unit(cross([0,1,0],eye)), up=cross(eye,right), scale=Math.min(width,height)*.5*view.scale;
  const [w,c]=LIGHT_MODES[view.mode];
  const stride=width*3+1, raw=Buffer.alloc(stride*height);
  for(let j=0;j<height;j++) for(let i=0;i<width;i++){
    const x=(i+.5-width*.5)/scale,y=(height*.5-j-.5)/scale,r2=x*x+y*y;
    const streak=(i-width*.51)/width*.91-(j-height*.55)/height;
    const haze=Math.exp(-streak*streak*15)*(.5+hash3(Math.floor(i/29),Math.floor(j/23),3)*.26);
    const punch=hash3(i,j,21), star=punch>.9984?57*hash3(i,j,91)**2:0;
    const sky=[3.1+1.8*haze+star*.76,5+4.7*haze+star*.88,9.1+9.1*haze+star];
    let rgb=sky;
    if(r2<1){
      const p=add(add(eye,right,x/Math.sqrt(1-r2)),up,y/Math.sqrt(1-r2)), s=sampleBrokenIce(p), norm=surfaceNormal(p);
      const w0=w*Math.max(0,dot(norm,CYGNUS_LIGHTS.warm)),c0=c*Math.max(0,dot(norm,CYGNUS_LIGHTS.cool));
      const edge=clamp((1-r2)*scale*.63);
      rgb=s.albedo.map((value,k)=>{
        const rad=linear(value)*(glow[k]+w0*warm[k]+c0*cool[k]);
        return sky[k]*(1-edge)+255*edge*clamp(srgb(film(rad*1.05)));
      });
    }
    for(let k=0;k<3;k++)raw[j*stride+1+3*i+k]=Math.round(clamp(rgb[k],0,255));
  }
  const crc=buffer=>{
    let c=0xffffffff;
    for(const n of buffer){c^=n;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}
    return (c^0xffffffff)>>>0;
  };
  const chunk=(name,bytes)=>{
    const head=Buffer.alloc(8),footer=Buffer.alloc(4);
    head.writeUInt32BE(bytes.length);head.write(name,4,'ascii');
    footer.writeUInt32BE(crc(Buffer.concat([head.subarray(4),bytes])));
    return Buffer.concat([head,bytes,footer]);
  };
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const v=VIEWS.find(x=>x.id===process.argv[2]);
  if(!v){console.error('Usage: node render.mjs <'+VIEWS.map(x=>x.id).join('|')+'> > proof.png');process.exitCode=2;}
  else process.stdout.write(renderIce(v));
}
