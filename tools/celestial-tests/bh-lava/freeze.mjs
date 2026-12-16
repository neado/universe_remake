import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const { buildSync } = createRequire(import.meta.url)('esbuild');
const js = buildSync({
  entryPoints: ['src/celestial-observers/bh-lava/index.mjs'], format:'iife',
  globalName:'Lava', bundle:true, minify:true, write:false,
}).outputFiles[0].text;

const html = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>BH-LAVA · 裂壳星观测组件</title>
<style>body{margin:0;background:#070b12;color:white}#host{height:100dvh}button{padding:12px;margin:20px}</style>
<button id="enter">进入观测 · BH-LAVA</button><div id="host" hidden></div>
<script>${js}
const host=document.getElementById('host'), enter=document.getElementById('enter');
let active;
enter.onclick=()=>{
  enter.hidden=true;host.hidden=false;
  active=Lava.mountObserver(host,{onExit(id){
    host.hidden=true;enter.hidden=false;enter.dataset.returned=id;enter.focus();
  }});
};
</script></html>\n`;
await writeFile(process.argv[2],html);
console.log(createHash('sha256').update(html).digest('hex'));
