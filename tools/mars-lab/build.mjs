import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { build } from 'esbuild';
import { pack } from './bake.mjs';

const here = import.meta.dirname;
if (!process.argv[2]) throw Error('Pass an output HTML path');
const output = resolve(process.argv[2]);
const assets = resolve(here, '../../assets/gallery-mars');
const pure = process.argv.includes('--pure');
const cache = process.argv.find(arg=>arg.startsWith('--cache='))?.slice(8);
const manifest = pure ? null : JSON.parse(await readFile(resolve(assets,'sources.json'),'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function payload(file) {
  const bytes = await readFile(resolve(assets,file));
  if (hash(bytes) !== manifest.files[file].sha256) throw Error('Invalid data: '+file);
  return bytes.toString('base64');
}
let template = await readFile(resolve(here, 'index.html'), 'utf8');
if(pure) {
  template=template.replaceAll('火星地貌对照室','火星 · 程序地貌')
    .replace(/<nav [\s\S]*?<\/nav>/,'<div class="provenance">纯程序生成　/　4096 × 2048</div>')
    .replace(/<label>B 地形.*?<\/label>/,'<input type="hidden" id="source" value="2">')
    .replace(/<span><a href=.*?<\/span>/,'<span>地形与颜色均由固定种子生成　·　无观测图</span>');
}
const bundle = await build({
  entryPoints: [resolve(here,'app.js')], bundle:true, platform:'browser',
  define:{MARS_PURE:JSON.stringify(pure)},
  format:'iife', write:false, target:['es2020'], minify:true,
});
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const datasets = [
  ['viking','mars-viking-4096.jpg'], ['mola','mars-mola-5760.bin.gz'], ['hirise','ESP_018352_1805_MRGB.jpg']
];
const data = pure ? [] : await Promise.all(datasets.map(async ([id,file]) =>
  '<script type="application/octet-stream" id="'+id+'">'+await payload(file)+'</script>'));
const {report,bytes,cached}=await pack(cache);
data.unshift('<script type="application/octet-stream" id="terrain">'+bytes.toString('base64')+'</script>');
const start = '<script id="mars-app">';
const html = template.replace('<!-- MARS_LAB_APP -->', () => data.join('\n')+start+js+'</script>');
// Minified programs can legally contain replacement-string metacharacters.
const offset = html.indexOf(start) + start.length;
const embedded = html.slice(offset,html.indexOf('</script>',offset));
if (embedded !== js) throw Error('Damaged embedded script');
new Script(embedded);
await mkdir(dirname(output), { recursive:true });
await writeFile(output,html,'utf8');
console.log(JSON.stringify({output,bytes:Buffer.byteLength(html),sha256:hash(html),pure,cached,terrain:report}));
