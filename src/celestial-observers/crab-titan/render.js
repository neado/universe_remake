import { ridgeAt, SHADOW } from './model.js';
const clamp=t=>Math.min(1,Math.max(0,t));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t);};
const bell=x=>Math.exp(-x*x);
const seed=(x,y)=>((Math.imul(x+127,1741772797)^Math.imul(y+17,1335733019))>>>0)/4294967295-.5;
const rad=(x)=>.49+.22*Math.sin(.22*x+.8)+.17*Math.sin(.72*x)+.12*Math.sin(2.2*x);

// Draw a local colored illustration of the ring plane, not reconstructed
// Cassini pixels. The same ray geometry locates every raised-edge shadow.
export function drawRingStrip(ctx,state){
  const {width:w,height:h}=ctx.canvas;
  const a=ctx.createImageData(w,h), pixel=a.data;
  for(let j=0;j<h;j++){
    const y=j/(h-1), ridge=ridgeAt(y);
    const reach=state.shadow*ridge.relativeHeight;
    const shear=1.5*Math.sin(8*y)+.22*Math.sin(j*.31);
    for(let i=0;i<w;i++){
      const x=(i/(w-1)*2-1)*SHADOW.extent, anchor=x-ridge.x;
      const along=state.direction*anchor;
      const offset=x+shear;
      const grain=seed(i,j), structure=rad(offset);
      const gaps=.67*bell((offset-34)/4)+.38*bell((offset+77)/2.5)+.21*bell((offset-98)/2);
      const weave=.5+.5*Math.sin(1.4*offset+.18*j+Math.sin(y*21));
      const base=(.53+.29*structure+.18*weave+.09*grain)*(1-gaps);
      const atten=state.height>0?smooth(-.65,.42,along)*(1-smooth(reach-1.0,reach+.85,along)):0;
      const ridgeLight=state.height>0?bell((anchor+state.direction*.65)/1.1)*(.22+1.02*ridge.relativeHeight)
        *smooth(0,.29,state.height):0;
      const brightness=base*(1-.82*atten);
      const warm=smooth(-87,54,offset), color0=160+56*warm;
      const idx=(j*w+i)*4;
      pixel[idx]=12+1.34*brightness*color0+73*ridgeLight;
      pixel[idx+1]=15+brightness*(145+24*warm)+51*ridgeLight;
      pixel[idx+2]=26+brightness*(193-44*warm)+35*ridgeLight;
      pixel[idx+3]=255;
    }
  }
  ctx.putImageData(a,0,0);
}

export function sectionProjection(state){
  const baseY=129,zeroX=290,vertical=62,scale=1.66;
  const edge=SHADOW.extent;
  const visibleLength=Math.min(state.shadow,edge);
  const source=zeroX-state.direction*125;
  const top=baseY-state.height*vertical;
  const tip=zeroX+state.direction*visibleLength*scale;
  const tipY=state.shadow>0?baseY-(1-visibleLength/state.shadow)*state.height*vertical:baseY;
  const sourceY=state.height>0?top-(125/scale)*state.tan*vertical:baseY-(125/scale)*state.tan*vertical;
  return {zeroX,baseY,top,tip,tipY,source,sourceY,clipped:state.shadow>edge};
}
