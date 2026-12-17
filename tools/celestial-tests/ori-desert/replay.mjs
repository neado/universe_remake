// All game state changes below come from visible player inputs. Public API/dataset reads only.
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const file=resolve(process.argv[2]),out=resolve(process.argv[3]);
mkdirSync(join(out,'frames'),{recursive:true});
const br=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,
args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const pg=await br.newPage({viewport:{width:1120,height:720},deviceScaleFactor:1,locale:'zh-CN'});
pg.setDefaultTimeout(120000);
const route='deep-approach:ori-desert',notes=[],errors=[],hud=pg.locator('[data-native-flight]');
const btn=k=>pg.locator('[data-native-flight-action="'+k+'"]');
const guide=id=>pg.locator('.colony-item[data-body-id="'+id+'"] strong');
pg.on('pageerror',e=>errors.push(e.message));pg.on('console',m=>{if(/Shader Error|Error compiling|Native flight effect failed/.test(m.text())) errors.push(m.text());});
async function state(label){const v=await pg.evaluate(()=>{
 const a=window.__ATLAS_EXPLORE__,st=a.getStatus(),h=document.querySelector('[data-native-flight]'),focus=document.activeElement;
 return {system:st.systemId,id:st.wonderDiveBodyId,dive:st.wonderDiveActive,camera:st.cameraMode,
 pos:a.getFlightVector().position,route:h.dataset.route,hudHidden:h.hidden,readout:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,
 held:h.dataset.held,phase:h.dataset.phase,pose:h.dataset.heldCamera,focus:focus?.dataset.nativeFlightAction||focus?.tagName};
 });notes.push({label,...v});writeFileSync(join(out,'route-log.json'),JSON.stringify({notes,errors},null,2));console.log(label,JSON.stringify(v));return v;}
async function frames(n){await pg.evaluate(n=>new Promise(r=>{function f(){--n?requestAnimationFrame(f):r();}requestAnimationFrame(f);}),n);}
const photo=async f=>{await pg.screenshot({path:join(out,'frames',f+'.png'),animations:'disabled',timeout:120000});};
async function openGuide(id){if(!await guide(id).isVisible())await pg.keyboard.press('g');await guide(id).waitFor({state:'visible'});await guide(id).scrollIntoViewIfNeeded();}
async function target(id){await guide(id).click();await pg.waitForFunction(expected=>{const st=window.__ATLAS_EXPLORE__.getStatus();return st.wonderDiveActive&&st.wonderDiveBodyId===expected;},id);if(await guide(id).isVisible())await pg.keyboard.press('g');}
async function seek(percent){const slider=btn('scrub'),r=await slider.boundingBox();assert.ok(r);await pg.mouse.click(r.x+8+(r.width-16)*percent/98,r.y+r.height/2);await frames(5);}
async function mode(n){await pg.waitForFunction(expected=>document.querySelector('[data-native-flight]').dataset.mode===String(expected),n);}
try {
 await pg.goto(pathToFileURL(file).href+'?system=ancient-gate',{waitUntil:'domcontentloaded'});
 await pg.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus()?.systemId==='ancient-gate');await state('stock-system');
 await openGuide('ori-desert');await photo('01-guide');await target('ori-desert');await btn('launch').waitFor({state:'visible'});const ent=await state('entry');assert.equal(ent.route,route);await photo('02-tour-entry');
 await pg.keyboard.press('g');await mode(0);assert.equal((await state('G-open')).focus,'compare');
 await seek(22);const pre=await state('22-covered');await photo('03-cover-forward');await frames(3);
 await pg.screenshot({path:join(out,'noise.png')});await btn('compare').click();await mode(1);await frames(4);const post=await state('22-exposed');assert.equal(pre.pose,post.pose);assert.equal(pre.phase,post.phase);assert.ok(pre.readout.meanMantlePctR>post.readout.meanMantlePctR);await photo('04-rock-forward');
 await btn('compare').click();await mode(0);await frames(3);assert.deepEqual((await state('22-return-cover')).readout,pre.readout);await pg.screenshot({path:join(out,'undo.png')});
 await seek(49);await state('49-covered');await photo('05-cover-limb');await btn('compare').click();await mode(1);await frames(3);await state('49-exposed');await photo('06-rock-limb');
 await seek(77);await frames(3);await state('77-exposed');await photo('07-rock-departure');
 await btn('launch').click();assert.equal((await state('closed-by-button')).readout,null);
 await pg.keyboard.press('g');await mode(0);const re=await state('G-reopen-reset');assert.equal(re.focus,'compare');assert.deepEqual(re.readout,pre.readout);
 await btn('exit').click();await frames(2);const ex=await state('return-to-flight');assert.equal(ex.dive,false);assert.equal(ex.camera,'chase');assert.equal(ex.focus,'CANVAS');
 await pg.keyboard.down('w');try{await pg.waitForFunction(start=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((p,i)=>p-start[i]))>.4,ex.pos,{timeout:60000});}finally{await pg.keyboard.up('w');}
 await state('W-manual-flight');await photo('08-resumed-flight');
 await openGuide('ori-moon');await target('ori-moon');await frames(3);const neighbor=await state('neighbor');assert.equal(neighbor.id,'ori-moon');assert.notEqual(neighbor.route,route);assert.equal(neighbor.readout,null);await photo('09-neighbor');
 await pg.keyboard.press('Escape');await frames(2);assert.equal((await state('neighbor-exit')).dive,false);
 await openGuide('ori-desert');await target('ori-desert');await btn('launch').waitFor({state:'visible'});await btn('launch').click();await mode(0);assert.equal((await state('fresh-entry-reset')).focus,'compare');await pg.keyboard.press('Escape');await frames(2);
 const end=await state('Escape-returns');assert.equal(end.dive,false);assert.equal(end.focus,'CANVAS');assert.deepEqual(errors,[]);console.log('Native path replay complete');
} catch(error){console.error(error);await state('diagnostic').catch(()=>{});await pg.screenshot({path:join(out,'failure.png'),timeout:20000}).catch(()=>{});throw error;}
finally{await br.close();}
