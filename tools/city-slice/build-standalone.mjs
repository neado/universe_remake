import { buildSync } from 'esbuild';
import { readFileSync,writeFileSync } from 'node:fs';
import { resolve,dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const out=process.argv[2];
if(!out||!out.endsWith('.html'))throw Error('Provide one output .html path');
const input=readFileSync(resolve(here,'index.html'),'utf8');
const js=buildSync({entryPoints:[resolve(here,'visual.mjs')],bundle:true,format:'iife',minify:true,write:false}).outputFiles[0].text;
const entry='<script type="module" src="./visual.mjs"></script>';
if(input.split(entry).length!==2||/<\/script/iu.test(js))throw Error('Unexpected city inline script');
const html=input.replace(/<script type="importmap">[^<]*<\/script>/u,'')
  .replace(entry,()=>'<script>'+js+'</script>');
writeFileSync(out,html);
