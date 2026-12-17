// Independent measurements on unmodified full-screen browser PNGs using ImageMagick.
// xywh is in physical viewport pixels, top-left origin. No HUD, labels or slider.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const round = n=>+n.toFixed(4);
export function sample(input,[x,y,w,h]) {
  const bytes = Buffer.isBuffer(input);
  const rgb=execFileSync('convert',[bytes?'png:-':input,'-crop',w+'x'+h+'+'+x+'+'+y,'+repage','-depth','8','RGB:-'],
    {input:bytes?input:undefined,maxBuffer:w*h*3+8192});
  assert.equal(rgb.length,w*h*3);
  return rgb;
}
export function measure(rgb) {
  let sum=0, dark=0;
  for(let i=0;i<rgb.length;i+=3){
    const luma=rgb[i]*.2126 + rgb[i+1]*.7152 + rgb[i+2]*.0722;
    sum+=luma;
    if(luma<45)dark++;
  }
  return {rgbSHA256:createHash('sha256').update(rgb).digest('hex'),
    luma:round(3*sum/rgb.length),percentBelow45:round(300*dark/rgb.length)};
}
export function compare(before,after,xywh) {
  const a=sample(before,xywh), b=sample(after,xywh);
  let abs=0, changed=0;
  for(let i=0;i<a.length;i+=3){
    const dr=Math.abs(a[i]-b[i]),dg=Math.abs(a[i+1]-b[i+1]),db=Math.abs(a[i+2]-b[i+2]);
    abs+=dr+dg+db;
    if(Math.max(dr,dg,db)>=8)changed++;
  }
  const result={before:measure(a),after:measure(b),xywh,pixels:a.length/3,changed,
    percentChanged:round(300*changed/a.length),maeRGB:round(abs/a.length)};
  assert.ok(result.percentChanged>1 && result.maeRGB>1, 'No visible ROI change: '+JSON.stringify(result));
  return result;
}
