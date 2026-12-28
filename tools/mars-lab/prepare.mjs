// MEGDR topography: signed, big-endian metres above the areoid. No display LUT.
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
const raw = resolve(process.argv[2] || 'D:/SolarAtlasLogs/drift-traveller-01a2b1e6/mars-lab-assets/raw');
const dest = resolve(import.meta.dirname, '../../assets/gallery-mars');
await mkdir(dest, {recursive: true});
const sources = JSON.parse(await readFile(join(raw,'mars-sources.json'),'utf8'));
const hash = buf => createHash('sha256').update(buf).digest('hex');
for (const {name,sha256} of sources.files) {
  if(hash(await readFile(join(raw,name))) !== sha256) throw Error('Bad checksum: '+name);
}
const label = (await readFile(join(raw,'megt90n000eb.lbl'),'ascii')).replace(/\s+/g,' ');
for(const s of ['SAMPLE_TYPE = MSB_INTEGER','SAMPLE_BITS = 16','LINE_SAMPLES = 5760','LINES = 2880',
    'WESTERNMOST_LONGITUDE = 0.0','POSITIVE_LONGITUDE_DIRECTION = "EAST"']) {
  if(!label.includes(s)) throw Error('Unsupported MEGDR geometry: '+s);
}
const dem = await readFile(join(raw,'megt90n000eb.img'));
const width=5760, height=2880, count=width*height;
if(dem.length !== count*2) throw Error('Truncated DEM');
// Delta-code in raster order and store byte planes independently. The shader
// decodes RG with one linear sample, including across byte carries.
const delta = Buffer.alloc(count*2);
let last=0, min=Infinity, max=-Infinity, lo,hi;
for(let i=0;i<count;i++) {
  const m=dem.readInt16BE(i*2);
  if(m>max){max=m;hi=i;}
  if(m<min){min=m;lo=i;}
  delta[i]=m-last;
  delta[i+count]=(m-last)>>8;
  last=m;
}
const packed=gzipSync(delta,{level:6});
const bytes=gunzipSync(packed);
let n=0;
for(let i=0;i<count;i++) {
  n+=((bytes[i+count]<<24)>>16)+bytes[i];
  if(n!==dem.readInt16BE(i*2)) throw Error('DEM roundtrip mismatch at '+i);
}
const coord = i => [(i%width+.5)/16,90-(Math.floor(i/width)+.5)/16];
if(max!==21171 || min!==-8177 || Math.abs(coord(hi)[0]-226.9)>1 || Math.abs(coord(lo)[0]-62)>1) throw Error('MOLA control points failed');
await writeFile(join(dest,'mars-mola-5760.bin.gz'),packed);
await copyFile(join(raw,'hirise.jpg'),join(dest,'ESP_018352_1805_MRGB.jpg'));
const files={};
for(const name of ['mars-viking-4096.jpg','mars-mola-5760.bin.gz','ESP_018352_1805_MRGB.jpg']) {
  const contents=await readFile(join(dest,name));
  files[name]={bytes:contents.length,sha256:hash(contents)};
}
const report={files, grid:{width,height,min,max,olympus:coord(hi),hellas:coord(lo),validatedSamples:count},sources:sources.files};
await writeFile(join(dest,'sources.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({grid:report.grid,files}));
