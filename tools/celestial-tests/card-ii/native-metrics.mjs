// Measure from original viewport PNGs, never from generated color tables or a test canvas.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const sharp=createRequire(import.meta.url)('sharp');
const hash=data=>createHash('sha256').update(data).digest('hex');

export async function compare(out,frames) {
  const region=async (frame,[left,top,width,height])=>{
    const bytes=await readFile(join(out,frame.file));
    assert.equal(hash(bytes),frame.sha256);
    return sharp(bytes).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
  };
  const pairs=[];
  const test=async (a,b,action,control,roi)=>{
    const A=frames[a-1], B=frames[b-1], before=A.reading, after=B.reading;
    assert.equal(before.stop,after.stop);assert.equal(before.phase,after.phase);
    for(const key of ['canvas','plot','values','openingDeg','shiftR','mode','marker']){
      if(key===control)assert.notDeepEqual(before[key],after[key]);
      else assert.deepEqual(before[key],after[key]);
    }
    const [x,y,w,h]=before.canvas, r=.41*Math.min(w,h);
    // Preset 01: central sunward terrain, entirely inside limb, right of the
    // stationary crosshair. Probe trials use the fixed photometry panel.
    const box=roi==='terrain'?[x+.48*w+.03*r,y+.5*h-.42*r,.52*r,.9*r].map(Math.round):before[roi];
    const [p,q]=await Promise.all([region(A,box),region(B,box)]);
    const pixels=box[2]*box[3];
    assert.equal(p.length,pixels*3);assert.equal(p.length,q.length);
    let total=0,changed=0;
    for(let i=0;i<p.length;i+=3){
      let peak=0;
      for(let j=i;j<i+3;j++){
        const diff=Math.abs(p[j]-q[j]);total+=diff;peak=Math.max(peak,diff);
      }
      if(peak>=8)changed++;
    }
    const meanAbsoluteRGB=+(total/p.length).toFixed(6);
    assert(changed>pixels*(roi==='terrain'?.03:.001),action+' did not affect rendered area');
    pairs.push({action,control,frames:[A.file,B.file],before,after,roi,boxXYWH:box,
      rgbSha256:[hash(p),hash(q)],pixels,changedMaxChannelAtLeast8:changed,meanAbsoluteRGB,
      deltaTPoints:+(after.TPercent-before.TPercent).toFixed(1),
      deltaTau:+(after.tau-before.tau).toFixed(3),deltaFlux:+(after.flux-before.flux).toFixed(3)});
  };
  await test(2,3,'01：光线开角滑杆 End，28° → 80°，探针不动','openingDeg','terrain');
  await test(2,4,'01：复位后环影偏移滑杆 End，−0.14 R → +1.60 R','shiftR','terrain');
  await test(2,5,'01：复位后地貌 → 透光率伪彩','mode','terrain');
  await test(8,9,'04：画布获得焦点，Shift+↑ 两次，从明隙移至暗带','marker','plot');
  await test(10,11,'05：点击向阳月面，对照夜侧探针直射通量','marker','values');
  return pairs;
}

export async function sheet(out,frames,build){
  const W=4*434+34,H=4*323+138,layers=[];
  const label=(x,y,size,s,fill='#e5eff3')=>'<text x="'+x+'" y="'+y+'" font-family="Noto Sans CJK SC" font-size="'+size+'" fill="'+fill+'">'+s+'</text>';
  let svg='<svg width="'+W+'" height="'+H+'" xmlns="http://www.w3.org/2000/svg">';
  svg+=label(26,48,30,'ARGOS II    /    环影测光    ·    原生观测仪','#ffdc97');
  svg+=label(26,84,17,'ATLAS-ORBIT:CARD-II     /     1360 × 860     /     '+build);
  for(const [i,f] of frames.entries()){
    const left=(i%4)*434+25,top=Math.floor(i/4)*323+110;
    const input=await sharp(join(out,f.file)).resize({width:418}).png().toBuffer();
    layers.push({input,left,top});
    svg+=label(left,top+292,17,String(i+1).padStart(2,'0')+'     '+f.caption);
  }
  layers.push({input:Buffer.from(svg+'</svg>'),left:0,top:0});
  await sharp({create:{width:W,height:H,channels:3,background:'#081622'}}).composite(layers).png().toFile(join(out,'contact.png'));
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const out=process.argv[2];
  const trial=JSON.parse(await readFile(join(out,'trial.json'),'utf8'));
  const pairs=await compare(out,trial.frames);
  assert.deepEqual(pairs,trial.pairs);
  console.table(pairs.map(({action,meanAbsoluteRGB,deltaTPoints,deltaTau,deltaFlux})=>({action,meanAbsoluteRGB,deltaTPoints,deltaTau,deltaFlux})));
}
