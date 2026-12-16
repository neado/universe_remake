const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export const MODEL=Object.freeze({lo:-2.5,hi:2.5,edge:1.65,maxUs:10,depthLo:.22,depthHi:.65,depth0:.30,epsilon:3.15});
export const CONTRAST=Object.freeze({ none:MODEL.epsilon, weak:4.5, strong:18 });
export const MODES=Object.freeze([['none','无反射界面'],['weak','弱介电差'],['strong','强介电差']].map(Object.freeze));
export const BEAMS=Object.freeze([[0,'双脊之间'],[1.1,'靠近界面边缘'],[2.05,'界面之外']].map(Object.freeze));
export const DEPTHS=Object.freeze([.30,.45,.65]);
const cKmUs=.299792458;
const bell=x=>Math.exp(-x*x);

export function surfaceHeight(x,y){
  // Unchanged in every radar case; visual height is in illustrative km.
  const axis=.17*Math.sin(4.6*y)+.07*Math.sin(17*y), p=x-axis;
  const pulse=.88+.12*Math.sin(12*y+.6);
  const first=.19*bell((p+.57)/.17),second=.22*bell((p-.53)/.19);
  const bed=.016*Math.sin(5.7*x+2*y)+.012*Math.sin(17.6*x-11*y)
    +.006*Math.sin(39*x+27*y)+.004*Math.sin(79*x-69*y);
  return (first+second)*pulse-.031*bell((p+.01)/.24)+bed;
}

export function reflectancePower(n1,n2){
  if(!Number.isFinite(n1)||!Number.isFinite(n2)||n1<=0||n2<=0)return 0;
  const a=Math.sqrt(n1), b=Math.sqrt(n2);
  return ((a-b)/(a+b))**2;
}

export function echoSample({x=0,depth=MODEL.depth0,mode='strong'}={}){
  x=clamp(Number.isFinite(x)?x:0,MODEL.lo,MODEL.hi);
  depth=clamp(Number.isFinite(depth)?depth:MODEL.depth0,MODEL.depthLo,MODEL.depthHi);
  mode=Object.hasOwn(CONTRAST,mode)?mode:'none';
  const shape=Math.abs(x/MODEL.edge), inside=shape<1;
  const localDepth=depth+.105*shape*shape;
  const response=mode!=='none'&&inside;
  // Relative to the surface echo, so this is only the extra ice path.
  const t=response?2*localDepth*Math.sqrt(MODEL.epsilon)/cKmUs:null;
  const power=response?reflectancePower(MODEL.epsilon,CONTRAST[mode]):0;
  return {x,depth,mode,inside,localDepth,t,power};
}
