import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './launch.mjs';

const home=resolve(process.argv[2]||process.cwd()), out=resolve(process.argv[3]||'atlas-proof');
const {encodeAtlasReturn}=await import(pathToFileURL(resolve(home,'src/atlas-return.js')));
const compare=fileURLToPath(new URL('change.py',import.meta.url));
const facts={
 't1e-i':['trappist-1','trappist-1e','t1e-i','t1g-i'],
 't1g-i':['trappist-1','trappist-1g','t1g-i','t1e-i'],
 'sirius-2':['sirius','sirius-2',null,'sirius-3'],
 'sirius-3':['sirius','sirius-3',null,'sirius-2'],
 'sir3-i':['sirius','sirius-3','sir3-i','sir3-ii'],
 'sir3-ii':['sirius','sirius-3','sir3-ii','sir3-i'],
};
const ids=process.argv.length>4?process.argv.slice(4):Object.keys(facts);
function link(id){
 const [system,planet,moon]=facts[id];
 const params={view:'solar',scaleId:7,selectedSystemId:system,selectedSystemPlanet:planet,selectedMoon:moon,
  observation:{zoom:1},catalogOpen:true,timeScale:0};
 const u=pathToFileURL(resolve(home,'dist/atlas-drift.html'));
 u.searchParams.set('observer',id);u.hash='atlas='+encodeURIComponent(encodeAtlasReturn(params));return u.href;
}
const b=await launch(), problems=[];
try {
 for(const id of ids){
  const p=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  p.setDefaultTimeout(32000);
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  const panel=p.locator(`dialog[data-atlas6="${id}"]`);
  const trigger=p.locator(`[data-atlas-observation="${id}"]`);
  const pulse=()=>p.waitForTimeout(950);
  const root=resolve(out,id);await mkdir(root,{recursive:true});
  const shot=async(name)=>{const f=resolve(root,name+'.png');await p.screenshot({path:f,animations:'disabled'});return f;};
  async function navigate(which){
    await p.goto(link(which),{waitUntil:'domcontentloaded'});
    // Give the production Atlas Worker and WebGL launch time; the entry is the normal orbit key.
    await p.waitForTimeout(3500);
    await p.keyboard.press('Digit4');
    await p.locator(`[data-atlas-observation="${which}"]`).waitFor();
  }
  async function toggle(sel, desired){
    const e=panel.locator(sel);
    if((await e.getAttribute('aria-pressed'))!==String(desired))await e.click();
    assert.equal(await e.getAttribute('aria-pressed'),String(desired));
  }
  async function slider(sel,at){
    const e=panel.locator(sel);
    if(at==='Home'||at==='End')await e.press(at);
    else {
     const box=await e.boundingBox();
     await e.click({position:{x:8+(box.width-16)*at,y:box.height/2}});
    }
    return e.inputValue();
  }
  async function mode(v){await panel.locator(`[data-view="${v}"]`).click();}
  async function open(){
   await trigger.click();await panel.waitFor();
   if(id==='sir3-i')await panel.getByRole('button',{name:/进入近轨观测/}).click();
   if(id==='t1g-i')await panel.locator('canvas[data-ready=true]').waitFor({timeout:90000});
   if(id==='sirius-3')await panel.locator('[data-rendered="true"]').waitFor();
   if(id==='t1e-i')await panel.locator('[data-rendered^="{"]').waitFor({timeout:120000});
   if(id==='sir3-ii')await panel.locator('[data-render=ready][data-draws]').waitFor({timeout:120000});
   await pulse();
  }
  try {
   await navigate(id);await open();
   const initial=await panel.locator('[data-view][aria-pressed=true], [data-stop][aria-current=true]').allTextContents();
   const frames=[];
   for(let i=0;i<4;i++){
    let reader,apply,description;
    if(id==='t1e-i'){
     if(i===0)await mode('image');
     const longitude=await slider('[data-key=longitude]',[.16,.34,.57,.77][i]);
     await slider('[data-key=light]',.18);
     reader=async()=>{
      const longitude=Number(await panel.locator('[data-key=longitude]').inputValue());
      const light=Number(await panel.locator('[data-key=light]').inputValue());
      const engine = await panel.locator('canvas').getAttribute('data-engine');
      assert.equal(engine,'mesh','require live Eos relief mesh, not the image fallback');
      return panel.locator('[data-rendered^="{"]').evaluate(async(el,want)=>{
        const until=performance.now()+24000;
        do {
          const current=JSON.parse(el.dataset.rendered);
          if(current.longitude===want.longitude&&current.light===want.light) {
            return {longitude:current.longitude,light:current.light,view:current.view,zoom:current.zoom};
          }
          await new Promise(r=>setTimeout(r,80));
        }while(performance.now()<until);
        throw Error('Eos renderer did not present requested exact state');
      },{longitude,light});
     };
     apply=()=>slider('[data-key=light]',.64);
     description='同一经度 '+longitude+' 的地形照明对照';
    }else if(id==='t1g-i'){
     const st=[0,1,4,7][i];
     await panel.locator(`[data-stop="${st}"]`).click();
     await panel.locator('[data-mode=visible]').click();
     reader=()=>panel.locator('canvas[data-ready=true]').evaluate(c=>({pose:c.dataset.pose,channel:c.dataset.channel}));
     apply=()=>panel.locator('[data-mode=relief]').click();
     description='航段 '+(st+1)+' 的可见光和假色地势';
    }else if(id==='sirius-2'){
     const v=['disk','rift','storm','dawn'][i];await mode(v);
     await slider('input[aria-label="光向角"]',.18);
     reader=async()=>({v,light:await panel.locator('input[aria-label="光向角"]').inputValue()});
     apply=()=>slider('input[aria-label="光向角"]',.64);
     description=v+' 机位的固定光向对照';
    }else if(id==='sirius-3'){
     await mode('6');
     const root=panel.locator('.s3-root');
     await toggle('.ring-shadow',true);
     await panel.locator('.stage').focus();
     for(let j=0;j<i;j++)await p.keyboard.press('ArrowRight');
     await root.and(p.locator('[data-rendered=true][data-rendered-ring-shadow=true]')).waitFor();
     reader=()=>root.evaluate(e=>({pose:e.dataset.renderedPose,ring:e.dataset.renderedRingShadow}));
     apply=async()=>{await toggle('.ring-shadow',false);await root.and(p.locator('[data-rendered=true][data-rendered-ring-shadow=false]')).waitFor();};
     description='固定环影机位 '+(i+1)+' 的盘面环影模拟';
    }else if(id==='sir3-i'){
     const v=[0,1,4,6][i];await mode(String(v));await toggle('.map',false);
     reader=async()=>({view:v,map:await panel.locator('.map').getAttribute('aria-pressed')});
     apply=()=>toggle('.map',true);
     description='Canis I 机位 '+(v+1)+' 的可见光／等高线';
    }else {
     const v=['arrival','disk','grazing','crosslight'][i];
     const rendered=panel.locator('[data-render=ready][data-draws]');
     const readDraw=async()=>Number(await rendered.getAttribute('data-draws'));
     async function nextDraw(start){
       await rendered.evaluate(async (el,min)=>{
         const end=performance.now()+28000;
         while(Number(el.dataset.draws)<=min&&performance.now()<end)await new Promise(r=>setTimeout(r,90));
         if(Number(el.dataset.draws)<=min)throw Error('Canis II did not paint the requested mode');
       },start);
     }
     const n=await readDraw(); await mode(v);await toggle('button[data-mode]',false);await nextDraw(n);
     reader=async()=>({view:v,relief:await panel.locator('button[data-mode]').getAttribute('aria-pressed'),draw:await readDraw()});
     apply=async()=>{const n=await readDraw();await toggle('button[data-mode]',true);await nextDraw(n);};
     description='Canis II '+v+' 机位的可见光／高程';
    }
    await pulse();
    const before=await reader(),pa=await shot(`${i+1}-reference`);
    await apply();await pulse();
    const after=await reader(),pb=await shot(`${i+1}-comparison`);
    assert.notDeepEqual(before,after);
    if(before.pose!==undefined)assert.equal(before.pose,after.pose,'paired exposure must retain camera pose');
    if(before.longitude!==undefined)assert.equal(before.longitude,after.longitude);
    const diff=JSON.parse(execFileSync('python',[compare,pa,pb],{encoding:'utf8'}));
    assert(diff.pixelsOver16>250,`did not demonstrate image contrast in pair ${i+1}`);
    frames.push({index:i+1,before,after,diff,description});
   }
   await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
   const focus=await p.evaluate(()=>document.activeElement?.dataset.atlasObservation);
   assert.equal(focus,id);
   await p.keyboard.press('g');await panel.waitFor();
   if(id==='sir3-i')await panel.getByRole('button',{name:/进入近轨观测/}).click();
   if(id==='t1g-i')await panel.locator('canvas[data-ready=true]').waitFor({timeout:90000});
   await pulse();
   const reset=await panel.locator('[data-view][aria-pressed=true], [data-stop][aria-current=true]').allTextContents();
   assert.deepEqual(reset,initial);
   await panel.locator('[data-atlas-observation-close]').click();await panel.waitFor({state:'hidden'});
   const neighbor=facts[id][3];await navigate(neighbor);assert.equal(await trigger.count(),0);
   const report={id,route:'atlas-orbit:'+id,kind:'native-instrument',entry:'正式 Atlas 返回视角；Digit4 进入轨道；点击专属观测仪按钮',
    frames,initial,reset,focus,neighbor,errors};
   assert.deepEqual(errors,[]);
   await writeFile(resolve(root,'trial.json'),JSON.stringify(report,null,2));
   console.log(JSON.stringify({id,ok:true,focus,neighbor,changes:frames.map(x=>x.diff.pixelsOver16)}));
  }catch(e){problems.push(id);console.error(id,e);}
  finally{await p.close();}
 }
}finally{await b.close();}
if(problems.length)process.exitCode=1;
