import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REMNANT_GLSL, REMNANT_LAND, REMNANT_GRID } from '../../../src/celestial-observers/velad-i/model.mjs';
if(process.argv.length!==3){
  console.error('usage: node tools/celestial-tests/velad-i/render-evidence.mjs <out-dir|--benchmark>');
  process.exit(2);
}
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const benchmark=process.argv[2]==='--benchmark';
const out=benchmark?null:resolve(process.argv[2]);
const fragment=read('./preview-frag.glsl').replace('%SHADER%',REMNANT_GLSL);
const vertex=read('./preview-vert.glsl').replace('%LAND%',REMNANT_LAND)
  .replace('%COLS%',String(REMNANT_GRID[0])).replace('%ROWS%',String(REMNANT_GRID[1]));
const variants=JSON.parse(read('./views.json'));
const views=benchmark?[variants[7]]:variants;
const p=spawnSync('python3',[fileURLToPath(new URL('./render-egl.py',import.meta.url))],{
  input:JSON.stringify({fragment,vertex,grid:REMNANT_GRID,views,benchmark,width:benchmark?640:800,height:benchmark?416:520}),
  encoding:'utf8',maxBuffer:20*1024*1024
});
if(p.error||p.status!==0)throw Error(p.stderr||String(p.error||p.signal));
if(benchmark){console.log(JSON.stringify(JSON.parse(p.stdout),null,2));}
else {
  const rows=p.stdout.trim().split('\n').map(x=>JSON.parse(x));
  if(rows.length!==views.length)throw Error('missing view');
  const seen=new Set();
  const items=rows.map(({slug,b64,sha256,...record},i)=>{
    const data=Buffer.from(b64,'base64');
    const digest=createHash('sha256').update(data).digest('hex');
    if(slug!==views[i].slug||!/^[a-z0-9-]+$/.test(slug)||seen.has(sha256)||digest!==sha256||data.length!==record.bytes)
      throw Error('invalid render '+slug);
    seen.add(sha256);
    return {slug,sha256,data};
  });
  mkdirSync(out,{recursive:true});
  for(const item of items){
    writeFileSync(resolve(out,item.slug+'.png'),item.data);
    console.log(item.sha256+'  '+item.slug+'.png');
  }
}
