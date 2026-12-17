'use strict';
// Run offline from a checkout of the recorded source. Validates all existing raw PNGs and their measured difference before assembly.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict'),cp=require('node:child_process'),{createHash}=require('node:crypto');
const sharp=require('node:module').createRequire(process.env.ATLAS_TEST_PACKAGE||path.join(__dirname,'package.json'))('sharp');
const trial=process.argv[2];assert(/^[\w-]+$/.test(trial));const f=(...a)=>path.join(__dirname,trial,...a);
const read=file=>JSON.parse(fs.readFileSync(f(file),'utf8')),sha=b=>createHash('sha256').update(b).digest('hex'),artifact=file=>({file,sha256:sha(fs.readFileSync(f(file)))});
const report=read('report.json'),{id,sourceCommit,products,build,frames,route,change,queue,samples,inputs}=report;
const plan=require(f('test',id+'.cjs')), at=tag=>{const s=samples.find(r=>r.tag===tag);assert(s,tag);return s};
assert(report.closed&&report.completed&&!report.failure);assert.deepEqual(report.errors,[]);
assert.equal(report.kind,'native-instrument');const sourceReceipt=JSON.parse(fs.readFileSync(process.env.ATLAS_SOURCE_RECEIPT,'utf8'));assert.equal(sourceCommit,sourceReceipt.sourceCommit);assert.equal(sourceReceipt.verifiedProductionFiles,true);
assert.deepEqual(queue,JSON.parse(fs.readFileSync('coordination/targets.json','utf8')).targets.find(r=>r.id===id));
assert.deepEqual(queue.routes,[route]);assert.equal(route,'atlas-orbit:'+id);
for(const s of samples)if(s.capture)assert.deepEqual(s.capture,artifact(s.capture.file));
for(const r of frames){assert.equal(r.sha256,artifact(r.file).sha256);assert.equal(r.route,route);assert.equal(r.build,build);assert.equal(at(r.slug).dialog,id)}
const A=at('entry'),B=at('reopen'),X=at('return-map'),N=at('neighbor-instrument');
assert(A.focusInside&&B.focusInside);assert.equal(X.moon||X.parent,id);assert.equal(N.dialog,plan.neighbor);
assert.equal(at('escape').focusLaunch,id);assert.equal(at('button-close').focusLaunch,id);
assert.deepEqual(report.reset.initial,report.reset.again);
assert(inputs.some(e=>e.type==='click'&&e.data.atlasObservation===id&&e.trusted));
async function seal(){
 const {before,after,action,channel,files,rect}=change;
 const [left,top,width,height]=rect;
 const crop=file=>sharp(f(file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
 const a=await crop(files[0]),b=await crop(files[1]);assert.deepEqual([sha(a),sha(b)],change.shaRGB);
 let sum=0,changed=0;
 for(let i=0;i<a.length;i+=3){let max=0;for(let j=0;j<3;j++){const d=Math.abs(a[i+j]-b[i+j]);max=Math.max(max,d);sum+=d}if(max>=8)changed++}
 assert.equal(sum/a.length,change.rgbMAE);assert.equal(changed,change.changedMaxChannelAtLeast8);assert.notEqual(String(before),String(after));
 const cols=frames.length%3===0?3:2,w=cols===3?672:864,h=w/16*9,pad=24,topbar=130,caption=57;
 const W=cols*(w+pad)+pad,H=topbar+Math.ceil(frames.length/cols)*(h+caption+pad),layers=[];
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const text=(x,y,s,size,col)=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+size+'" font-family="Noto Sans CJK SC, Microsoft YaHei, sans-serif">'+esc(s)+'</text>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'">'+text(pad,51,plan.title+'    /    原生观测仪 · 游戏实拍',34,'#f4faff')+text(pad,95,(change.camera?.elevationDeltaDegrees?'同方位、同倍率；仅变仰角   ':'同机位对照   ')+before+'  →  '+after+'     ｜    RGB 平均绝对差  '+change.rgbMAE.toFixed(2)+' / 255     ｜    '+route+'     ｜    '+build.slice(0,12),23,'#a0dcdb');
 for(const [i,r] of frames.entries()){
   const left=pad+i%cols*(w+pad),top=topbar+Math.floor(i/cols)*(h+caption+pad);
   layers.push({input:await sharp(f(r.file)).resize(w,h,{fit:'contain'}).png().toBuffer(),left,top});
   svg+=text(left,top+h+39,String(i+1).padStart(2,'0')+'    '+r.caption,24,files.includes(r.file)?'#ffc682':'#e4edf4')
 }
 layers.push({input:Buffer.from(svg+'</svg>'),left:0,top:0});
 await sharp({create:{width:W,height:H,channels:3,background:'#091725'}}).composite(layers).png().toFile(f('sheet.png'));
 await sharp(f('sheet.png')).resize(960).png().toFile(f('checks','sheet-review.png'));
 const routes={[route]:{
  kind:'native-instrument',entry:'首页 → 主图谱 → 航行搜索 '+plan.neighbor+' → 4 近轨 → G 点选 '+id+' → 点击「'+A.dialogTitle+'」',
  exit:'Esc 回近轨；G 往返重开后点「返回近轨」；X 返回系统图，选中 '+(X.moon||X.parent)+'，'+X.grand,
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

