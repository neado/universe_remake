import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
const fileSha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(resolve(process.env.ATLAS_BROWSER_DEPS,'package.json')),sp=require('@sparticuz/chromium'),pw=require('playwright-core');
const [dist,out]=process.argv.slice(2); await fs.mkdir(out,{recursive:true}); const errors=[];
const opts={headless:true,executablePath:await sp.executablePath(),args:[...sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x)),'--enable-unsafe-swiftshader']};
const file=pathToFileURL(resolve(dist,'explore/atlas-explore.html')).href+'?system=betelgeuse-supergiant';
const result={exploreSHA256:fileSha(resolve(dist,'explore/atlas-explore.html')),viewport:[1280,800],sample:'Two browser starts; both use a second visit to the same target without replacing the page. CPU/download cache state not controlled. Software GL.',runs:[],errors};
for(let cycle=0;cycle<2;cycle++){const browser=await pw.chromium.launch(opts);const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
p.setDefaultTimeout(45000); p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FILE_NOT_FOUND'))errors.push(m.text())});
await p.addInitScript(()=>{let n=0,t=0;window.sensor={d:[],last:{},loss:0};const m=window.sensor;const step=s=>{if(t)m.d.push(s-t);t=s;n++;requestAnimationFrame(step)};requestAnimationFrame(step);document.addEventListener('webglcontextlost',()=>m.loss++,true);const mark=(k)=>{const s=performance.now();m.last[k]=[s];requestAnimationFrame(()=>requestAnimationFrame(()=>m.last[k].push(performance.now()-s)))};document.addEventListener('click',e=>{if(e.target.closest('button[data-body-id="bet-hotjup"]'))mark('entry');if(e.target.closest('[data-native-flight-action="compare"]'))mark('compare')},true);document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='g')mark('g')},true);});
await p.goto(file,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000});
const ctrl=k=>p.locator('[data-native-flight-action="'+k+'"]');
const dt=k=>p.evaluate(async k=>{for(let i=0;i<20&&!Number.isFinite(window.sensor.last[k]?.[1]);i++)await new Promise(requestAnimationFrame);return window.sensor.last[k]?.[1]??null},k);
const sample=async()=>p.evaluate(async()=>{const d=window.sensor.d,start=d.length;const t=performance.now(); while(performance.now()-t<5000||d.length-start<14)await new Promise(requestAnimationFrame);const v=d.slice(start);const s=[...v].sort((a,b)=>a-b);const pct=x=>s[Math.ceil(x*s.length)-1];return {ms:v.map(x=>+x.toFixed(1)),n:v.length,p50:pct(.5),p95:pct(.95),max:s.at(-1),over100:v.filter(i=>i>100).length,over250:v.filter(i=>i>250).length}});
for(const temp of ['cold-entry','warm-reentry']){
await p.keyboard.press('g');await p.locator('button[data-body-id="bet-hotjup"] strong').click();await ctrl('launch').waitFor(); const row={cycle,temp,entry2RafMs:await dt('entry')};row.entryState=await p.locator('[data-native-flight]').getAttribute('data-renderer-state');row.flightClosed=await sample();
await p.keyboard.press('g');await ctrl('compare').waitFor();row.g2RafMs=await dt('g');row.flightMeasured=await sample();
const s=ctrl('scrub');await s.focus();await s.press('Home');for(let i=0;i<32;i++)await s.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('[data-native-flight]')?.dataset.phase==='0.32000');row.fixed=await sample();
row.switch2RafMs=[];for(let i=0;i<3;i++){await ctrl('compare').click({force:true});row.switch2RafMs.push(await dt('compare'));}
row.webglLoss=await p.evaluate(()=>sensor.loss);await p.keyboard.press('Escape');await ctrl('compare').waitFor({state:'hidden'});row.focus=await p.evaluate(()=>document.activeElement.id);result.runs.push(row);await fs.writeFile(out+'/timings.json',JSON.stringify(result,null,2));console.log(cycle,temp,'entry',row.entry2RafMs,'g',row.g2RafMs,'flight/fixed p95',row.flightMeasured.p95,row.fixed.p95);
}
await browser.close();}
