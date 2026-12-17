import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {run} from './native-browser.mjs';
await run(process.cwd()+'/dist',async({url,open,output,version})=>{
 const p=await open(1510,926);
 p.setDefaultTimeout(22000);
 await p.goto(url+'/atlas-drift.html',{waitUntil:'domcontentloaded'});
 if(await p.locator('#light-chase').isVisible())await p.keyboard.press('Escape');
 const select=async(id,name)=>{
  await p.locator('#voyage-open').click();
  await p.locator('#voyage-query').fill(id);
  await p.locator('#voyage-results button').filter({has:p.getByText(name,{exact:true})}).click();
  await p.locator('[data-view=orbit]').click();
  await p.locator('button[data-atlas-observation="'+id+'"]').waitFor({state:'visible'});
 };
 await select('sir3-iii','Canis III');
 const door=p.locator('button[data-atlas-observation="sir3-iii"]');
 const dialog=p.locator('dialog[data-atlas6="sir3-iii"]');
 const section=dialog.locator('section[aria-label="Canis III 近轨观测"]');
 const map=dialog.locator('[data-do="map"]');
 const stable=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
 const frames=[];
 const shot=async(file,caption)=>{
  await stable(); await p.screenshot({path:output+'/'+file}); frames.push({file,caption});
 };
 await shot('00-orbit.png','Canis III 近轨原生入口');
 await door.click(); await section.waitFor();
 for(let n=0;n<8;n++){
   const button=dialog.locator('button[data-station="'+n+'"]');
   if(n)await button.click();
   assert.equal(await section.getAttribute('data-station'),String(n));
   const caption=await button.getAttribute('aria-label');
   await shot('0'+(n+1)+'-station.png',caption);
   if(n===1){
     assert.equal(await map.getAttribute('aria-pressed'),'false');
     await map.click();
     assert.equal(await section.getAttribute('data-map'),'true');
     await shot('10-relief.png','撞击纹同机位切换相对高程通道');
     await map.click();
     await stable();
     assert.equal(await section.getAttribute('data-map'),'false');
     await p.screenshot({path:output+'/reset-control.png'});
   }
 }
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await door.waitFor({state:'visible'});
 assert(await door.evaluate(el=>el===document.activeElement));
 await p.keyboard.press('g');
 const warp=p.locator('#atlas-warp-popover'); await warp.waitFor({state:'visible'});
 await warp.locator('[data-action="close-warp-menu"]').click();
 await warp.waitFor({state:'hidden'}); await door.click(); await section.waitFor();
 assert.equal(await section.getAttribute('data-station'),'0');
 assert.equal(await section.getAttribute('data-map'),'false');
 await stable();
 await p.screenshot({path:output+'/reopened-control.png'});
 await dialog.getByRole('button',{name:'退出观测'}).click();
 await dialog.waitFor({state:'hidden'});await door.waitFor({state:'visible'});
 assert(await door.evaluate(el=>el===document.activeElement));
 await select('sir3-ii','Canis II');
 assert.equal(await door.isVisible(),false);
 assert.equal(await dialog.isVisible(),false);
 await writeFile(output+'/replay.json',JSON.stringify({sourceCommit:process.env.ATLAS_BASE,browser:version,viewport:[1510,926],entry:'星图导航搜 sir3-iii → Canis III → 轨道 → Canis III · 放射纹',exit:'Esc 和退出按钮两次，回到相同近轨',focus:'两次均恢复至同一个观测入口按钮',reset:'G 打开跃迁菜单（不占用原键），关闭后点击观测仪，机位 0 / 明暗模式复位',neighbor:'同母星 Canis II 近轨出现自己的入口，Canis III 按钮和 dialog 均不可见',frames},null,2));
 await p.close();
});
