import {seam, random, clamp} from './model.mjs';

// The first channel is displacement, GB encode two derivatives in tangent
// texture space, A is ice darkness. No downloaded textures or photo data.
export function fractureMap(n=2048) {
  const rand=random(514791);
  const seed = Float32Array.from({length:256*256},()=>rand()-.5);
  function noise(x,y) {
    const i=Math.floor(x), j=Math.floor(y);
    const a=x-i, b=y-j, t=a*a*(3-2*a), s=b*b*(3-2*b);
    const k=i&255, l=(i+1)&255, p=(j&255)*256, q=((j+1)&255)*256;
    return (seed[k+p]*(1-t)+seed[l+p]*t)*(1-s)+(seed[k+q]*(1-t)+seed[l+q]*t)*s;
  }
  const h=new Float32Array(n*n), tex=new Uint8Array(n*n*4);
  const line = Float32Array.from({length:n},(_,i)=>seam((i+.5)*2/n-1));
  const ridge = Float32Array.from({length:300},(_,i)=>{
    const d=i/60;
    return 1.3*Math.exp(-((d-1.25)**2)*3)-2.35*Math.exp(-d*d*4)+.4*Math.exp(-((d-2.24)**2)*4);
  });
  // Ridged fracture families with different ages, spacing and orientations.
  const bands=[];
  for(let k=0;k<52;k++){
    const angle=rand()*Math.PI*2;
    const freq=2.4+rand()*7, dx=Math.cos(angle), dz=Math.sin(angle), amp=(.002+rand()*.013);
    bands.push({ dx, dz, amp, offset:rand()*2-1, freq, curve:rand()*.18-.09 });
  }
  for(let j=0;j<n;j++){
    const z=(j+.5)*2/n-1;
    for(let i=0;i<n;i++){
      const x=(i+.5)*2/n-1, k=i+j*n;
      const p=noise(8*x,8*z), q=noise(16*z,16*x), a=noise(29*x+5*p,29*z+3*q);
      const u=noise(x*72+4*a,z*72+3*p), v=noise(152*x+u,152*z+q);
      const grit=noise(310*x+v,310*z+u)*.18 + noise(600*x,600*z)*.13 + (rand()-.5)*.09;
      const g=.135*noise(x*3,z*3)+.038*p+.019*q+.007*a+.002*u+.00085*v;
      let height=.73*p+.33*q+.36*a+.47*u+.34*v+1.6*grit, tint=.48+.29*p+.16*u+.18*grit;
      const X=x+g, Z=z+g*.63-.08*noise(z*3,x*3);
      for(let b=0;b<bands.length;b++){
        const w=bands[b], d=Z*w.dx+X*w.dz-w.offset;
        if(Math.abs(d)>w.amp*5+.1)continue;
        const l=X*w.dx-Z*w.dz;
        const r=Math.floor(Math.abs(d+w.curve*l*l+.009*Math.sin(l*w.freq)+a*.003)*60/w.amp);
        if(r<300) {
          const str=.16+w.amp*34;
          height+=str*ridge[r];
          tint+=(ridge[r]*.134-.085)*str;
        }
      }
      const t=z-line[i], spread=.0008*a+.00085*u+.0005*v;
      for(let b=-2;b<3;b++){
        const d=Math.abs(t+b*(.114+g)+spread+(b===0?0:q*.019));
        const r=Math.floor(d*60/(b===0 ? .016 : .008));
        if(r<300) {
          const str=clamp((.75-Math.abs(x+b*.067))*3,0,1)*(b===0?1:.53);
          height+=str*(1.1+q*.38)*ridge[r];
          tint+=str*(ridge[r]*.115-.12);
        }
      }
      if(Math.abs(t)<.05 && Math.abs(x)<.37) tint+=Math.max(0, .05-Math.abs(t))*3;
      h[k]=height;
      tex[k*4+3]=clamp(255*tint,0,255);
    }
  }
  // Composite excavations from old/large to young/small. Keep the active
  // fracture continuous, even where the surrounding ice is densely pitted.
  for(let k=0;k<4200;k++){
    const X=rand()*n, Y=rand()*n, r=n*(.001+.037/Math.sqrt(k*.18+1));
    const x=X*2/n-1, z=Y*2/n-1;
    if(Math.abs(x)<.4 && Math.abs(z-seam(x))<.026+2.4*r/n) continue;
    const f=Math.min(1,r/21+.19)*(.65+.48*rand());
    for(let j=Math.max(0,Math.floor(Y-2*r));j<=Math.min(n-1,Y+2*r);j++){
      for(let i=Math.max(0,Math.floor(X-2*r));i<=Math.min(n-1,X+2*r);i++){
        const t=Math.hypot(i-X,j-Y)/r;
        if(t>2)continue;
        const v=i+j*n;
        const w=t+.036*noise(i/7,j/7)+.028*noise(i/19,j/19);
        const rim=Math.exp(-((w-.95)**2)*62), bowl=Math.min(0,w*w-.78);
        const ejecta=.23*Math.exp(-((w-1.16)**2)*7)*noise((i-X)/(.01+t),(j-Y)/(.01+t));
        h[v]=h[v]*(1-.75*f*Math.max(0,1-w))+(1.64*rim+bowl*2.8+ejecta)*f;
        tex[4*v+3]=clamp(tex[4*v+3]+(rim*76.+bowl*29.+ejecta*240.)*f,0,255);
      }
    }
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const k=i+j*n;
    const dx=h[k+(i<n-1?1:0)]-h[k-(i>0?1:0)], dz=h[k+(j<n-1?n:0)]-h[k-(j>0?n:0)];
    tex[k*4]=clamp(h[k]*29+128,0,255);
    tex[k*4+1]=clamp(128+dx*170,0,255);
    tex[k*4+2]=clamp(128+dz*170,0,255);
  }
  return tex;
}
if(typeof self!=='undefined' && typeof document==='undefined'){
  self.onmessage=()=>{ const tex=fractureMap(); self.postMessage(tex,[tex.buffer]); };
}
