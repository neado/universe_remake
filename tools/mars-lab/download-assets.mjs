import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, appendFile, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const raw = resolve(process.argv[2] || 'D:/SolarAtlasLogs/drift-traveller-01a2b1e6/mars-lab-assets/raw');
const pds = 'https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/';
const targets = [
  ['hirise.jpg', 'https://hirise-pds.lpl.arizona.edu/PDS/EXTRAS/RDR/ESP/ORB_018300_018399/ESP_018352_1805/ESP_018352_1805_MRGB.abrowse.jpg'],
  ['megt90n000eb.lbl', pds+'megt90n000eb.lbl', 4813],
  ['megt90n000eb.img', pds+'megt90n000eb.img', 33177600],
  ...['n045','n135','n225','n315','s045','s135','s225','s315'].map(tile =>
    ['viking-'+tile+'.png', 'https://www.mars.asu.edu/data/mdim_color/large/mars45'+tile+'.png']),
];
await mkdir(raw, { recursive:true });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = join(raw,'mars-sources.json');
const prior = (await Promise.all(['manifest.json','mars-sources.json'].map(async name => {
  try {return JSON.parse(await readFile(join(raw,name),'utf8')).files;}
  catch (e) {if(e.code!=='ENOENT') throw e;return [];}
}))).flat();
const files = [];
async function record(data) {
  const line = JSON.stringify(data);
  console.log(line);
  await appendFile(join(raw,'progress.jsonl'),line+'\n');
}
async function acquire([name,url,size]) {
  const path=join(raw,name);
  const entry=prior.findLast(f=>f.name===name);
  if(entry) {
    const local=await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
    if(local && hash(local)===entry.sha256 && (!size || size===local.length)) {
      await record({name,bytes:local.length,event:'verified'});
      return {...entry,url};
    }
  }
  for (let attempt=1;attempt<=3;attempt++) {
    const start=performance.now();
    try {
      const resp=await fetch(url,{signal:AbortSignal.timeout(240000)});
      if(!resp.ok) throw Error('HTTP '+resp.status);
      const total=size||Number(resp.headers.get('content-length'))||null;
      let received=0,last=0;
      const parts=[];
      for await (const chunk of resp.body) {
        parts.push(chunk);received+=chunk.length;
        const elapsed=(performance.now()-start)/1000, speed=received/elapsed;
        if(elapsed-last>1 || received===total){
          await record({event:'progress',name,attempt,received,total,percent:total?+(100*received/total).toFixed(1):null,
            speedBps:Math.round(speed),elapsedSeconds:+elapsed.toFixed(1),etaSeconds:total?Math.ceil((total-received)/speed):null});
          last=elapsed;
        }
      }
      const data=Buffer.concat(parts);
      if(!received || (total && total!==received) || /text\/html/i.test(resp.headers.get('content-type'))) throw Error('Invalid payload '+received);
      const info={name,url,bytes:received,sha256:hash(data)};
      if(entry?.sha256 && entry.sha256!==info.sha256) throw Error('Changed source checksum '+name);
      await writeFile(path+'.part',data);await rename(path+'.part',path);
      await record({...info,event:'success',attempt,elapsedSeconds:(performance.now()-start)/1000});
      return info;
    } catch(e) {
      await record({event:attempt===3?'failure':'retry',name,attempt,reason:String(e.cause||e)});
      if(attempt===3)throw e;
      await new Promise(r=>setTimeout(r,attempt*1200));
    }
  }
}
for(const target of targets) files.push(await acquire(target));
await writeFile(manifest+'.part',JSON.stringify({files},null,2));
await rename(manifest+'.part',manifest);
