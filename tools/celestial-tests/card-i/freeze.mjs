import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { evidence, hash } from './runner.mjs';

const entry = `
import { mountArgosI } from './src/celestial-observers/card-i/index.js';
const point=document.getElementById('scene'), enter=document.getElementById('open');
function launch(){
  enter.hidden=true;
  mountArgosI(point,{onExit(){enter.hidden=false;enter.focus();}});
}
enter.addEventListener('click',launch);
launch();`;
const result=await build({stdin:{contents:entry,resolveDir:process.cwd()},target:'es2020',format:'iife',bundle:true,write:false,minify:true,legalComments:'none'});
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Argos I · 组件观测</title>
<style>html,body,#scene{height:100%;margin:0;background:#090c19}#open{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:15px 28px;background:#dfd4ec;color:#110e22;border:0;border-radius:28px;cursor:pointer;font-size:16px}</style>
<body><div id="scene"></div><button id="open">重新观测 Argos I</button><script>${result.outputFiles[0].text}</script></body></html>\n`;
await writeFile(resolve(evidence,'argos-i.html'),html);
console.log('Argos I standalone component',hash(html));
