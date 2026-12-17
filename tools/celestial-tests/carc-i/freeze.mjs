import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash, out } from './lab.mjs';
const {build}=createRequire(import.meta.url)('esbuild');
const source='src/celestial-observers/carc-i';
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import { mountObserver } from './${source}/index.mjs';
  const host=document.querySelector('#host'), enter=document.querySelector('#open');
  let instance;
  function open(){
    enter.hidden=true;
    instance=mountObserver(host,{onExit:()=>{enter.hidden=false; enter.focus();}});
    window.readKeel=()=>instance.snapshot();
  }
  enter.addEventListener('click',open);open();
`},bundle:true,minify:true,format:'iife',target:'es2020',legalComments:'none',write:false});
const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Keel I · 近轨光学站 / 组件渲染</title>'+
  '<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+
  'html,body,#host{width:100%;height:100%;margin:0;background:#06121c;color:white}'+
  '#open{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);padding:1em 2em;background:#163546;color:white;border:1px solid #abd;font-size:17px}'+
  '</style><body><button id="open" type="button">再次进入 Keel I</button><div id="host"></div><script>'+
  bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body></html>\n';
await mkdir(out,{recursive:true});
await writeFile(resolve(out,'frozen.html'),html);
console.log(hash(await readFile(resolve(out,'frozen.html'))),' frozen.html');
