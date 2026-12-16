import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';

const out=resolve(process.env.ARGOS_OUT || 'docs/celestial/card-iii/evidence');
const bundle=await build({stdin:{contents:`
  import {mountObserver} from './src/celestial-observers/card-iii/index.mjs';
  const start=document.querySelector('#start'), host=document.querySelector('#mount');
  start.onclick=()=>{
    start.hidden=true;
    mountObserver(host,{onExit(){start.hidden=false;start.focus();}});
  }
  start.click();
`,resolveDir:process.cwd()},bundle:true,write:false,legalComments:'none',target:'es2020',minify:true});
await mkdir(out,{recursive:true});
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Argos III · 组件渲染 / 非原生集成</title>
<style>html,body,#mount{background:#020615;color:#efefef;height:100%;margin:0}
#start{position:absolute;inset:0;margin:auto;width:max-content;height:max-content;padding:14px 20px;
border:1px solid #e8c288;color:#ecd19a;background:#10192c;font-size:16px;border-radius:5px}</style>
<button type="button" id="start">重新观测 Argos III</button><div id="mount"></div>
<script>${bundle.outputFiles[0].text}</script></html>\n`;
await writeFile(join(out,'frozen.html'),html);
