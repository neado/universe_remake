import { createRequire } from 'node:module';
import { writeFile,mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const esbuild=createRequire(import.meta.url)('esbuild');
if(esbuild.version!=='0.24.2') throw Error('Pinned esbuild 0.24.2 required');
const {outputFiles:[bundle]}=await esbuild.build({stdin:{contents:`
import { mountObserver, target } from './src/celestial-observers/card-ii/index.js';
const start = document.querySelector('#start');
start.addEventListener('click',()=>{
  const instance = mountObserver(document.body, {id:target.id,route:target.route,onExit:({reason})=>{
    start.textContent='重新进入观测 · Argos II';
    start.dataset.closed=reason;
  }});
});
`,resolveDir:process.cwd()},bundle:true,minify:true,format:'iife',legalComments:'none',target:'es2020',write:false});
const html='<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Argos II · 环影测光 | 组件渲染</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#090e1a}button{padding:14px 26px;color:#ffe2a4;background:#191f30;border:1px solid #8d7957;border-radius:8px;cursor:pointer;font:16px sans-serif}</style><body><button id="start" type="button">进入观测 · Argos II</button><script>'+bundle.text+'</script></body></html>\n';
const out=process.env.CARD_OUTPUT;
if(!out) throw Error('Choose an isolated build destination with CARD_OUTPUT');
await mkdir(out,{recursive:true});await writeFile(join(out,'argos-ii.html'),html);
