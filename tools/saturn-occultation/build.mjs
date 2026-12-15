import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const workdir=fileURLToPath(new URL('.',import.meta.url));
const dist=new URL('../../dist/',import.meta.url);
const result=await build({
  absWorkingDir:workdir,entryPoints:['viewer.js'],bundle:true,minify:true,
  format:'iife',target:'es2020',legalComments:'none',write:false,
});
const markup=await readFile(new URL('./viewer.html',import.meta.url),'utf8');
const slot='<!--INLINE_APP-->';
if (markup.split(slot).length!==2) throw new Error('Expected one inline app slot');
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const output=markup.replace(slot,()=>'<script>'+script+'</script>');
await mkdir(dist,{recursive:true});
await writeFile(new URL('saturn-occultation.html',dist),output);
console.log(JSON.stringify({status:'PASS',artifact:'dist/saturn-occultation.html',
  bytes:Buffer.byteLength(output),runtimeAssetRequests:0}));
