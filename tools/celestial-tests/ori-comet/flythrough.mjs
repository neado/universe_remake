// Record the real browser compositor (NOT a slide show or a montage).
// Frame timestamps come from Chrome. No cuts, camera writes, or post colour.
// Requires system ffmpeg with H.264. The two positional arguments are the
// frozen Explore product and a private, empty output directory.
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
import {join,resolve} from 'node:path';import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright'),product=resolve(process.argv[2]),out=resolve(process.argv[3]),frames=join(out,'compositor');await mkdir(frames,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 const page=await b.newPage({viewport:{width:1060,height:696},deviceScaleFactor:1,locale:'zh-CN'});page.setDefaultTimeout(120000);
 await page.goto(pathToFileURL(product).href+'?system=ancient-gate',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='ancient-gate');
 await page.keyboard.press('g');await page.locator('.colony-filter-pill').filter({hasText:'全部'}).click();
 await page.locator('.colony-item[data-body-id="ori-comet"] strong').click();
 const button=k=>page.locator('[data-native-flight-action="'+k+'"]');await button('launch').waitFor();await page.keyboard.press('g');await button('compare').waitFor();
 const scrub=button('scrub');const bx=await scrub.boundingBox();await page.mouse.click(bx.x+Math.round(bx.width*.14),bx.y+bx.height/2);await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.held==='true');await page.mouse.click(bx.x+8,bx.y+bx.height/2);
 const hud=page.locator('[data-native-flight]');await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.held==='true');
 const get=()=>hud.evaluate(h=>({route:h.dataset.route,phase:h.dataset.phase,held:h.dataset.held,reading:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,active:window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive}));
 const baseline=await get();assert.equal(baseline.route,'deep-approach:ori-comet');assert.equal(baseline.reading.mode,0);
 const session=await page.context().newCDPSession(page),list=[],writes=[],telemetry=[];
 session.on('Page.screencastFrame',ev=>{const name='p'+String(list.length).padStart(5,'0')+'.jpg';
   list.push({name,t:ev.metadata.timestamp});writes.push(writeFile(join(frames,name),Buffer.from(ev.data,'base64')));session.send('Page.screencastFrameAck',{sessionId:ev.sessionId}).catch(()=>{});});
 await session.send('Page.startScreencast',{format:'jpeg',quality:89,maxWidth:1060,maxHeight:696,everyNthFrame:1});
 await button('hold').click(); // single native click resumes; no other input during the recorded pass
 const start=Date.now();let latest=baseline;
 while(Date.now()-start<360000){await page.waitForTimeout(550);latest=await get();telemetry.push({ms:Date.now()-start,...latest});
 if(!latest.active||Number(latest.phase)>=.96)break;}
 await session.send('Page.stopScreencast');await Promise.all(writes);assert(telemetry.some(t=>Number(t.phase)>.88));assert(list.length>30);
 const manifest=[];for(let i=0;i<list.length;i++){manifest.push("file '"+list[i].name+"'");if(i+1<list.length)manifest.push('duration '+Math.max(.001,list[i+1].t-list[i].t).toFixed(6));}
 await writeFile(join(frames,'frames.txt'),manifest.join('\n')+'\n');
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','1','-i',join(frames,'frames.txt'),'-fps_mode','vfr','-vf','setsar=1','-c:v','libx264','-threads','2','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',join(out,'flythrough.mp4')],{stdio:'inherit'});
 const sha=p=>readFile(p).then(x=>createHash('sha256').update(x).digest('hex'));
 await writeFile(join(out,'capture.json'),JSON.stringify({route:baseline.route,source:'CDP Page.screencastFrame (Chrome compositor), original presentation timestamps, uninterrupted, audio absent',action:'Player resumes from native G / scrub start. No seek or subsequent input during the recording.',dimensions:[1060,696],productSha:await sha(product),videoSha:await sha(join(out,'flythrough.mp4')),firstFrameTimestamp:list[0].t,lastFrameTimestamp:list.at(-1).t,frameCount:list.length,baseline,telemetry},null,2));
 console.log('RECORDED',list.length,'compositor frames',latest.phase);
}finally{await b.close();}
