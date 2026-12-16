import {createRequire} from 'node:module';
import {writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const esbuild=createRequire(import.meta.url)('esbuild');
assert.equal(esbuild.version,'0.24.2');
const out='docs/celestial/bh-belt/evidence/bh-belt.html';
const result=await esbuild.build({
  stdin:{contents:`import {mountBhBelt} from './src/celestial-observers/bh-belt/index.js';
  const enter=document.querySelector('#enter');
  const host=document.querySelector('#root');
  enter.onclick=()=>{
    enter.hidden=true;
    mountBhBelt(host,{onExit:()=>{enter.hidden=false;enter.focus();}});
  };`,resolveDir:process.cwd(),sourcefile:'standalone.js'},
  target:'es2020',platform:'browser',charset:'utf8',write:false,bundle:true,format:'iife',
});
const html=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>洛希碎岩陨石带 · 独立观测组件</title>
<style>
body { margin:0; background:#060d17; display:grid; place-items:center; height:100dvh; }
#enter { position:absolute; border:1px solid #e2bc92; background:none; color:#fee3bf; padding:15px 25px; font-size:18px; cursor:pointer; }
</style>
<button type="button" id="enter">进入洛希碎岩陨石带</button><div id="root"></div>
<script>${result.outputFiles[0].text}</script></html>\n`;
if(process.argv.includes('--check')) assert.equal(await readFile(out,'utf8'),html);
else await writeFile(out,html);
console.log(createHash('sha256').update(html).digest('hex'),out);
