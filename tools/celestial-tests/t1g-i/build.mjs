import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,'../../..');
const require=process.env.GLACIES_NODE_PATH ? createRequire(resolve(process.env.GLACIES_NODE_PATH,'package.json')) : createRequire(import.meta.url);
const {build,version}=require('esbuild');
if(version!=='0.24.2')throw Error('Use esbuild 0.24.2 (repo lockfile)');
const out=resolve(process.argv[2]??'/tmp/glacies-build.html');
const paths=resolve(root,'src/celestial-observers/t1g-i');
const worker=await build({
  entryPoints:[resolve(paths,'ice-worker.mjs')],write:false,bundle:true,minify:true,target:'es2020',
  charset:'utf8',format:'iife',legalComments:'none',
});
const module=await build({
  define:{__GLACIES_WORKER__:JSON.stringify(worker.outputFiles[0].text),'import.meta.url':'location.href'},
  entryPoints:[resolve(here,'preview.mjs')], write:false,
  bundle:true,minify:true, target:'es2020', charset:'utf8', format:'iife', legalComments:'none',
});
const [html, css]=await Promise.all([readFile(resolve(here,'preview.html'),'utf8'), readFile(resolve(paths,'glacies.css'),'utf8')]);
const product=html.replace('<!-- GLACIES_STYLE -->',()=>css)
  .replace('<!-- GLACIES_JS -->',()=>module.outputFiles[0].text);
await mkdir(dirname(out),{recursive:true});
await writeFile(out,product.replaceAll('\r\n','\n'),'utf8');
