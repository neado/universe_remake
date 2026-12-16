// Qualitative, deliberately stylized teaching picture. Only the dust's
// relative directional multiplier is computed by the analytical instrument.
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const smooth=(l,h,x)=>{const t=clamp((x-l)/(h-l));return t*t*(3-2*t);};
const pulse=(x,p,w)=>Math.exp(-(((x-p)/w)**2));
const fract=x=>x-Math.floor(x);

export function buildHaloIllustration(canvas) {
  const g=canvas.getContext('2d',{alpha:false});
  const W=canvas.width,H=canvas.height,n=W*H;
  const im=g.createImageData(W,H), out=im.data;
  // Fixed tilted illustrative ring and viewing direction. No native camera,
  // source ray-tracing, scattering order, or tested dust density is implied.
  const angle=.17, c=Math.cos(angle),s=Math.sin(angle), flattened=.43;
  const zfactor=-Math.sqrt(1-flattened**2), R=H*.228;
  const X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n),
    near=new Float32Array(n),sphere=new Float32Array(n),dust=new Float32Array(n),
    dense=new Float32Array(n),shade=new Float32Array(n),stars=new Float32Array(n);
  for(let i=0;i<n;i++){
    const x=(i%W+.5-W*.495)/R,y=(i/W|0)+.5-H*.49, y0=y/R;
    X[i]=c*x-s*y0;Y[i]=s*x+c*y0;
    const yr=Y[i]/flattened;
    Z[i]=yr*zfactor;
    const sr2=X[i]**2+Y[i]**2,r=Math.hypot(X[i],yr);
    near[i]=sr2<1.021?Math.sqrt(Math.max(0,1-sr2)):-100;
    sphere[i]=1-smooth(.977,1.021,sr2);
    const az=Math.atan2(yr,X[i]);
    const grain=fract(Math.sin(i*23.713+17.31)*34171.321);
    const gaps=(1-.87*pulse(r,1.86,.028))*(1-.63*pulse(r,2.108,.018))
      *(1-.52*pulse(r,1.49,.014))*(1-.82*pulse(r,2.279,.017));
    const zones=(.22+.35*pulse(r,1.66,.16)+.33*pulse(r,2.03,.19));
    dense[i]=zones*gaps*smooth(1.25,1.295,r)*(1-smooth(2.39,2.45,r))
      *(.79+.11*Math.sin(r*165)+.048*Math.sin(r*535)+grain*.14);
    dust[i]=(.64*pulse(r,2.58,.026)+.4*pulse(r,2.76,.044)+.28*pulse(r,2.985,.105)+.17*pulse(r,2.54,.22))
      *(.85+.15*Math.sin(az*2+r*5))*(.83+.18*grain+(grain>.988?.42:0));
    const bands=(.62+.16*Math.sin(Y[i]*39+.55*Math.sin(X[i]*4.7+Y[i]*3))
      +.09*Math.sin(Y[i]*77+X[i]*2.8)+.04*Math.sin(Y[i]*155+Math.cos(X[i]*9)));
    shade[i]=bands;
    stars[i]=.05*pulse(x*.33+y*.0003,-.4,.67)*pulse(y0,.30,.9)
      +(grain>.9975?.32*((grain-.9975)/.0025)**1.9:0);
  }
  return function draw(sample){
    const a=sample.phase*Math.PI/180,Lx=-Math.sin(a),Lz=Math.cos(a);
    const boost=Math.log1p(sample.enhancement*.58)*1.17;
    const denseLight=.17+.77*(.5+.5*Lz);
    for(let i=0;i<n;i++){
      const sparkle=stars[i];
      let r=8+139*sparkle, green=11+173*sparkle, blue=19+211*sparkle;
      if(sphere[i]>0){
        const z=Math.max(0,near[i]),mu=Math.max(0,Lx*X[i]+Lz*z);
        const day=Math.pow(mu,.82),band=shade[i];
        const rim=(1-z)**4*(.13+.87*day);
        let pr=14+(193+41*band)*band*day+48*rim,
            pg=19+(161+53*band)*band*day+39*rim,
            pb=27+(115+47*band)*band*day+24*rim;
        const v=sphere[i];r+=(pr-r)*v;green+=(pg-green)*v;blue+=(pb-blue)*v;
      }
      if((dust[i]>0.001||dense[i]>0.001) && (sphere[i]<.015 || Z[i]>near[i])){
        const ringY=Y[i]/flattened;
        const proj=X[i]*Lx+Z[i]*Lz;
        const closest2=X[i]**2+ringY**2-proj**2;
        const shadow=proj<0 ? .13+.87*smooth(.80,1.16,closest2) : 1;
        const opacity=clamp(dense[i]*1.22);
        const den=dense[i]*denseLight*shadow;
        const minBlend=opacity*(.64+.24*shadow);
        r=r*(1-minBlend)+205*den;
        green=green*(1-minBlend)+161*den;
        blue=blue*(1-minBlend)+114*den;
        const glow=dust[i]*boost*shadow;
        r+=194*glow;green+=221*glow;blue+=221*glow;
      }
      const j=i*4;
      out[j]=r;out[j+1]=green;out[j+2]=blue;out[j+3]=255;
    }
    g.putImageData(im,0,0);
  };
}
