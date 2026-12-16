import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

// Optional dev-tool dependency: Playwright with a working Chromium.
// For before/after measurements, supply a local copy of the baseline module.
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const input={
 html:await readFile(new URL('./component.html',import.meta.url),'utf8'),
 newSource:await readFile(new URL('../../../src/celestial-observers/proxima-c-i/index.mjs',import.meta.url),'utf8'),
 oldSource:process.argv[2]?await readFile(process.argv[2],'utf8'):null,
};
const exe=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
(async()=>{
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--no-sandbox','--disable-gpu','--no-zygote','--disable-background-networking']});
try{
 const page=await browser.newPage({viewport:{width:1180,height:980},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!=='https://boreas.test') return route.abort();
  if(u.pathname.endsWith('/component.html'))return route.fulfill({contentType:'text/html; charset=utf-8',body:input.html});
  if(u.pathname==='/src/celestial-observers/proxima-c-i/index.mjs')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:input.newSource});
  if(u.pathname==='/old.mjs'&&input.oldSource)return route.fulfill({contentType:'text/javascript; charset=utf-8',body:input.oldSource});
  if(u.pathname==='/new.mjs')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:input.newSource});
  return route.fulfill({status:404});
 });
 await page.goto('https://boreas.test/tools/celestial-tests/proxima-c-i/component.html');
 await page.getByRole('button',{name:'进入 Boreas 组件'}).click();
 await page.getByRole('img').waitFor();
 await page.getByRole('slider').press('ArrowRight');
 assert.equal(await page.locator('[data-angle]').textContent(),'65°');
 await page.getByRole('slider').focus();await page.keyboard.press('Escape');
 assert.equal(await page.getByRole('img').count(),0);
 const oldResult=input.oldSource?await page.evaluate(async()=>{
  const actual=await import('/old.mjs');
  const m=document.createElement('div'), opener=document.createElement('button'), elsewhere=document.createElement('button');
  opener.innerText='opener';elsewhere.innerText='other-route';document.body.append(opener,m,elsewhere);
  opener.focus();let exited=0;
  const observed=actual.mountBoreas(m,{returnFocus:opener,onExit:()=>exited++});
  elsewhere.focus();observed.dispose();const focus=document.activeElement===opener?'opener':document.activeElement===elsewhere?'elsewhere':'none';
  m.remove();opener.remove();elsewhere.remove();
  return {focus,exited};
 }):null;
 if(oldResult) assert.equal(oldResult.focus,'opener','baseline must reproduce focus steal before fixing');
 const fit=await page.evaluate(async()=>{
  const actual=await import('/new.mjs');
  const m=document.createElement('div'), opener=document.createElement('button'), elsewhere=document.createElement('button');
  opener.innerText='opener';elsewhere.innerText='other-route';document.body.append(opener,m,elsewhere);
  const context=CanvasRenderingContext2D.prototype, oldPut=context.putImageData;let puts=0;
  context.putImageData=function(...a){puts++;return oldPut.apply(this,a)};
  try{
   opener.focus();let exited=0;
   let h=actual.mountBoreas(m,{returnFocus:opener,onExit:()=>exited++});
   const shadow=h.element.shadowRoot;
   const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
   let prev=puts;await new Promise(r=>setTimeout(r,140));const idlePuts=puts-prev;
   shadow.querySelector('[data-mode=survey]').click();
   prev=puts;const slider=shadow.querySelector('input[type=range]');
   slider.value='109';slider.dispatchEvent(new Event('input',{bubbles:true}));
   const surveyPuts=puts-prev,changedValue=shadow.querySelector('[data-angle]').textContent;
   const animationCount=shadow.getAnimations?.().length??0;
   elsewhere.focus();h.dispose();h.dispose();const keptOther=document.activeElement===elsewhere, externalCalls=exited;
   h=actual.mountBoreas(m,{returnFocus:opener,onExit:()=>exited++});
   h.element.shadowRoot.querySelector('.exit').click();
   const clickedExit=document.activeElement===opener, explicitCalls=exited;
   h=actual.mountBoreas(m,{returnFocus:opener,onExit:()=>exited++});
   const nextSlider=h.element.shadowRoot.querySelector('input[type=range]');nextSlider.focus();
   nextSlider.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true,cancelable:true}));
   const escapeExit=document.activeElement===opener, escapeCalls=exited;
   h=actual.mountBoreas(m,{returnFocus:opener,onExit:()=>exited++});h.dispose();
   const restoreOnFocusedTeardown=document.activeElement===opener;
   return {reduced,idlePuts,surveyPuts,changedValue,animationCount,keptOther,externalCalls,clickedExit,explicitCalls,escapeExit,escapeCalls,restoreOnFocusedTeardown,closed:m.childElementCount===0};
  }finally{context.putImageData=oldPut;m.remove();opener.remove();elsewhere.remove()}
 });
 assert.deepEqual(fit,{reduced:true,idlePuts:0,surveyPuts:0,changedValue:'109°',animationCount:0,keptOther:true,externalCalls:0,clickedExit:true,explicitCalls:1,escapeExit:true,escapeCalls:2,restoreOnFocusedTeardown:true,closed:true});
 const perf=input.oldSource?await page.evaluate(async()=>{
  const mods=await Promise.all([import('/old.mjs'),import('/new.mjs')]);
  const cs=mods.map(()=>{const c=document.createElement('canvas'); c.width=1000; c.height=530; return c});
  const rs=mods.map((m,i)=>m.createBoreasRenderer(cs[i],document,{evidence:true}));
  const render=(i,p,mode,marks)=>rs[i](mods[i].geometry(p,mode),mode,marks);
  const duration=[{natural:[],survey:[]},{natural:[],survey:[]}];
  for(let alternation=0;alternation<4;alternation++){
   const mode=alternation<2?'natural':'survey';
   for(let n=0;n<40;n++){
    const phase=(n*29+14)%181;
    const pair=(n%2)?[0,1]:[1,0];
    for(const k of pair){
     const t=performance.now();render(k,phase,mode,n%3===0); const d=performance.now()-t;
     if(n>=8)duration[k][mode].push(d);
    }
   }
  }
  const stats=duration.map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>{
   v.sort((a,b)=>a-b);const percentile=p=>Number(v[Math.min(v.length-1,Math.ceil(v.length*p)-1)].toFixed(2));
   return [k,{n:v.length,p50:percentile(.5),p95:percentile(.95)}];
  })));
  // Compare rendered content as full PNG data URLs; labels and terrain marks included.
  const pairs=[[64,'natural',false],[0,'natural',false],[90,'natural',true],[150,'natural',false],[150,'survey',true],[88,'occultation',true],[107,'occultation',false],[180,'natural',false],[109,'survey',false],[24,'survey',true]];
  const identical=pairs.map(args=>{
   render(0,...args);render(1,...args);
   return cs[0].toDataURL()===cs[1].toDataURL();
  });
  return {stats,identical,count:identical.filter(Boolean).length};
 }):null;
 if(perf) assert.equal(perf.count,10,'pixel-identical browser states');
 assert.equal(errors.length,0);
 console.log(JSON.stringify({browser:browser.version(),oldResult,fit,perf,errors}));
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
