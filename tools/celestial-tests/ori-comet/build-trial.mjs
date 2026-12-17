// Coordinator wiring is modeled only in esbuild's in-memory import graph.
// No shared source, branch or official dist file is patched. Require the stock bundle
// to be byte-identical before replacing its JS in a separate frozen trial product.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { resolve,dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const base=resolve(dirname(fileURLToPath(import.meta.url)),'../../..'), dst=resolve(process.argv[2]||'');
if (!process.argv[2] || dst.startsWith(base+'/dist'))throw Error('Supply a separate output folder, outside official dist.');
const rel='src/explore/native-six-flight.js', source=await readFile(resolve(base,rel),'utf8');
const mark='const targets = new Map([', line="  ['ori-comet', ['ancient-gate', orionComet, '旋喷尘壳间距对照', null]],";
if(source.split(mark).length!==2||source.includes("['ori-comet',"))throw Error('Registry changed; do not inject ambiguously');
const virtual="import { createNativeEffect as orionComet } from '../celestial-observers/ori-comet/native.mjs';\n"+source.replace(mark,mark+'\n'+line);
const cineRel='src/explore/cinematic-dives.js',cine=await readFile(resolve(base,cineRel),'utf8');
const hook='export function sampleBodyShowcase(spec, uRaw, ctx = {}) {';
if(cine.split(hook).length!==2)throw Error('Flyby dispatch changed');
const cineVirtual="import {cometFlight as orionCometFlight} from '../celestial-observers/ori-comet/camera.mjs';\n"+cine.replace(hook,hook+"\n  if(ctx.systemId==='ancient-gate' && spec?.id==='ori-comet') return orionCometFlight(spec,uRaw,ctx);");
for(const script of ['build-html.mjs','tools/build-explore.mjs'])execFileSync(process.execPath,[script],{cwd:base,stdio:'inherit'});
const opt={bundle:true,minify:true,format:'iife',write:false,logLevel:'silent',absWorkingDir:base};
const w=(await build({...opt,entryPoints:[resolve(base,'src/celestial-observers/kep-gas-moon/ice.mjs')]})).outputFiles[0].text;
const entry={...opt,entryPoints:[resolve(base,'src/explore/explore-app.js')],define:{__KEP_NATIVE_ICE_WORKER__:JSON.stringify(w)}};
const original=(await build(entry)).outputFiles[0].text, official=await readFile(resolve(base,'dist/explore/atlas-explore.html'),'utf8');
const tag='<script defer>'+original+'</script>';
if(official.split(tag).length!==2)throw Error('Official product differs from unmodified bundle');
const trial=(await build({...entry,plugins:[{name:'isolated-ori-comet-registry',setup(b){b.onLoad({filter:/cinematic-dives\.js$/},args=>args.path===resolve(base,cineRel)?{contents:cineVirtual,loader:'js',resolveDir:dirname(args.path)}:null);b.onLoad({filter:/[/\\]native-six-flight\.js$/},args=>{if(args.path!==resolve(base,rel))return null;return {contents:virtual,loader:'js',resolveDir:dirname(args.path)};});}}]})).outputFiles[0].text;
await mkdir(resolve(dst,'explore'),{recursive:true});
await copyFile(resolve(base,'dist/atlas-drift.html'),resolve(dst,'atlas-drift.html'));
await writeFile(resolve(dst,'explore/atlas-explore.html'),official.replace(tag,()=>'<script defer>'+trial+'</script>'));

