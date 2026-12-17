import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {hash} from './browser.mjs';
import {compare} from './measure.mjs';

const dir=resolve(process.argv[2]);
const artifact=async file=>({file,sha256:hash(await readFile(join(dir,file)))});
const trial=JSON.parse(await readFile(join(dir,'instrument.json')));
const {sourceCommit,build,products,route,id,shots,comparisons,openings}=trial;
assert.equal(route,'atlas-orbit:card-iii');assert.equal(id,'card-iii');
assert.ok(trial.integrated && trial.passed && !trial.errors.length);
assert.equal(shots.length,16);assert.equal(openings.length,3);
assert.equal(comparisons.length,8);
const frames=[];
for(const {file,sha256,caption,width,height} of shots) {
  assert.equal((await artifact(file)).sha256,sha256);
  frames.push({file,sha256,caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[width,height]});
}
for(const {from,to,xywh,scene,region,foreground,...stats} of comparisons){
  assert.deepEqual(compare(join(dir,from),join(dir,to),xywh),{xywh,...stats});
  if(foreground)assert.deepEqual(compare(join(dir,from),join(dir,to),foreground.xywh),foreground);
}
if(process.argv[3]==='--check') {
  assert.equal(shots[6].ratio,'8.14 ×');assert.equal(shots[7].ratio,'1.00 ×');
  assert.ok(comparisons[3].after.luma>comparisons[3].before.luma+20);
  assert.ok(openings.every(x=>x.roi.rgbSHA256===comparisons[0].before.rgbSHA256));
  console.log('Recomputed 8 pairs + foreground. Compare the recorded controls by live replay.');
  process.exit(0);
}
const board='contact-sheet.png';
const font=execFileSync('fc-match',['-f','%{file}','Noto Sans CJK SC:lang=zh-cn'],{encoding:'utf8'}).trim();
execFileSync('montage',['-font',font,'-pointsize','18','-background','#081321','-fill','#f7dfab',
   '-title','Argos III   /   原生近轨观测仪   ·   同机位左右对照   /   '+build.slice(0,14),
   ...frames.flatMap((f,i)=>['-label',String(i+1).padStart(2,'0')+'  '+f.caption,join(dir,f.file)]),
   '-tile','4x4','-geometry','492x308+8+12','-strip',join(dir,board)]);
const proof={schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,
  routes:{[route]:{
    kind:'native-instrument',
    entry:'atlas-drift.html → 导航 card-iii → Argos III / Carina d → 4 近轨 → V 追尾 → 点击 Argos III · 晨昏线与射纹',
    exit:'科学说明 Esc 仅收起说明；滑杆 X 退出到原追尾近轨，X 恢复目录；重开后分别测试退出观测按钮及 Esc',
    reset:'目录 G → Argos III，及邻星 G → Argos III，重新打开时均为星环升起、光影 12°、4.70 ×，环星区像素摘要与首次一致',
    neighbor:'G → Argos II：近轨、母星 carina-d、卫星 card-ii；只有 card-ii 入口，无 card-iii 入口或仪器残留；再 G 回 card-iii',
    focus:'三次打开焦点均在仪器 main；按 6 禁用滑杆时焦点回 main；三次关闭均回原生 card-iii 启动按钮',
    report:await artifact('instrument.json'),
    change:{action:'图 07 → 08：破晓坑心同机位光角滑杆 7° → 45°；以下为影长/杆高读数，仪器图像实测见 comparisons[3]',
      channel:'instrument-renderer',before:shots[6].ratio,after:shots[7].ratio}
  }},frames,sheet:await artifact(board)};
await writeFile(join(dir,'native-proof.json'),JSON.stringify(proof,null,2)+'\n');
