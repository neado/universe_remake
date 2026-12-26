// Run separately from the timing flight. Reading back the first real frame
// and operating the HUD both add work to the visible frame interval.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const [,,file,folder]=process.argv;
assert(file&&folder,'node tools/capture-earth-startup.cjs <html> <new-dir>');
const src=path.resolve(file), out=path.resolve(folder);
fs.mkdirSync(out,{recursive:false});
const report={src,started:new Date().toISOString(),viewport:{width:1280,height:720},
  hash:createHash('sha256').update(fs.readFileSync(src)).digest('hex'),
  executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  url:pathToFileURL(src).href+'#fly=entry',errors:[]};

function probe(){
  const p=window.startupProbe={frames:[],longTasks:[],draws:{},links:{},lost:0};
  const $=id=>document.getElementById(id);
  const now=()=>performance.now();
  const height=()=>Number($('flight-height')?.textContent)*($('flight-height-unit')?.textContent==='km'?1000:1);
  addEventListener('webglcontextlost',()=>p.lost++,true);
  addEventListener('DOMContentLoaded',()=>p.dom=now(),{once:true});
  new PerformanceObserver(list=>{
    for(const e of list.getEntries())p.longTasks.push([e.startTime,e.duration]);
  }).observe({type:'longtask',buffered:true});
  const shaders=new WeakMap(),programs=new WeakMap(),proto=WebGL2RenderingContext.prototype;
  let current;
  for(const name of ['shaderSource','attachShader','linkProgram','useProgram','drawElements']){
    const original=proto[name];
    proto[name]=function(...args){
      const result=original.apply(this,args);
      if(name==='shaderSource'){
        const label=args[1].match(/#define SHADER_NAME (EarthFlight|EarthBanks|EarthOrbit)\b/)?.[1];
        if(label)shaders.set(args[0],label);
      }
      if(name==='attachShader'&&shaders.has(args[1]))programs.set(args[0],shaders.get(args[1]));
      if(name==='linkProgram'&&programs.has(args[0]))p.links[programs.get(args[0])]??=now();
      if(name==='useProgram')current=programs.get(args[0]);
      if(name==='drawElements'&&current&&!p.draws[current])p.draws[current]={t:now(),h:height()};
      return result;
    };
  }
  const raf=window.requestAnimationFrame.bind(window);
  let stamp=-1;
  window.requestAnimationFrame=fn=>raf(ts=>{
    const r=fn(ts);
    if(ts===stamp||!$('boot-splash')?.classList.contains('ready')||!(p.draws.EarthOrbit||p.draws.EarthFlight))return r;
    stamp=ts;
    const t=now(),h=height();
    p.frames.push({t,h});
    if(!p.first){
      const canvas=$('scene'),copy=document.createElement('canvas');
      copy.width=canvas.width;
      copy.height=canvas.height;
      const ctx=copy.getContext('2d');
      ctx.drawImage(canvas,0,0);
      const a=ctx.getImageData(0,0,copy.width,copy.height).data;
      let lit=0,dark=0;
      for(let i=0;i<a.length;i+=16){
        const sum=a[i]+a[i+1]+a[i+2];
        if(sum>140)lit++;
        if(sum<45)dark++;
      }
      p.first={t,h,lit,dark,readback:now()};
      p.image=copy.toDataURL('image/png');
    }
    if((p.draws.EarthFlight&&p.draws.EarthBanks)||h<=32000)p.done=true;
    return r;
  });
}

(async()=>{
  let browser,page;
  try{
    browser=await chromium.launch({executablePath:report.executablePath,headless:true,
      args:['--use-angle=d3d11','--disable-crashpad','--disable-breakpad']});
    report.browser=browser.version();
    page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:1});
    page.on('pageerror',e=>report.errors.push(String(e)));
    page.on('crash',()=>report.errors.push('page crash'));
    page.on('console',m=>{
      if(m.type()==='error'||/context_lost|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,900));
    });
    await page.addInitScript(probe);
    await page.goto(report.url,{waitUntil:'domcontentloaded',timeout:90000});
    report.title=await page.title();
    assert.match(report.title,/ATLAS DRIFT/);
    const hold=page.locator('#route-hold');
    await page.waitForFunction(()=>window.startupProbe.first,null,{timeout:45000});
    const first=await page.evaluate(()=>window.startupProbe.first);
    assert(first.lit>1000&&first.dark>1000&&first.h>100000,'Missing space or illuminated planet');
    assert.equal(await page.locator('#hold-label').innerText(),'悬停');
    const click=async label=>{
      await hold.click({timeout:8000});
      await page.waitForFunction(x=>document.querySelector('#hold-label').textContent.trim()===x,label,{timeout:5000});
      return page.evaluate(()=>({time:performance.now(),altitude:document.querySelector('#flight-height').textContent}));
    };
    report.paused=await click('继续');
    report.resumed=await click('悬停');
    await page.waitForFunction(h=>document.querySelector('#flight-height').textContent!==h,report.paused.altitude,{timeout:10000});
    report.heightChanged=await page.evaluate(()=>performance.now());
    await page.waitForFunction(()=>window.startupProbe.done,null,{timeout:90000,polling:100});
  }catch(e){report.errors.push(String(e));}
  finally{
    try{
      if(page&&!page.isClosed()){
        const {image,...p}=await page.evaluate(()=>window.startupProbe);
        if(image)fs.writeFileSync(path.join(out,'first-space.png'),Buffer.from(image.split(',')[1],'base64'));
        Object.assign(report,p);
        const gaps=p.frames.slice(1).map((f,i)=>({h:f.h,dt:f.t-p.frames[i].t}));
        report.peak=gaps.sort((a,b)=>b.dt-a.dt)[0];
        report.readyMs=Math.max(p.draws.EarthFlight?.t||0,p.draws.EarthBanks?.t||0);
        if(!p.draws.EarthFlight||!p.draws.EarthBanks)report.errors.push('missing atmospheric draw at 32 km');
      }
    }catch(e){report.errors.push(String(e));}
    await browser?.close();
    report.ok=!!(report.heightChanged&&report.done&&!report.lost&&!report.errors.length);
    fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2));
    const {hash,ok,dom,first,links,draws,paused,resumed,heightChanged,peak,errors}=report;
    console.log(JSON.stringify({hash,ok,dom,first,links,draws,paused,resumed,heightChanged,peak,errors:errors.slice(0,2)}));
    if(!ok)process.exitCode=1;
  }
})();
