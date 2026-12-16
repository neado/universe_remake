import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
import { sampleRigilTerrain as terrain, sampleRigilNormal as normal, rigilMath as M, RIGIL_STATIONS as stations } from '../../../src/celestial-observers/acen-i/rigil-i.mjs';
const { dot, plus, cross, unit, hash, clamp }=M;
/** Software proof of the same body fields: no engine, photos, assets, or real observations. */
export function renderRigilComponent(station,width=640,height=416) {
  const a=station.azimuth*Math.PI/180, b=station.elevation*Math.PI/180;
  const eye=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
  const right=unit(cross([0,1,0],eye)), up=cross(eye,right), l=unit(station.light);
  const scale=Math.min(width,height)*.5*station.scale;
  const out=Buffer.alloc((width*3+1)*height);
  for(let j=0;j<height;j++) for(let i=0;i<width;i++) {
    const x=(i+.5-width*.5)/scale+station.center[0], y=(height*.5-j-.5)/scale+station.center[1], r2=x*x+y*y;
    const ix=j*(width*3+1)+1+i*3;
    const star=hash(i,j,519), soft=hash(Math.floor(i/2),Math.floor(j/2),621);
    const v=.2+.8*clamp(1-r2*.22);
    const bg=[3+3*v,6+4*v,12+7*v].map((c,k)=>c+(star>.9982?52*soft*(k===2?1:.82):0));
    let rgb=bg;
    if(r2<1) {
      const p=plus(plus(eye,right,x/Math.sqrt(1-r2)),up,y/Math.sqrt(1-r2));
      const t=terrain(p), n=normal(p), inc=Math.max(0,dot(n,l));
      const occlusion=1-.26*t.floor*(1-inc);
      const lit=[.095+1.02*inc,.098+.89*inc,.118+.77*inc];
      const edge=clamp((1-r2)*scale*.5);
      rgb=t.albedo.map((c,k)=>bg[k]*(1-edge)+255*edge*c*Math.min(1.25,lit[k]*occlusion));
    }
    for(let k=0;k<3;k++)out[ix+k]=Math.round(clamp(rgb[k],0,255));
  }
  const crc=(buffer)=>{
    let c=0xffffffff;
    for(const v of buffer) { c^=v; for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0); }
    return (c^0xffffffff)>>>0;
  };
  const chunk=(name,data)=>{
    const header=Buffer.alloc(8);header.writeUInt32BE(data.length);header.write(name,4,'ascii');
    const sum=Buffer.alloc(4);sum.writeUInt32BE(crc(Buffer.concat([header.subarray(4),data])));
    return Buffer.concat([header,data,sum]);
  };
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(out)),chunk('IEND',Buffer.alloc(0))]);
}
export { stations };

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const station=stations.find(s=>s.id===process.argv[2]);
  if(!station) {
    console.error('Usage: node render.mjs <'+stations.map(s=>s.id).join('|')+'> > proof.png');
    process.exitCode=2;
  } else process.stdout.write(renderRigilComponent(station));
}
