import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { makeCityDocument, makeNativeDocument, wireCityVisual } from './assembly.mjs';

const root=path.resolve(import.meta.dirname,'../..');
const visual=path.resolve(root,'tools/city-slice/visual.mjs');
const entry=path.resolve(root,'tools/city-slice/index.html');
const source=path.resolve(root,'dist/explore/atlas-explore.html');
const out=path.resolve(root,'dist/city-origin-connection');
const sandboxed=makeNativeDocument(readFileSync(source,'utf8'));
const built=await build({
  entryPoints:[visual],bundle:true,minify:true,format:'iife',write:false,
  plugins:[{name:'private-city-boundary',setup(ctx){
    ctx.onLoad({filter:/[/\\]city-slice[/\\]visual\.mjs$/},args=>{
      if(path.resolve(args.path)!==visual)return;
      return {contents:wireCityVisual(readFileSync(visual,'utf8')),loader:'js',resolveDir:path.dirname(visual)};
    });
  }}],
});
const city=makeCityDocument(readFileSync(entry,'utf8'),built.outputFiles[0].text);
if(!city.includes('data-city-open'))throw Error('Private connection not generated');
mkdirSync(out,{recursive:true});
writeFileSync(path.join(out,'index.html'),city);
writeFileSync(path.join(out,'native-explore.html'),sandboxed);
const digest=s=>createHash('sha256').update(s).digest('hex');
console.log(JSON.stringify({pairedFiles:true,
  city:{sha256:digest(city),bytes:Buffer.byteLength(city)},
  native:{sha256:digest(sandboxed),bytes:Buffer.byteLength(sandboxed)}}));
