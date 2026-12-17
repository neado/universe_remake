import {camera,radians} from './model.js';

// Fixed-seed periodic lattice noise. Coordinates remain locked to the object.
function random(seed) {
  let state=seed;
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}
const next=random(9147);
const lattice=Float32Array.from({length:65536},()=>next());
function noise(x,y) {
  const i=Math.floor(x),j=Math.floor(y);
  const a=i&255,b=(i+1)&255,k=(j&255)<<8,l=((j+1)&255)<<8;
  let u=x-i,v=y-j;
  u*=u*(3-2*u); v*=v*(3-2*v);
  return (lattice[a+k]*(1-u)+lattice[b+k]*u)*(1-v)+(lattice[a+l]*(1-u)+lattice[b+l]*u)*v;
}
function cloud(x,y,levels=5) {
  let value=0,a=.54;
  for(let i=0;i<levels;i++) {
    value+=a*noise(x,y);
    const z=x;
    x=1.72*x+1.17*y+27.19; y=1.72*y-1.17*z+6.8;
    a*=.49;
  }
  return value;
}
const sq=x=>x*x;
const bell=x=>Math.exp(-x*x);
const clip=t=>Math.max(0,Math.min(1,t));
const curve=t=>255*(1-Math.exp(-Math.max(0,t)/255));

function glow(g,x,y,r,color) {
  const grad=g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,color); grad.addColorStop(1,'transparent');
  g.fillStyle=grad; g.fillRect(x-r,y-r,2*r,2*r);
}
function sky(g,w,h) {
  const grainSource=random(583);
  const field=g.createImageData(w,h), pixels=field.data;
  for(let y=0,n=0;y<h;y++) for(let x=0;x<w;x++,n+=4) {
    const u=x/w, v=y/h;
    const a=cloud(4*u,2.7*v), b=cloud(9*u+1.5*a,5*v+.6*a);
    const lane=v-.6*u-.21+.46*(a-.5);
    const mist=bell(lane/.26)*sq(Math.max(0,b-.2))*6;
    const dark=bell((lane+.09+.13*(b-.5))/.046);
    const warm=bell((u-.25)/.37);
    const dust=mist*(1-.87*dark);
    const grain=(grainSource()-.5)*3;
    pixels[n]=2+grain+(8+13*warm)*dust;
    pixels[n+1]=6+grain+(13-6*warm)*dust;
    pixels[n+2]=16+grain+(27-14*warm)*dust;
    pixels[n+3]=255;
  }
  g.putImageData(field,0,0);
  g.globalCompositeOperation='lighter';
  const rnd=random(30908), s=w/1440;
  for(let i=0;i<6150;i++) {
    const x=rnd()*w,y=rnd()*h,b=Math.pow(rnd(),7);
    const size=(.48+1.36*b)*s;
    const rgb=rnd()>.69?'255,214,163':'170,211,255';
    if(b>.87) glow(g,x,y,size*4,'rgba('+rgb+','+(.11+b*.13)+')');
    if(b>.983) {
      glow(g,x,y,size*7,'rgba('+rgb+',.16)');
      g.fillStyle='rgba('+rgb+',.26)';
      g.fillRect(x-size*3,y-.33,size*6,.66); g.fillRect(x-.33,y-size*4,.66,size*8);
    }
    g.fillStyle='rgba('+rgb+','+(.15+b*.82)+')';
    g.fillRect(x-size*.5,y-size*.5,size,size);
  }
  g.globalCompositeOperation='source-over';
}

// A ragged two-lobe relief with softer central saddle and terraced pits.
// This synthetic elevation field is used by both lighting and visibility.
function relief(x,y) {
  const plates=cloud(x*5,y*5), scar=cloud(x*13,y*13,6);
  const i=x+.097*(plates-.5), j=y+.13*(scar-.5);
  const a=1-sq((i+.405)/.67)-sq((j-.125)/.72);
  const b=1-sq((i-.493)/.59)-sq((j+.19)/.524);
  const c=1-sq((i-.05)/.54)-sq((j+.065)/.392);
  const envelope=Math.max(.49*a,.31*b,.16*c)+.205*(plates-.49)+.046*(scar-.5);
  if(envelope<=0) return -2;
  const pits=Math.max(0,.39-scar);
  const strata=Math.abs(Math.sin(39*(Math.sqrt(envelope)+i*.41+plates*.39)));
  return Math.sqrt(envelope)+.087*(scar-.5)-pits*.32+.018*strata;
}
function rock(pixels,w,h,cam,phase) {
  const {r,c,d,px,py}=cam;
  const {cos,sin,sqrt,max}=Math;
  const alt=radians(phase), slope=Math.tan(alt);
  const x0=max(0,Math.floor(px-1.42*r)), x1=Math.min(w,Math.ceil(px+1.42*r));
  const y0=max(0,Math.floor(py-1.42*r)), y1=Math.min(h,Math.ceil(py+1.42*r));
  let direct=0,visible=0;
  const z=new Float32Array(w*h).fill(-2);
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
    const a=(x-px)/r, b=(y-py)/r;
    z[y*w+x]=relief(c*a+d*b,c*b-d*a);
  }
  for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
    const i=y*w+x,h0=z[i];
    if(h0<0)continue;
    visible++;
    const dx=x+1<w?z[i+1]-h0:0, dy=y+1<h?z[i+w]-h0:0;
    const nx=dx*r,ny=dy*r;
    const lambert=max(0,((nx*c+ny*d)*cos(alt)+sin(alt))/sqrt(1+nx*nx+ny*ny));
    let light=lambert;
    if(light>0) for(let a=2;a<2.5*r;a=a*1.18+.52) {
      const xx=Math.round(x-c*a),yy=Math.round(y-d*a);
      if(xx<0||yy<0||xx>=w||yy>=h) break;
      if(z[yy*w+xx]>h0+slope*a/r+.002) { light*=.045;break; }
    }
    if(light>0 && light===lambert) direct++;
    const u=((x-px)*c+(y-py)*d)/r, v=((y-py)*c-(x-px)*d)/r;
    const flecks=cloud(u*56,v*56,4);
    const frost=clip((noise(u*6,v*6)+.96*flecks-1.27)*4);
    const ambience=(.22+.78*h0)*(.45+.83*flecks);
    const luminance=light*(.48+.75*flecks+.68*frost);
    pixels[4*i]=3+ambience*9+202*luminance;
    pixels[4*i+1]=7+ambience*17+(186+20*frost)*luminance;
    pixels[4*i+2]=13+ambience*29+(167+65*frost)*luminance;
  }
  return visible?direct/visible:null;
}

function gas(g,w,h,cam,state) {
  const {c,d,px,py,lengthPx:L,cut,m,r}=cam;
  const block=g.getImageData(0,0,w,h), p=block.data;
  const near=state.sight>=3;
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i+=4) {
    const u=(c*(x-px)+d*(y-py))/L, v=(c*(y-py)-d*(x-px))/L;
    let ions=0, dust=0, halo=0, jet=0;
    if(!near) {
      const t=Math.max(.0001,u), dist=Math.hypot(u,v);
      const on=clip(1+u/.016)*clip((1.23-u)*2.1);
      if(on && state.sight!==2) {
        const width=.006+.038*t;
        const z=v/width;
        // Filaments bend together without moving the analytic reference axis.
        const wave=(state.ripple/60)*(.62*(cloud(13*t,z*.22)-.5)+.13*Math.sin(38*t+1.2*z));
        const fil=z-wave;
        const veins=cloud(t*7,fil*13+4*noise(t*12,fil*2));
        const braid=cloud(t*12,fil*3+t*5);
        const field=.12*bell(z*.37)+bell(fil*.76)*(.19+4*sq(veins)*braid)+
          .87*bell((fil+.14)*4)+.84*bell((fil-.26)*5);
        ions=on*field*(1.1-.57*t)*(.82+.43*noise(29*t,z))*(state.sight===1?1.45:1);
      }
      if(on && state.sight!==1) {
        const width=.009+t*(.035+.088*Math.abs(m));
        const z=(v-cut.k*t*t)/width;
        const grain=cloud(7*t,z*3);
        const shell=z+.24*(grain-.5);
        const stream=cloud(4*t,shell*15+2*t);
        const bands=.93*bell(shell)+.31*bell(4*(shell-.59))+.24*bell(5*(shell+.94));
        dust=on*bands*(.45+2.2*grain*stream)*(.98-.47*t)*(state.sight===2?1.39:1);
      }
      halo=(state.sight===0?1:0)*(.22*bell(dist/.151)+1.72*bell(dist/.04)+4.5*bell(dist/.010));
    } else {
      const a=u*L/r,b=v*L/r,dist=Math.hypot(a,b);
      const theta=Math.atan2(b,-a);
      const structure=cloud(.8*a,.8*b);
      const fall=1/(.67+.23*dist+.012*dist*dist);
      const ripple=.072*Math.cos(6*dist+3*theta+2*structure);
      // Deeper exposures show the outer coma; inner frames instead expose the rock.
      const exposure=state.sight===3?.86:.52;
      halo=(.37+.65*structure+ripple)*fall*exposure;
      const angle=theta+.035*(structure-.5)+.021*dist;
      const strands=cloud(angle*52,dist*.68,5);
      jet=(bell((angle-.21)*12)+.64*bell((angle-.34)*27)+.55*bell((angle+.6)*8)+
        .47*bell((angle-.76)*14)+.28*bell((angle+.09)*9))*
        (.14+3.4*strands*strands)*fall;
      dust=fall*(.17+.23*structure)*exposure;
      ions=clip(a)*bell((b-.14*a)/(1.1+.36*a))*fall*(.35+.44*structure)*exposure;
    }
    const ice=jet*164, neutral=dust*168;
    p[i]=curve(p[i]+ions*36+neutral+halo*64+ice);
    p[i+1]=curve(p[i+1]+ions*140+neutral*.79+halo*205+ice*1.34);
    p[i+2]=curve(p[i+2]+ions*375+neutral*.53+halo*271+ice*1.60);
  }
  const direct=near?rock(p,w,h,cam,state.phase):null;
  g.putImageData(block,0,0);
  return direct;
}

function grains(g,w,h,cam,sight) {
  const rnd=random(840),s=Math.min(w/1400,h/780);
  const near=sight>=3;
  g.globalCompositeOperation='lighter';
  if(sight===0) {
    const {px,py}=cam;
    glow(g,px,py,.13*w,'rgba(83,219,188,.29)');
    glow(g,px,py,.023*w,'rgba(190,255,255,.9)');
  }
  if(sight!==1) for(let i=0;i<(near?980:4000);i++) {
    const u=rnd()*1.13;
    let x,y;
    if(near) {
      x=rnd()*w; y=rnd()*h;
      if(Math.hypot(x-cam.px,y-cam.py)<cam.r*1.14) continue;
    } else {
      const v=cam.cut.k*u*u+(rnd()+rnd()+rnd()-1.5)*(.047+.26*Math.abs(cam.m))*u;
      [x,y]=cam.point(u,v);
    }
    const size=(.45+Math.pow(rnd(),9)*(near?4:1.55))*s;
    const alpha=.1+.59*rnd();
    g.fillStyle=near?'rgba(177,227,255,'+alpha+')':'rgba(245,189,142,'+alpha+')';
    if(size>1.65) {
      g.beginPath();g.arc(x,y,.47*size,0,2*Math.PI);g.fill();
    } else g.fillRect(x,y,size,size*.84);
    if(size>2.2*s) glow(g,x,y,size*3,'rgba(165,206,244,.17)');
  }
  g.globalCompositeOperation='source-over';
}

export function createRenderer(canvas) {
  const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  const backgrounds=[];
  return function render(w,h,state) {
    // Retain one full-size plate and one fast preview for slider scrubbing.
    const slot=w<=470?0:1;
    let background=backgrounds[slot];
    if(!background||background.width!==w||background.height!==h) {
      background=backgrounds[slot]=document.createElement('canvas');
      background.width=w;background.height=h;
      sky(background.getContext('2d'),w,h);
    }
    if(canvas.width!==w||canvas.height!==h) {canvas.width=w;canvas.height=h;}
    g.drawImage(background,0,0);
    const cam=camera(w,h,state);
    const direct=gas(g,w,h,cam,state);
    grains(g,w,h,cam,state.sight);
    return direct;
  };
}
