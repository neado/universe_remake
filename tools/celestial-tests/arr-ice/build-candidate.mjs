// The official Explore builder is unmodified except for this target registry
// overlay. The generated script lives in ignored dist/, never a shared source dir.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {wireLocal} from './wire-local.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const temp=resolve(root,'dist/arr-ice-build');mkdirSync(temp,{recursive:true});
const official=readFileSync(resolve(root,'tools/build-explore.mjs'),'utf8');
const needle="entryPoints: [resolve(root, 'src/explore/explore-app.js')]";
if(official.split(needle).length!==2)throw Error('Explore builder changed');
const registry=resolve(root,'src/explore/native-six-flight.js');
const modified=wireLocal(readFileSync(registry,'utf8'));
const derive=official.replace("'../src/explore/ring-biosphere-layout.js'","'../../src/explore/ring-biosphere-layout.js'")
 .replace("const root = resolve(import.meta.dirname || new URL('.', import.meta.url).pathname, '..');","const root = resolve(import.meta.dirname,'../..');")
 .replace(needle,`plugins:[{name:'arr-ice-registry',setup(build){build.onLoad({filter:/native-six-flight\\.js$/}, ({path})=>{if(path!==${JSON.stringify(registry)})throw Error('Unexpected registry');return {contents:${JSON.stringify(modified)},resolveDir:${JSON.stringify(dirname(registry))},loader:'js'};});}}],`+needle)
 .replace("import { buildSync } from 'esbuild';","import { build } from 'esbuild';").replaceAll('buildSync({','(await build({').replaceAll("}).outputFiles[0].text;","})).outputFiles[0].text;");
writeFileSync(resolve(temp,'explore.mjs'),derive);
for(const script of ['build-html.mjs','dist/arr-ice-build/explore.mjs']) {
 let r=spawnSync(process.execPath,[script],{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status??1);
}
