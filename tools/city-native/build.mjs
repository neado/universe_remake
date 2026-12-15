import { buildSync } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { prepareNativeCopy, inlineCityModule } from './boundary.mjs';

const root=resolve(import.meta.dirname,'../..');
const out=resolve(root,'dist/city-native');
const asset=resolve(root,'dist/explore/atlas-explore.html');
const origin=resolve(root,'tools/city-slice/index.html');
const entry=resolve(root,'tools/city-slice/visual.mjs');
const native=prepareNativeCopy(readFileSync(asset,'utf8'));
const stamp=createHash('sha256').update(native).digest('hex');
const city=buildSync({entryPoints:[entry],bundle:true,minify:true,format:'iife',write:false}).outputFiles[0].text;
const html=readFileSync(origin,'utf8');
const shell=`<section id="city-native-bridge" data-native-sha="${stamp}" aria-label="原生环轨交接">
  <button data-native-open hidden>打开原生环轨选择</button>
  <div data-native-shell hidden role="region" aria-label="隔离探索会话">
    <header><button data-native-back>返回前厅</button>
    <span data-native-status role="status">准备原生探索</span></header>
    <div data-native-slot></div>
  </div>
</section>
<style>
#city-native-bridge{background:none;border:0;left:auto;right:0;top:0;padding:0;z-index:5;max-width:none}
[data-native-open]{position:fixed;right:16px;top:17vh;max-width:calc(100vw - 32px);background:#e2ca9b;color:#14232a;border-color:#e2ca9b}
[data-native-shell]{position:fixed;inset:0;background:#122029;display:grid;grid-template-rows:auto minmax(0,1fr)}
[data-native-shell][hidden],[data-native-open][hidden]{display:none}
[data-native-shell] header{display:flex;align-items:center;gap:.65rem;padding:.48rem .78rem;font-size:.87rem;line-height:1.45}
[data-native-back]{flex:0 0 auto}
[data-native-slot] iframe{display:block;width:100%;height:100%;border:0}
</style>`;
const page=inlineCityModule(html,shell,city);
if(!page.includes('data-native-sha='))throw Error('city shell template changed');
mkdirSync(out,{recursive:true});
writeFileSync(resolve(out,'index.html'),page);
writeFileSync(resolve(out,'native-frame.html'),native);
process.stdout.write(JSON.stringify({status:'PASS',nativeSHA256:stamp,bytes:Buffer.byteLength(native),cityBytes:Buffer.byteLength(page)})+'\n');
