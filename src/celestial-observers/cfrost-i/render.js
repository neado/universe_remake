import { MODEL, echoSample, surfaceHeight } from './model.js';
const bell=x=>Math.exp(-x*x);
const clamp=x=>Math.max(0,Math.min(1,x));
const ripple=(i,j)=>((Math.imul(i+817,23935121)^Math.imul(j+71,939727127))>>>0)/4294967295-.5;
const xAt=(i,w)=>MODEL.lo+(MODEL.hi-MODEL.lo)*i/(w-1);
export const beamPct=x=>100*(x-MODEL.lo)/(MODEL.hi-MODEL.lo);
export const timePct=t=>100*t/MODEL.maxUs;

export function drawSurface(ctx){
  const {width:w,height:h}=ctx.canvas,im=ctx.createImageData(w,h),a=im.data;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=xAt(i,w), y=j/(h-1), z=surfaceHeight(x,y);
    const slope=(surfaceHeight(x+.013,y)-surfaceHeight(x-.013,y))/.026;
    const cross=(surfaceHeight(x,y+.008)-surfaceHeight(x,y-.008))/.016;
    const light=clamp((.60-.61*slope+.14*cross)/Math.sqrt(1+slope*slope+cross*cross*.11));
    const frost=.48+.25*Math.sin(16*x+13*y)+.18*Math.cos(37*x-24*y);
    const stripe=bell((x-.63*Math.sin(9*y+1)-.68)/.035)*.18
      +bell((x+.62*Math.sin(8.5*y)-.94)/.029)*.15;
    const r=i+ j*w, k=4*r;
    const l=.16+.90*light+.10*frost+.09*ripple(i,j)-stripe;
    const peak=clamp(z/.21);
    a[k]=18+194*l+24*peak; a[k+1]=31+203*l+12*peak;
    a[k+2]=61+173*l+13*peak; a[k+3]=255;
  }
  ctx.putImageData(im,0,0);
}

export function drawRadargram(ctx,depth,mode){
  const {width:w,height:h}=ctx.canvas,im=ctx.createImageData(w,h),a=im.data;
  for(let i=0;i<w;i++){
    const x=xAt(i,w), result=echoSample({x,depth,mode});
    const envelope=result.inside?clamp((1-Math.abs(x/MODEL.edge))*.12*100):0;
    for(let j=0;j<h;j++){
      const t=j/(h-1)*MODEL.maxUs;
      const surface=.80*bell((t-.04)/.16)+.22*bell((t-.39)/.15);
      const sub=result.t===null?0:Math.sqrt(result.power)*envelope
        *(1.9*bell((t-result.t)/.21)+.58*bell((t-result.t-.40)/.16));
      const grid=(j%25===0?.019:0)+(i%60===0?.012:0);
      const l=Math.max(0, .022+.018*Math.cos(j*.48+i*.05)+.04*ripple(i,j)+grid);
      const k=(i+j*w)*4;
      a[k]=8+90*l+141*surface+250*sub;
      a[k+1]=18+140*l+188*surface+174*sub;
      a[k+2]=36+171*l+211*surface+204*sub;
      a[k+3]=255;
    }
  }
  ctx.putImageData(im,0,0);
}
