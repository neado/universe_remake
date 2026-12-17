'use strict';
// Run offline from a checkout of the recorded source. Validates all existing raw PNGs and their measured difference before assembly.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'),cp=require('node:child_process'),{createHash}=require('node:crypto');
const sharp=require('node:module').createRequire(process.env.ATLAS_TEST_PACKAGE)('sharp');
const trial=process.argv[2];assert(/^[\w-]+$/.test(trial));const f=(...a)=>path.join(__dirname,trial,...a);
const read=file=>JSON.parse(fs.readFileSync(f(file),'utf8')),sha=b=>createHash('sha256').update(b).digest('hex'),artifact=file=>({file,sha256:sha(fs.readFileSync(f(file)))});
const report=read('report.json'),{id,sourceCommit,products,build,frames,route,change,queue,samples,inputs}=report;
const plan=require(f('test',id+'.cjs')), at=tag=>{const s=samples.find(r=>r.tag===tag);assert(s,tag);return s};
assert(report.closed&&report.completed&&!report.failure);assert.equal(report.protocol,'independent-instrument-reverse-replay-v1');assert.deepEqual(report.errors,[]);
const scope=require(f('test','scope.cjs')),target=scope.targets[id],flight=!!target.inline;
assert.equal(target.neighbor,plan.neighbor);assert.equal(report.kind,target.kind);assert.equal(change.channel,target.channel);
assert.equal(sourceCommit,scope.sourceCommit);assert.equal(build,scope.build);
for(const [name,hash] of Object.entries(scope.products)){
 assert.equal(products[name].sha256,hash);assert.deepEqual(products[name],artifact(products[name].file));
}
const snapshot=read('test/source-receipt.json');
assert.equal(sourceCommit,snapshot.sourceCommit);assert.equal(snapshot.verifiedProductionFiles,true);
assert.equal(snapshot.specSha256,sha(fs.readFileSync('coordination/NATIVE_ACCEPTANCE.md')));
assert.equal(snapshot.ledgerTargetsSha256,sha(fs.readFileSync('coordination/targets.json')));
assert.equal(scope.readyBytes,sha(fs.readFileSync('coordination/READY.json')));
assert.equal(sha(fs.readFileSync('tools/celestial-native-proof.mjs')),scope.checkerBytes);
assert.deepEqual(report.warnings,[]);assert(inputs.every(e=>e.trusted));assert(/SwiftShader/.test(report.gpu));
assert.deepEqual(queue,JSON.parse(fs.readFileSync('coordination/targets.json','utf8')).targets.find(r=>r.id===id));
assert.deepEqual(queue.routes,[route]);assert.equal(route,'atlas-orbit:'+id);
for(const s of samples)if(s.capture)assert.deepEqual(s.capture,artifact(s.capture.file));
for(const r of frames){assert.equal(r.sha256,artifact(r.file).sha256);assert.equal(r.route,route);assert.equal(r.build,build);if(flight)assert.deepEqual(at(r.slug).inline,[id]);else assert.equal(at(r.slug).dialog,id)}
const A=at('entry'),B=at('reopen'),X=at('return-map'),N=at('neighbor-instrument');
assert.equal(X.moon||X.parent,id);assert.equal(N.dialog,plan.neighbor);assert(!N.inline.length&&N.focusInside);assert.equal(at('neighbor-close').focusLaunch,plan.neighbor);
assert.deepEqual(report.reset.initial,report.reset.again);assert.deepEqual(report.reset.initial,report.reset.afterMap);
for(const tag of ['catalog','return-map','return-map-again']){
 const map=report.maps[tag], s=at(tag);
 assert(s.capture&&s.view==='solar'&&map.visible&&map.selected===id&&s.parent===(target.parent??id));
 assert(map.title.includes(plan.names[id])&&map.approachText.includes(plan.names[id]));
}
assert.equal(at('map-reopen').dialog,id);assert(at('map-reopen').focusInside);
assert.equal(at('map-reopen-escape').focusLaunch,id);
if(flight){
 assert.deepEqual(A.inline,[id]);assert.deepEqual(B.inline,[id]);assert(X.connected&&!X.inline.length&&!X.dialog);
 assert(at('pilot-after').hud.speed>at('pilot-before').hud.speed);assert(at('pilot-after').hud.throttle>at('pilot-before').hud.throttle);
 for(const t of ['keydown','keyup'])assert(inputs.some(e=>e.trusted&&e.type===t&&e.code==='KeyW'));
 const pair=change.files.map(file=>at(frames.find(r=>r.file===file).slug));
 assert(pair.every(s=>s.focusInline));assert.deepEqual(pair[0].hud,pair[1].hud);assert.equal(pair[0].hud.speed,0);
 assert.equal(report.control.file,at('A-restored').capture.file);
 if(id==='dgarden-i')assert.deepEqual(report.terrainHits.map(t=>t.n),[1,2,3,4]);
}else{
assert(A.focusInside&&B.focusInside);
assert.equal(at('escape').focusLaunch,id);assert.equal(at('button-close').focusLaunch,id);
assert(inputs.some(e=>e.type==='click'&&e.data.atlasObservation===id&&e.trusted));
}
async function seal(){
 const {before,after,action,channel,files,rect}=change;
 const [left,top,width,height]=rect;
 const crop=file=>sharp(f(file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
 const a=await crop(files[0]),b=await crop(files[1]);assert.deepEqual([sha(a),sha(b)],change.shaRGB);
 let sum=0,changed=0;
 for(let i=0;i<a.length;i+=3){let max=0;for(let j=0;j<3;j++){const d=Math.abs(a[i+j]-b[i+j]);max=Math.max(max,d);sum+=d}if(max>=8)changed++}
 assert.equal(sum/a.length,change.rgbMAE);assert.equal(changed,change.changedMaxChannelAtLeast8);assert.notEqual(String(before),String(after));
 assert(sum/a.length>1&&changed>width*height*.01);
 for(const pair of report.comparisons){
  const [left,top,width,height]=pair.rect;
  const rgb=async file=>sharp(f(file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
  const [a,b]=await Promise.all(pair.files.map(rgb));
  assert.deepEqual([sha(a),sha(b)],pair.shaRGB);
  let sum=0,changed=0;
  for(let i=0;i<a.length;i+=3){let max=0;for(let j=0;j<3;j++){const d=Math.abs(a[i+j]-b[i+j]);max=Math.max(max,d);sum+=d}if(max>=8)changed++}
  assert.equal(sum/a.length,pair.rgbMAE);assert.equal(changed,pair.changedMaxChannelAtLeast8);
  assert(pair.files.every(file=>frames.some(r=>r.file===file)));assert(sum/a.length>1&&changed>width*height*.01);
 }
 assert.equal(report.control.file,at('A-restored').capture.file);
 for(const recovery of report.extraRecovery??[]){
  const [left,top,width,height]=recovery.rect;
  const A=await sharp(f(recovery.reference)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
  const B=await sharp(f(recovery.file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
  assert.equal(sha(B),recovery.shaRGB);let sum=0;for(let i=0;i<A.length;i++) sum+=Math.abs(A[i]-B[i]);
  assert.equal(sum/A.length,recovery.rgbMAE);
  const compare=report.comparisons.find(c=>c.files[0]===recovery.reference);assert(compare);assert(recovery.rgbMAE<compare.rgbMAE*.25);
 }
 if(id==='dyson-relay-inner'){
   const {rect,files,shaRGB}=report.stableArea;
   assert.deepEqual(files,change.files);const [left,top,width,height]=rect;
   const both=await Promise.all(files.map(file=>sharp(f(file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer()));
   assert.deepEqual(both.map(sha),shaRGB);assert.equal(shaRGB[0],shaRGB[1]);
 }
 {
  const c=await crop(report.control.file);assert.equal(sha(c),report.control.shaRGB);
  let drift=0;for(let i=0;i<a.length;i++)drift+=Math.abs(a[i]-c[i]);
  assert.equal(report.control.rgbMAE,drift/a.length);assert(drift<sum*.5);
 }
 const cols=frames.length%3===0?3:2,w=cols===3?672:864,h=w/16*9,pad=24,topbar=130,caption=57;
 const W=cols*(w+pad)+pad,H=topbar+Math.ceil(frames.length/cols)*(h+caption+pad),layers=[];
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const text=(x,y,s,size,col)=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+size+'" font-family="Noto Sans CJK SC, Microsoft YaHei, sans-serif">'+esc(s)+'</text>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'">'+text(pad,51,plan.title+(flight?'    /    飞行主景 · 游戏实拍':'    /    原生观测仪 · 游戏实拍'),34,'#f4faff')+text(pad,95,'同机位对照   '+before+'  →  '+after+'     ｜    RGB 平均绝对差  '+change.rgbMAE.toFixed(2)+' / 255     ｜    '+route+'     ｜    '+build.slice(0,12),23,'#a0dcdb');
 for(const [i,r] of frames.entries()){
   const left=pad+i%cols*(w+pad),top=topbar+Math.floor(i/cols)*(h+caption+pad);
   layers.push({input:await sharp(f(r.file)).resize(w,h,{fit:'contain'}).png().toBuffer(),left,top});
   svg+=text(left,top+h+39,String(i+1).padStart(2,'0')+'    '+r.caption,24,files.includes(r.file)?'#ffc682':'#e4edf4')
 }
 layers.push({input:Buffer.from(svg+'</svg>'),left:0,top:0});
 await sharp({create:{width:W,height:H,channels:3,background:'#091725'}}).composite(layers).png().toFile(f('sheet.png'));
 await sharp(f('sheet.png')).resize(960).png().toFile(f('checks','sheet-review.png'));
 const routes={[route]:flight?{
  kind:'flight-scene',entry:'首页 → 主图谱 → 航行搜索 '+plan.neighbor+' → 4 近轨 → G 点选 '+id+' → 原生飞行画面内控制面板。W 接管：速度 '+report.pilot.before.speed+'→'+report.pilot.after.speed+'，油门 '+report.pilot.before.throttle+'→'+report.pilot.after.throttle+'%。',
  exit:'G 离开后旧面板消失；G 重入后 X 返回系统图，选中 '+(X.moon||X.parent)+'，'+X.grand,
  reset:'G → '+plan.neighbor+' → 打开并关闭相邻仪器 → G → '+id+'；面板恢复为 '+JSON.stringify(report.reset.again),
  neighbor:plan.neighbor+' 近轨仅存在自身观测入口，打开仪器「'+N.dialogTitle+'」，目标飞行面板不存在。',
  focus:'同区前后实际焦点：'+files.map(file=>at(frames.find(r=>r.file===file).slug).focusControl).join(' / ')+'；相邻仪器返回 '+at('neighbor-close').focusLaunch+'，重开后 X 返回 '+X.focus+'。',
  report:artifact('report.json'),change:{action,channel,before:'ROI SHA-256 '+change.shaRGB[0],after:'ROI SHA-256 '+change.shaRGB[1]}
 }:{
  kind:'native-instrument',entry:'独立逆序复跑：主图谱 → 航行搜索直接选中 '+id+' → 4 近轨 → 点击「'+A.dialogTitle+'」',
  exit:'Esc 回近轨；G 往返重开后点「返回近轨」；X 回系统图 → 4 重入同一目标 → 再次 X 返回；两次 X 实际可见并选中 '+report.maps['return-map'].title+'，'+report.maps['return-map'].approachText,
  reset:'G → '+plan.neighbor+' → 开合相邻仪器 → G → '+id+'，重开后与初始完全一致：'+JSON.stringify(report.reset.again),
  neighbor:plan.neighbor+' 近轨可见入口 '+N.launches.join(', ')+'；打开对应仪器「'+N.dialogTitle+'」，未遗留 '+id+' 对话框。',
  focus:'初开 '+A.focus+'，重开 '+B.focus+'，Esc 和返回按钮均将焦点归还 '+at('escape').focusLaunch+' 入口。',
  report:artifact('report.json'),change:{action,channel,before,after}
 }};
 const manifest={schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,frames,sheet:artifact('sheet.png')};
 fs.writeFileSync(f('native-proof.json'),JSON.stringify(manifest,null,2)+'\n');
 const result=cp.execFileSync(process.execPath,['tools/celestial-native-proof.mjs',f('native-proof.json')],{encoding:'utf8'});console.log(result);fs.writeFileSync(f('local-verification.json'),result);
}
seal().catch(e=>{console.error(e);process.exitCode=1});
