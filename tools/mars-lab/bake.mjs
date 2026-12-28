// This entry point operates without access to any planetary source files.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { bake } from './terrain.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function pack(cache){
  const t=performance.now();
  const algorithm=digest(Buffer.concat(await Promise.all(['terrain.mjs','bake.mjs'].map(file=>
    readFile(new URL(file,import.meta.url))))));
  const target=cache && resolve(cache,'terrain-'+algorithm);
  if(target){
    try{
      const report=JSON.parse(await readFile(target+'.json','utf8'));
      const bytes=await readFile(target+'.gz');
      if(report.algorithm!==algorithm||digest(bytes)!==report.sha256)throw Error('Bad terrain cache');
      return {report,bytes,cached:true};
    }catch(e){ if(e.code!=='ENOENT')throw e; }
  }
  const {data,stats}=bake();
  // A reversible predictor keeps the synthetic heightfield small. Keep the
  // three residuals in separate planes, so byte carries compress as runs.
  const length=data.length/3;
  const planes=new Uint8Array(data.length);
  let level=0, tone=0;
  for(let i=0;i<length;i++){
    const next=data[i*3]*256+data[i*3+1];
    planes[i]=next-level;
    planes[i+length]=(next-level)>>8;
    planes[i+2*length]=data[i*3+2]-tone;
    level=next;tone=data[i*3+2];
  }
  const bytes=gzipSync(planes,{level:5});
  const report={...stats,algorithm,sha256:digest(bytes),rawSHA256:digest(data),
    packedBytes:bytes.length,bakeMs:Math.round(performance.now()-t)};
  if(target){
    await mkdir(cache,{recursive:true});
    await writeFile(target+'.gz',bytes);
    await writeFile(target+'.json',JSON.stringify(report,null,2));
  }
  return {report,bytes,cached:false};
}
