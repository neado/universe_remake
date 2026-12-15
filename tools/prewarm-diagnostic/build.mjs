import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const mode=process.argv[2];
if(!['query','prepare'].includes(mode))throw Error('Specify query or prepare');
const root=resolve(import.meta.dirname,'../..');
const out=resolve(root,'dist/prewarm-diagnostic');
const input=resolve(root,'dist/explore/atlas-explore.html');
const actual=await readFile(input,'utf8');
const assets=actual.match(/<script id="atlas-inline-assets" type="application\/json">([^<]+)<\/script>/)?.[1];
if(!assets || !JSON.parse(assets).colonyComplexUrl)throw Error('Build the real Explore entry first');
await mkdir(out,{recursive:true});
await writeFile(resolve(out,'assets.json'),assets);
const entry=resolve(import.meta.dirname,mode==='query'?'measure.mjs':'prepare.mjs');
const b=await build({absWorkingDir:root,entryPoints:[entry],bundle:true,format:'esm',minify:true,write:false});
for(const variant of ['before','after']){
  const page=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;background:#000">
<output style="position:absolute;color:#fff;background:#182532"></output>
<canvas style="width:100%;height:auto"></canvas><script type="module" src="/${variant}.js"></script>`;
  await writeFile(resolve(out,variant+'.html'),page);
  await writeFile(resolve(out,variant+'.js'),b.outputFiles[0].contents);
}
await copyFile(resolve(import.meta.dirname,'pages',mode==='query'?'index.html':'prewarm.html'),resolve(out,'index.html'));
for(const name of ['package.json','server.cjs']) await copyFile(resolve(import.meta.dirname,'pages',name),resolve(out,name));
const manifest={mode,assets:createHash('sha256').update(assets).digest('hex'),
  bundle:createHash('sha256').update(b.outputFiles[0].contents).digest('hex')};
await writeFile(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));
console.log(manifest);
