'use strict';
async function read({panel,wait}) {
  await panel('.stage[data-render=ready]').waitFor({state:'visible',timeout:30000});
  await wait(280);
  return {view:await panel('.station').getAttribute('data-view'),lens:await panel('[data-action=lens]').getAttribute('aria-pressed'),
    mode:await panel('.frame-mode').innerText(),gain:await panel('output').textContent(),guide:await panel('[data-action=guide]').getAttribute('aria-pressed'),
    pass:await panel('[data-action=flight]').getAttribute('aria-pressed'),wide:await panel('button[data-action=wide]').getAttribute('aria-pressed')};
}
module.exports={
  names:{'ghalo-ii':'Horizon II','ghalo-i':'Horizon I'},neighbor:'ghalo-i',title:'Horizon II · 外环掠影',
  science:'借鉴吸积盘可视化的定性弯光效果；卫星和系统为虚构，不能用于反推真实光度、尺度或质量。',
  files:['src/celestial-observers/ghalo-ii/observer.mjs','src/celestial-observers/ghalo-ii/shader.mjs','src/celestial-observers/ghalo-ii/model.mjs','src/celestial-observers/_coordinatorAtlas6/sync.mjs'],read,
  async run(api) {
    const {panel,click,key,assert,snap,compare}=api;
    const initial=await read(api);assert.equal(initial.view,'alignment');assert.equal(initial.gain,'1.0×');assert.equal(initial.lens,'true');
    const take=async (name,label)=>{const s=await read(api);assert.equal(s.pass,'false');return {s,frame:await snap(name,label,s),box:await panel('.stage canvas').boundingBox()}};
    await take('alignment','三体同框 · 默认机位');
    let shadow;
    for(const [view,title] of [['fracture','折脊与暗坑'],['rings','尘环过境'],['shadow','暗面 · 标准增益']]) {
      await click('button[data-action='+view+']');const q=await take(view,title);assert.equal(q.s.view,view);if(view==='shadow')shadow=q;
    }
    await click('input[type=range]');await key('End');
    const bright=await take('gain','暗面 · 增益 2.4×');assert.equal(bright.s.gain,'2.4×');
    await click('button[data-action=reset]');await click('button[data-action=lensing]');
    await click('button[data-action=lens]');
    const a=await take('flat','平盘示意 · 独立逆测起点');assert.equal(a.s.view,'lensing');assert.equal(a.s.lens,'false');assert.match(a.s.mode,/FLAT DISK/i);assert.equal(a.s.gain,'1.0×');
    await click('button[data-action=lens]');const b=await take('lens','同机位 · 定性弯光');
    assert.equal(b.s.lens,'true');assert.match(b.s.mode,/LENSING/i);assert.deepEqual(a.box,b.box);
    const scale=Math.min(1,Math.sqrt(760000/(a.box.width*a.box.height)),1440/a.box.width,1050/a.box.height);
    assert.deepEqual(await panel('.stage canvas').evaluate(c=>[c.width,c.height]),[Math.floor(a.box.width*scale),Math.floor(a.box.height*scale)]);
    assert.equal(await panel('.stage').getAttribute('data-render'),'ready');
    for(const k of ['view','gain','guide','wide','pass'])assert.equal(a.s[k],b.s[k]);
    const {x,y,width:w,height:h}=a.box,shrink=Math.min(1,w/h/1.54),cx=x+w/2-.16*h*shrink,cy=y+.38*h,r=.155*h*(.5+.5*shrink);
    const rect=[cx-1.6*r,cy-1.5*r,3.2*r,3*r].map(Math.round);
    await compare(a.frame,b.frame,rect,'固定 05 透镜档、1× 增益和标线，从平盘逆切弯光示意；只比较背景吸积盘。',a.s.mode,b.s.mode,{view:a.s.view,gain:a.s.gain,guide:a.s.guide,box:a.box});
    await click('button[data-action=lens]');assert.deepEqual(await read(api),a.s);await api.control(a.frame);assert.equal(api.report.control.rgbMAE,0);
    assert.deepEqual(shadow.box,bright.box);
    for(const k of ['view','lens','guide','wide','pass'])assert.equal(shadow.s[k],bright.s[k]);
    const sh=shadow.box,sw=sh.width,hh=sh.height,scx=sh.x+sw/2+.15*hh*Math.min(1,sw/hh/1.54),scy=sh.y+.535*hh;
    const gainRect=[scx-.12*hh,scy-.12*hh,.24*hh,.24*hh].map(Math.round);
    await compare(shadow.frame,bright.frame,gainRect,'固定暗面扫描机位和范围，使用增益滑杆 End，比较卫星表面。',shadow.s.gain,bright.s.gain,{view:'shadow',lens:shadow.s.lens,guide:shadow.s.guide,box:sh});
    api.report.gain={delta:1.4,unit:'simulated display gain ×'};
    await click('button[data-action=guide]');const q=await take('unmarked','平盘 · 隐藏标线');assert.equal(q.s.guide,'false');
    await click('button[data-action=flight]');
    await panel('button[data-action=flight]').filter({hasText:'返回机位'}).waitFor({state:'visible',timeout:75000});
    const passEnd=await take('flyby-end','近掠终点 · 观测仪运镜，非飞船接管');assert.equal(passEnd.s.view,'lensing');
    assert.deepEqual(q.box,passEnd.box);assert.deepEqual(q.s,passEnd.s);
    await compare(q.frame,passEnd.frame,[x+w*.35,y+h*.36,w*.3,h*.28].map(Math.round),'启动近掠至自然结束；仅观测仪相机移动，测量相同视口中心区域。','近掠起点','近掠终点',{motion:'instrument flyby camera only (not main flight)',view:q.s.view,guide:q.s.guide,gain:q.s.gain,box:q.box});
    await click('button[data-action=flight]');assert.deepEqual(await read(api),q.s);
    await click('button[data-action=wide]');const wide=await take('panorama','平盘 · 全景对照');assert.equal(wide.s.wide,'true');await click('button[data-action=wide]');
    // Extra independent player path: rotate physically visible renderer through canvas arrow keys, inspect moon terrain only.
    await click('button[data-action=fracture]');await click('canvas');
    const original=await take('rotation-base','冰痕 · 方向键旋转前');
    const shadowFocus=await panel('canvas').evaluate(c=>c.getRootNode().activeElement===c);assert(shadowFocus);
    for(let i=0;i<4;i++)await key('ArrowRight');
    const turned=await take('rotation-turn','冰痕 · 方向键旋转后');
    assert.deepEqual(original.s,turned.s);assert.deepEqual(original.box,turned.box);
    const c=original.box,f=Math.min(1,c.width/c.height/1.54),tx=c.x+c.width/2+.165*c.height*f,ty=c.y+.58*c.height;
    await compare(original.frame,turned.frame,[tx-.14*c.height,ty-.14*c.height,.28*c.height,.28*c.height].map(Math.round),'把焦点放在观测画布，按4次右键；机位与增益不动，检查折脊在地形上随旋转。','初始方位','向右旋转 0.36 rad',{motion:'instrument model rotation only',view:'fracture',box:c});
    assert(api.report.inputs.filter(e=>e.type==='keydown'&&e.code==='ArrowRight'&&e.trusted).length===4);
    for(let i=0;i<4;i++)await key('ArrowLeft');
    assert.deepEqual(await read(api),original.s);
    await api.controlMore(original.frame,'rotation-restored',api.report.comparisons.at(-1));
    return initial;
  }
};
