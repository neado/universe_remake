const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const SHADOW = Object.freeze({
  angleMin:.25,angleMax:10,initialAngle:.8,heightMax:1.2,initialHeight:.6,extent:150,
});
export const ANGLES=Object.freeze([.35,.8,4]);
export const HEIGHTS=Object.freeze([0,.6,.9]);

export function ringRidgeExperiment(raw={}) {
  const b=clamp(Number.isFinite(raw.angle)?raw.angle:SHADOW.initialAngle,SHADOW.angleMin,SHADOW.angleMax);
  const h=clamp(Number.isFinite(raw.height)?raw.height:SHADOW.initialHeight,0,SHADOW.heightMax);
  const dir=raw.direction===-1?-1:1;
  const tan=Math.tan(b*Math.PI/180);
  return {angle:b,height:h,direction:dir,shadow:h/tan,signedShadow:dir*h/tan,tan};
}

export function estimateRidgeHeight(length,angle){
  if(!Number.isFinite(length)||length<0)return null;
  return length*ringRidgeExperiment({angle}).tan;
}

export function ridgeAt(y){
  const p=y-.5;
  // The ruler's y=.5 cross-section always intersects the representative H.
  const texture=(.53+.15*Math.cos(18*p)+.21*Math.cos(63*p)+.11*Math.cos(124*p))
    *(.88+.12*Math.cos(6*p));
  return {x:4.3*Math.sin(10*p)+1.9*Math.sin(34*p),relativeHeight:clamp(texture,.14,1)};
}

export function sampleShadow(x,y,state){
  const ridge=ridgeAt(y), distance=state.direction*(x-ridge.x);
  return state.height>0&&distance>=0&&distance<state.shadow*ridge.relativeHeight;
}
