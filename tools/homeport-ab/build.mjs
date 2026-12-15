import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
const root=resolve(import.meta.dirname,'../..');
const out=resolve(root,'homeport-ab');
const baselinePath=process.argv[2]?resolve(process.argv[2]):resolve(root,'base/src/explore/orbital-port-city.js');
const source=resolve(root,'src/explore/orbital-port-city.js');
const [before,after,html]=await Promise.all([readFile(baselinePath),readFile(source),readFile(resolve(root,'dist/explore/atlas-explore.html'),'utf8')]);
const sha=b=>createHash('sha256').update(b).digest('hex');
const gitBlob=b=>sha(Buffer.concat([Buffer.from('blob '+b.length+'\x00'),b]));
const beforeSHA='05d4d1f36ed581a7b363303e8c1459ef263f3185fdfb65efd7acb8b21f86ca9e';
const afterSHA='2f7aa50117c02da4d76abccbd5e985d9055a673bb407eee92901a6add7699707';
if(gitBlob(before)!==beforeSHA || gitBlob(after)!==afterSHA)throw Error('Not the two pinned city sources');
const assets=html.match(/<script id="atlas-inline-assets" type="application\/json">([^<]+)<\/script>/)?.[1];
if(!assets || !JSON.parse(assets).colonyComplexUrl)throw Error('Run npm run build:explore before making the benchmark');
await mkdir(out,{recursive:true});
await writeFile(resolve(out,'assets.json'),assets);
const meta={before:beforeSHA,after:afterSHA,assets:sha(assets),bundles:{}};
for(const [variant,bytes] of [['before',before],['after',after]]){
  const result=await build({
    absWorkingDir:root,entryPoints:['tools/homeport-ab/measure.mjs'],bundle:true,minify:true,format:'esm',write:false,
    plugins:[{name:'replace-only-city-module',setup(b){b.onLoad({filter:/orbital-port-city\.js$/},args=>{
      if(args.path===source)return {contents:bytes.toString('utf8'),loader:'js',resolveDir:dirname(args.path)};
    });}}],
  });
  await writeFile(resolve(out,variant+'.js'),result.outputFiles[0].contents);
  await writeFile(resolve(out,variant+'.html'),`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<body style="margin:0;background:#000"><output style="position:absolute;color:#fff;background:#182532"></output>
<canvas style="width:100%;height:auto"></canvas><script type="module" src="/${variant}.js"></script>`);
  meta.bundles[variant]=sha(result.outputFiles[0].contents);
}
if(meta.bundles.before===meta.bundles.after)throw Error('Variants must differ');
await writeFile(resolve(out,'manifest.json'),JSON.stringify(meta,null,2));
for(const f of ['index.html','server.cjs','package.json'])await writeFile(resolve(out,f),await readFile(resolve(import.meta.dirname,f)));
console.log(meta);
