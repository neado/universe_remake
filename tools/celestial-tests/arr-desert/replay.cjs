// Usage: node replay.cjs /path/to/evidence /path/to/chromium
// Only genuine player inputs; all page.evaluate calls are read-only observations.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');const out=path.resolve(process.argv[2]),exe=process.argv[3];const raw=path.join(out,'frames');fs.mkdirSync(raw,{recursive:true});
const file=path.join(out,'products/explore/atlas-explore.html'),route='deep-approach:arr-desert';
const steps={},notes=[],issues=[];let page,browser;
const server=http.createServer((req,res)=>{if(!req.url.startsWith('/explore/atlas-explore.html')){res.writeHead(404);return res.end();}res.setHeader('Content-Type','text/html; charset=utf-8');fs.createReadStream(file).pipe(res);});
const stopServer=()=>new Promise(r=>server.close(r));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));try{
 browser=await chromium.launch({executablePath:exe,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--mute-audio']});
 page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'zh-CN'});page.setDefaultTimeout(60000);
 page.on('pageerror',err=>{issues.push(err.message);console.error('GAME ERROR:',err.message);});page.on('console',msg=>{if(msg.type()==='error'&&/shader|WebGLProgram|Native flight effect failed/i.test(msg.text())){issues.push(msg.text());console.error('RENDER ERROR:',msg.text());}});
 const status=()=>page.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,s=api.getStatus(),h=document.querySelector('[data-native-flight]'),f=document.activeElement;return {
 system:s.systemId,dive:s.wonderDiveActive,body:s.wonderDiveBodyId,camera:s.cameraMode,position:api.getFlightVector().position,velocity:api.getFlightVector().velocity,speed:s.speed,locked:s.lockedWonderId,warp:s.intraWarp,
 route:h?.dataset.route||'',hudVisible:!!h&&!h.hidden,held:h?.dataset.held,phase:Number(h?.dataset.phase),pose:h?.dataset.heldCamera?JSON.parse(h.dataset.heldCamera):null,
 readout:h?.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,focus:f?.dataset.nativeFlightAction||f?.id||f?.tagName};});
 const state=async k=>{steps[k]=await status();console.log(k,JSON.stringify(steps[k]));return steps[k];};
 const frame=async(name,caption)=>{await page.screenshot({path:path.join(raw,name+'.png'),timeout:90000});notes.push({file:'frames/'+name+'.png',caption});};
 const ctl=k=>page.locator('[data-native-flight-action="'+k+'"]');
 const key=k=>page.keyboard.press(k);
 const waitRead=i=>page.waitForFunction(i=>{const d=document.querySelector('[data-native-flight]')?.dataset.rendererState;if(!d)return false;const r=JSON.parse(d);return r.id==='arr-desert'&&r.drawnMode===i&&r.draws>0&&r.visible;},i,{timeout:90000});
 const guide=async id=>{let el=page.locator('.colony-item[data-body-id="'+id+'"] strong');if(!await el.isVisible()){await key('g');await page.locator('.colony-filter-pill').first().waitFor({state:'visible'});await page.locator('.colony-filter-pill').filter({hasText:'行星/卫星'}).click();}await el.waitFor({state:'visible'});return el;};
 const phase=async n=>{const input=ctl('scrub');await input.focus();await key('End');await key('Home');
  for(let i=0;i<Math.floor(n/10);i++)await key('PageUp'); // Chromium increments range by 10%, normally 10 steps
  let value=Number(await input.inputValue());for(let k=0;k<110&&value!==n;k++,value=Number(await input.inputValue()))await key(value>n?'ArrowLeft':'ArrowRight');
  await page.waitForFunction(n=>{const h=document.querySelector('[data-native-flight]');return h.dataset.held==='true'&&Math.abs(Number(h.dataset.phase)-n/100)<.0002;},n);
  let last=null,streak=0;for(let i=0;i<140;i++){const s=await status(),v=JSON.stringify(s.pose);if(s.pose&&last===v){if(++streak>=3)return s;}else streak=0;last=v;await page.waitForTimeout(250);}throw Error('Camera did not settle at '+n);};
 const exit=async()=>{await ctl('exit').click();await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);};
 await page.goto('http://127.0.0.1:'+server.address().port+'/explore/atlas-explore.html?system=arrakis-dune',{waitUntil:'domcontentloaded',timeout:100000});
 await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='arrakis-dune',null,{timeout:120000});const skip=page.locator('#btn-skip-opening');if(await skip.isVisible())await skip.click();
 const select=await guide('arr-desert');await state('entryGuide');await frame('01-guide','G 导览：在行星／卫星列表选择阿拉基斯大峡谷星。');
 await select.click();await ctl('launch').waitFor({state:'visible'});let s=await state('entered');assert(s.dive&&s.body==='arr-desert'&&s.route===route&&s.focus==='explore-canvas');
 await frame('02-arrival','正式抵近巡飞：主景观测尚未打开，保留原生星环。');await key('g');await state('openRequested');await waitRead(0);s=await state('opened');assert.equal(s.focus,'compare');
 await phase(36);await waitRead(0);await state('optical');await frame('03-canyon','同机位 A：天然色阶壁、风蚀台地与暗色峡谷底。');
 await ctl('compare').click();await waitRead(1);await state('contours');await frame('04-contours','同机位 B：切换 500 米等高线，色阶和线纹取自实际顶点高程。');
 await ctl('compare').click();await waitRead(0);await state('opticalReturn');await page.screenshot({path:path.join(out,'control-return.png')});
 await phase(70);await state('rim');await frame('05-rim','沿轨巡飞后段：另一侧台地、环平面与明暗交界。');
 await phase(90);await ctl('compare').click();await waitRead(1);await state('surveyArc');await frame('06-survey-arc','巡飞 90%：测高着色与星环处于同一三维场景。');
 await ctl('launch').click();assert.equal((await status()).readout,null);await key('g');await waitRead(0);s=await state('reset');assert.equal(s.readout.mode,0);assert.equal(s.focus,'compare');assert.equal(s.held,'false');
 await phase(14);await state('orbit');await frame('07-orbit','G 重开回到天然色；巡飞 14% 观察另一侧地貌。');
 await exit();s=await state('takeover');assert.equal(s.focus,'explore-canvas');assert.equal(s.dive,false);
 const start=s.position;await page.keyboard.down('w');await page.waitForTimeout(2850);await page.keyboard.up('w');s=await state('afterFlight');assert(Math.hypot(...s.position.map((v,i)=>v-start[i]))>.03,'W did not move ship');await frame('08-flight','返回飞行后按 W 推进；玩家已接管，不是巡飞镜头。');
 const re=await guide('arr-desert');await re.click();await ctl('launch').waitFor({state:'visible'});await ctl('launch').click();await waitRead(0);s=await state('reentered');assert.equal(s.readout.mode,0);await key('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);s=await state('escape');
 const neighbor=await guide('arr-lava');await neighbor.click();await ctl('launch').waitFor({state:'visible'});await key('g');
 await page.waitForFunction(()=>{const d=document.querySelector('[data-native-flight]')?.dataset.rendererState;return d&&JSON.parse(d).id==='arr-lava';});s=await state('neighbor');assert.equal(s.readout.id,'arr-lava');assert.notEqual(s.route,route);
 await frame('09-neighbor','相邻炽沙熔岩内星：显示它自己的熔池观测，不出现峡谷测高。');await exit();
 if(issues.length)throw Error('Renderer errors: '+issues.join(';'));console.log('CAPTURE COMPLETE');
 }catch(error){if(page){try{console.error('Failure status',JSON.stringify(await page.evaluate(()=>({hud:document.querySelector('[data-native-flight]')?.innerText,focus:document.activeElement?.outerHTML.slice(0,130),errors:document.querySelector('[data-native-flight]')?.dataset?.rendererState}))));}catch{}}throw error;}finally{fs.writeFileSync(path.join(out,'capture-log.json'),JSON.stringify({steps,frames:notes,issues},null,2)+'\n');await browser?.close();await stopServer();}})().catch(e=>{console.error(e);process.exitCode=1;});
