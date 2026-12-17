'use strict';
async function read({panel,wait,page}){
  await wait(200);
  const selected=panel('[data-dg-site][aria-pressed=true]');
  return {site:(await selected.count())?await selected.getAttribute('data-dg-site'):null,
    mode:await panel('[data-dg-mode][aria-pressed=true]').getAttribute('data-dg-mode'),status:await panel('output').innerText(),
    reticle:await page.locator('[data-dg-reticle]').isVisible()};
}
module.exports={
  names:{'dgarden-i':'Aurelia-D','dyson-garden':'弧光生态花园星'},neighbor:'dyson-garden',title:'Aurelia-D · 白冠撞击盆地',
  science:'虚构生态花园星的卫星；撞击峰、扇状喷出毯、斜照和伪色均为模型，不是真实高程或物质成分测量。',
  files:['src/celestial-observers/dgarden-i/bridge.mjs','src/celestial-observers/dgarden-i/observer.mjs','src/celestial-observers/dgarden-i/terrain.mjs'],read,
  async run(api){
    const {click,snap,assert,page,compare,report,control}=api,initial=await read(api);
    assert.equal(initial.site,null);assert.equal(initial.mode,'natural');assert.match(initial.status,/^0\/4/);assert.equal(initial.reticle,false);
    await snap('awaiting','自然色 · 尚未选区',initial);
    const take=async (slug,title,mode,site,count)=>{
      const s=await read(api);assert.equal(s.mode,mode);assert.equal(s.site,site);assert.ok(s.status.startsWith(count+'/4'));assert.ok(s.reticle);
      return await snap(slug,title,s);
    };
    report.terrainHits=[];
    report.alignment=[];
    // The in-game moon rotates slowly. Re-select the same landmark before
    // each exposure, then use the light/mode control; do not stop its clock.
    const align=async (mode,label)=>{
      await click('[data-dg-site=bright-crown]');await click('[data-dg-mode='+mode+']');
      const r=await page.locator('[data-dg-reticle]').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
      const first=report.alignment[0]||{x,y},deltaPx=Math.hypot(x-first.x,y-first.y);
      report.alignment.push({label,x,y,deltaPx});
      assert(deltaPx<=1.5,'Crown marker drifting too far across exposures');
    };
    const hit=async (n)=>{
      const m=page.locator('[data-dg-reticle]');await m.waitFor({state:'visible'});
      const r=await m.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
      const elem=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]);
      assert.equal(elem,'scene','reticle must point at the native flight canvas');
      await page.mouse.click(x,y);const s=await read(api);assert.ok(s.status.startsWith(n+'/4'));
      report.terrainHits.push({n,x,y,site:s.site,mode:s.mode,status:s.status});
    };
    await click('[data-dg-site=bright-crown]');await hit(1);await align('natural','A');
    const a=await take('crown-natural','白冠峰 · 自然色 1/4','natural','bright-crown',1);
    await align('relief','B');const b=await take('crown-relief','白冠峰 · 同区斜照','relief','bright-crown',1);
    const mark=report.alignment[0],rect=[Math.round(mark.x)-102,Math.round(mark.y)-125,204,100];
    await compare(a,b,rect,'白冠峰对准后，自然色切至斜照，比较虚线圈上方的同一地貌。','自然色','斜照',{view:'bright-crown',material:'uMode + uLight',focalArea:'白冠峰',spin:'native slow spin; A–B–A control'});
    await align('natural','restore');assert.deepEqual(await read(api),a.reading);await control(a);
    await click('[data-dg-mode=relief]');await hit(2);
    await align('ejecta','C');const c=await take('crown-ejecta','白冠峰 · 喷出物伪色 2/4','ejecta','bright-crown',2);
    await compare(a,c,rect,'同一白冠峰机位：由自然色切至喷出物伪色，保持选区。','自然色','喷出物伪色',{view:'bright-crown',material:'uMode',focalArea:'白冠峰',spin:'native slow spin'});
    await click('[data-dg-site=south-terrace]');await take('south-ejecta','南台地 · 喷出物伪色','ejecta','south-terrace',2);
    await click('[data-dg-mode=relief]');await hit(3);await take('south-relief','南台地 · 斜照 3/4','relief','south-terrace',3);
    await click('[data-dg-mode=natural]');await take('south-natural','南台地 · 自然色','natural','south-terrace',3);
    await click('[data-dg-site=rayed-blanket]');await take('blanket-natural','扇状喷出毯 · 自然色','natural','rayed-blanket',3);
    await click('[data-dg-mode=ejecta]');await hit(4);
    await take('blanket-ejecta','扇状喷出毯 · 伪色 4/4','ejecta','rayed-blanket',4);
    return initial;
  }
};
