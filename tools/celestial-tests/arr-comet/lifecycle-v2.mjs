import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(process.env.ATLAS_BROWSER_DEPS?resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'):import.meta.url);
const sp=require('@sparticuz/chromium'),{chromium}=require('playwright');
const b=await chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROME_BIN||await sp.executablePath(),args:[...sp.args.filter(a=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(a)),'--enable-unsafe-swiftshader']});
try {
 const p=await b.newPage({viewport:{width:1200,height:760}});p.setDefaultTimeout(90000);
 const url=pathToFileURL(resolve(process.argv[2]));url.search='system=arrakis-dune&quality=perf';
 await p.goto(url.href,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:90000});
 const act=k=>p.locator('[data-native-flight-action="'+k+'"]'), shell=p.locator('[data-native-flight]');
 const read=()=>shell.evaluate(h=>({route:h.dataset.route,mode:h.dataset.mode,hidden:h.hidden,focus:document.activeElement?.dataset.nativeFlightAction||document.activeElement?.id,state:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null}));
 const flight=()=>p.evaluate(()=>({vector:window.__ATLAS_EXPLORE__.getFlightVector(),active:window.__ATLAS_EXPLORE__.getStatus().activeDiveActive}));
 const guide=async id=>{const choice=p.locator('button.colony-item[data-body-id="'+id+'"] strong');if(!await choice.isVisible()) await p.keyboard.press('g');await choice.click({timeout:15000});await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,id);};
 const rec={};await guide('arr-comet');await act('launch').click();await act('compare').click();
 rec.later=await read();assert.equal(rec.later.mode,'1');
 await p.keyboard.press('g');await act('compare').waitFor({state:'hidden'});rec.closed=await read();assert.equal(rec.closed.focus,'launch');assert.equal(rec.closed.mode,'0');assert.equal(rec.closed.state.openStrips,8);
 await p.keyboard.press('g');await act('compare').waitFor();rec.reset=await read();assert.equal(rec.reset.mode,'0');assert.equal(rec.reset.focus,'compare');
 await act('exit').click();await shell.waitFor({state:'hidden'});rec.buttonExit=await read();assert.equal(rec.buttonExit.focus,'explore-canvas');
 // The scripted exit eases for 1.25 simulated seconds. Wait for native frames, not just a wall timeout.
 await p.evaluate(()=>new Promise(r=>{let count=0;const tick=()=>{if(++count>=115)r();else requestAnimationFrame(tick);};requestAnimationFrame(tick);}));
 rec.manualIdle=await flight();assert.equal(rec.manualIdle.active,false);
 const mag=v=>Math.hypot(...v);
 await p.keyboard.down('w');
 try{
  await p.waitForFunction(()=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().velocity)>0.9,null,{polling:'raf',timeout:30000});
  rec.manualHeld=await flight();assert(mag(rec.manualHeld.vector.velocity)>mag(rec.manualIdle.vector.velocity)+.5);
 }finally{await p.keyboard.up('w');}
 await guide('arr-gas');rec.neighbor=await read();assert.equal(rec.neighbor.route,'');assert.equal(rec.neighbor.state,null);
 await writeFile(process.argv[3]+'.partial',JSON.stringify(rec,null,2));console.log(JSON.stringify({stage:'neighbor',idle:rec.manualIdle,held:rec.manualHeld}));
 await p.keyboard.press('Escape');await guide('arr-comet');await act('launch').click();rec.back=await read();
 assert.equal(rec.back.route,'deep-approach:arr-comet');assert.equal(rec.back.mode,'0');assert.equal(rec.back.focus,'compare');
 await writeFile(process.argv[3],JSON.stringify(rec,null,2)+'\n');
 console.log(JSON.stringify({reset:rec.reset.mode,exit:rec.buttonExit.focus,idle:rec.manualIdle.vector.velocity,steering:rec.manualHeld.vector.velocity,back:rec.back.route}));
}finally{await b.close();}
