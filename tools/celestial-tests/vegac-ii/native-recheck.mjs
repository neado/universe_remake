import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {run} from './native-browser.mjs';
const b=(sel,caption)=>[sel,caption], n=(sel,i,caption)=>[sel,caption,i], k=(sel,key,caption)=>[sel,caption,null,key];
const cfg={
 'sir4-i': {name:'Frostbite',neighbor:['sir3-iii','Canis III'],exit:'#exit',default:'#value',before:'默认光向',act:b('#flip','同机位翻转光向'),undo:'#flip',fixed:[300,250,850,620],scenes:[b('#map','裂隙增强'),n('.steps button',1,'第二机位'),n('.steps button',2,'第三机位'),n('.steps button',3,'第四机位'),n('.steps button',4,'第五机位'),n('.steps button',5,'第六机位')]},
 'vegab-i': {name:'Lyra I',neighbor:['vegac-i','Vega-M1'],exit:'.close',default:'[data-mode][aria-pressed=true]',defaultAttr:'data-mode',before:'默认可见光',act:b('[data-mode=heat]','同机位热像'),undo:'[data-mode=visible]',fixed:[395,240,900,610],scenes:[b('[data-mode=rock]','地形通道'),b('[data-site="1"]','全月双湖定位'),b('[data-mode=heat]','全月热像'),b('[data-site="2"]','弦湖热边'),b('[data-site="3"]','北湾冷壳'),b('[data-site="4"]','暮线余热')]},
 'vegac-i': {name:'Vega-M1',neighbor:['vegac-ii','Vega-M2'],exit:'.exit',default:'[data-channel][aria-pressed=true]',defaultAttr:'data-channel',before:'默认可见光',act:b('[data-channel="albedo"]','同机位反照率'),undo:'[data-channel="visual"]',fixed:[430,245,900,615],scenes:[b('[data-channel="heat"]','远轨热平衡'),b('button[data-view="1"]','霜冠坑热平衡'),b('[data-channel="visual"]','霜冠坑可见光'),b('button[data-view="2"]','暗原盆地'),b('button[data-view="3"]','西缘高地'),k('#angle','End','西缘改变光向')]},
 'vegac-ii': {name:'Vega-M2',neighbor:['vegac-i','Vega-M1'],exit:'#exit',default:'#transmission',fixed:[1080,140,1210,300],
  setup:[b('button[data-lens="1"]','全环机位'),b('button[data-point="3"]','主环测光')], before:'主环测光，同一全环机位',act:b('button[data-point="2"]','环隙测光，同一全环机位'),undo:'button[data-point="3"]',
  scenes:[b('button[data-point="1"]','狭缝测光'),b('button[data-point="0"]','环外校准'),b('button[data-lens="2"]','环缘视角'),b('button[data-side="-1"]','南侧环缘视角'),b('button[data-lens="3"]','微隙视角'),k('#opening','Home','低开口角微隙')]},
 'vega-d': {name:'Vega d · 虚构外环巨行星',neighbor:['vegac-ii','Vega-M2'],exit:'.exit',default:'#source',fixed:[430,260,960,620],before:'默认仰角环影',act:k('#light','End','同机位升高恒星仰角'),undo:'.reset',scenes:Array.from({length:7},(_,i)=>b('button.mark[data-view="'+(i+1)+'"]','机位 '+(i+2)))}
};
if(process.env.TARGET_ID && !cfg[process.env.TARGET_ID])throw Error('unknown TARGET_ID');
let failures=0;
await run(process.cwd()+'/dist',async({url,open,output,version})=>{
 for(const [id,c] of Object.entries(cfg)){
  if(process.env.TARGET_ID&&process.env.TARGET_ID!==id)continue;
  const p=await open(1510,926);
  try{
   p.setDefaultTimeout(17500);p.setDefaultNavigationTimeout(60000);
   const out=output+'/'+id+'/evidence/native-recheck';
   await mkdir(out,{recursive:true});
   await p.goto(url+'/atlas-drift.html',{waitUntil:'domcontentloaded'});
   if(await p.locator('#light-chase').isVisible())await p.keyboard.press('Escape');
   const select=async(id,name)=>{
    await p.locator('#voyage-open').click();
    await p.locator('#voyage-query').fill(id);
    await p.locator('#voyage-results button').filter({has:p.getByText(name,{exact:true})}).click();
    await p.locator('[data-view=orbit]').click();
    await p.locator('button[data-atlas-observation="'+id+'"]').waitFor();
   };
   await select(id,c.name);
   const door=p.locator('button[data-atlas-observation="'+id+'"]'), dialog=p.locator('dialog[data-atlas6="'+id+'"]');
   const stable=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));});
   const frames=[];const shot=async(caption, record=true)=>{
    await stable();
    const file=record?String(frames.length+1).padStart(2,'0')+'.png':caption;
    await p.screenshot({path:out+'/'+file});
    if(record)frames.push({file,caption});
    return file;
   };
   const read=async()=>{const el=dialog.locator(c.default);await el.waitFor();return c.defaultAttr?el.getAttribute(c.defaultAttr):el.textContent();};
   const step=async([selector,caption,index,key])=>{
    const l=dialog.locator(selector).nth(index??0);
    if(!(await l.count()))throw Error('missing control: '+selector+' '+index);
    if(key)await l.press(key);else await l.click();
    await stable();
    return await l.getAttribute('aria-label') || caption;
   };
   await shot('真实近轨： '+await door.textContent());
   await door.click();await dialog.waitFor();await stable();
   const initial=await read();
   const initialRef=await shot('default-control.png',false);
   for(const s of c.setup??[])await step(s);
   const beforeVal=await read(), before=await shot(c.before);
   await step(c.act);const afterVal=await read(),after=await shot(c.act[1]);
   await step([c.undo,'还原']);
   const undo=await shot('undo-control.png',false);
   for(const s of c.scenes){ const desc=await step(s); await shot(c.name+' · '+s[1]+(desc!==s[1]?' / '+desc:'')); }
   await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   await door.waitFor();assert(await door.evaluate(el=>el===document.activeElement),'Esc focus');
   await p.keyboard.press('g');
   const warp=p.locator('#atlas-warp-popover'); await warp.waitFor();
   await warp.locator('[data-action="close-warp-menu"]').click();await warp.waitFor({state:'hidden'});
   await door.click();await dialog.waitFor();await stable();
   const reopenedVal=await read();
   assert.equal(reopenedVal,initial);
   const reopened=await shot('reopened-control.png',false);
   await dialog.locator(c.exit).click();await dialog.waitFor({state:'hidden'});
   assert(await door.evaluate(el=>el===document.activeElement),'exit focus');
   await select(...c.neighbor);
   assert.equal(await door.isVisible(),false);
   assert.equal(await dialog.isVisible(),false);
   await writeFile(out+'/replay.json',JSON.stringify({id,sourceCommit:process.env.ATLAS_BASE,browser:version,viewport:[1510,926],entry:'星图导航搜 '+id+' → '+c.name+' → 轨道 → 专属观察按钮',exit:'Esc 和组件退出键均回到近轨',focus:'两种退出均恢复到原发起按钮',reset:'G 打开原跃迁菜单，关闭后重开仪器恢复默认：'+initial,reopenedVal,neighbor:c.neighbor[1]+' 近轨只显示邻居入口，原目标按钮及原 dialog 均不可见',action:c.act[1],beforeVal,afterVal,initialRef,before,after,undo,reopened,fixed:c.fixed,frames},null,2)+'\n');
   console.log(id, 'replay', frames.length, beforeVal, '→',afterVal);
  }catch(e){failures++;console.error(id,e.message);}
  finally{await p.close();}
 }
});
if(failures)process.exitCode=1;
