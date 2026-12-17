// Original, deterministic 2-D optical study. Not a Kerr ray tracer.
import { belt, gradient, cameraParallax } from './model.js';
const {abs,sin,cos,exp,sqrt,min,max,pow,PI} = Math;
const clamp = n => max(0,min(1,n));
function random(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
}
const lattice = Float32Array.from({length:65536},random(0xa17));
function noise(x,y) {
  const i = Math.floor(x), j = Math.floor(y);
  x-=i; y-=j;
  x=x*x*(3-2*x); y=y*y*(3-2*y);
  const a = (j&255)*256, b = ((j+1)&255)*256;
  const u = i&255, v = (i+1)&255;
  return (lattice[a+u]*(1-x)+lattice[a+v]*x)*(1-y)+(lattice[b+u]*(1-x)+lattice[b+v]*x)*y;
}
function fbm(x,y) {
  return .46*noise(x,y)+.26*noise(2.11*x,2.17*y)+.153*noise(4.24*x,4.7*y)
    +.083*noise(9.18*x,9.42*y)+.048*noise(21*x,19*y);
}
function sheet(w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas.getContext('2d');
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'c0'); g.addColorStop(.18,color+'45'); g.addColorStop(1,color+'00');
  c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
}

// Approximate bent rear and lower images in polar coordinates. Different
// frequencies along/across a strand retain detail in foreshortened regions.
function strand(x,v,grain) {
  if (abs(v)>4.6) return 0;
  const bend=v+.75*(noise(x*.74,v*.78)-.5)+.17*(noise(x*4,v*4)-.5);
  const braided=fbm(2*x+12*grain,7.6*bend+grain);
  const fine=noise(11*x,36*bend);
  const texture=pow(.23+1.14*braided+.36*fine,3);
  return exp(-v*v*1.14)*texture+.13*exp(-abs(v)*.83);
}
function sky(c,W,H,cx,cy,R,angle,seed,exposure) {
  const ca=cos(angle),sa=sin(angle),rnd=random(seed);
  const image=c.createImageData(W,H), pixels=image.data;
  let p=0;
  for(let j=0;j<H;j++) for(let i=0;i<W;i++) {
    const dx=(i-cx)/R, dy=(j-cy)/R;
    const x=dx*ca+dy*sa,y=dy*ca-dx*sa;
    const r=sqrt(x*x+y*y), ax=abs(x);
    // A cold, marbled dust wall behind the source, cut by dark filaments.
    const t=(i+j*.6)/H*2.1+seed, u=(j-i*.31)/H*3.8;
    const cloud=fbm(t,u), dust=fbm(2*t+2.3*cloud,3*u+4*cloud);
    const filaments=pow(clamp(1-abs(cloud+.27*dust-.748)*2.44),4);
    const extinction=.19+.81*clamp((dust-.26)*2.4);
    const density=.63+.37*noise(t*.56,u*.73);
    const emission=(4*cloud+filaments*37)*extinction*density;
    const visibility=clamp((r-.985)*34);
    const skyLight=emission*visibility;
    const grain=rnd()-.5;
    const near=1/(1+ax*ax*ax*ax*.040);
    const speed=1.08-.62*x/(1+ax);
    // Continue the arch into each wing with matching value and slope.
    const rearY=ax<1.08 ? sqrt(1.29-x*x*.91)+.065 : .108+.435/(1+4.73*(ax-1.08));
    const v=(y+rearY)/(.117+.039*ax);
    const rear=strand(x,v,0)*clamp(1.4-ax*.22);
    const bottom=strand(x,(y+.065-sqrt(max(0,1.078-x*x*.73)))/(.064+.018*ax),3)*clamp((1.25-ax)*10);
    const ring=exp(-abs(r-1)*min(R*.77,148))*(.53+.47*speed)
      +.09*exp(-abs(r-1.02)*29);
    const forward=(y-.14-.094*exp(-x*x*.76))/(.069+.033*ax);
    const disk=strand(x,forward,5.1);
    const flux=(disk*1.24+(rear*1.12+bottom*.82)*visibility)*speed*near+ring;
    const haze=near*speed*(.118*exp(-2.6*abs(y))+.16*exp(-2.7*abs(r-1.22)))*visibility;
    const hazeTop=haze*(.9+.45*dust);
    const amber=(flux+hazeTop)*exposure, warmth=clamp(.47+x*.18);
    const hot=clamp((amber-1.04)*.36);
    const floor=grain*(1.4+skyLight*.107);
    pixels[p++]=2+floor+skyLight*.65+251*(1-exp(-amber*1.9));
    pixels[p++]=3+floor+skyLight*.92+247*(1-exp(-amber*(1.08-warmth*.29+hot*.48)));
    pixels[p++]=7+floor+skyLight*1.53+238*(1-exp(-amber*(.77-warmth*.55+hot*.63)));
    pixels[p++]=255;
  }
  c.putImageData(image,0,0);
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<W*H*.0031;i++){
    const x=rnd()*W,y=rnd()*H;
    if((x-cx)**2+(y-cy)**2<(R*1.03)**2)continue;
    const magnitude=pow(rnd(),8);
    const s=.23+magnitude*.71;
    const color=rnd()>.23?'#c8d9ff':'#ffdfc9';
    c.globalAlpha=.26+magnitude*.56;
    if(magnitude>.92)glow(c,x,y,s*4.6,color);
    c.fillStyle=color; c.fillRect(x,y,s,s);
    if(magnitude>.994) {
      c.globalAlpha=.28;
      c.fillRect(x-6,y,13,.6); c.fillRect(x,y-4,.6,9);
      glow(c,x,y,11,color);
    }
  }
  c.restore();
}

// A local orthographic height field per fragment. Angular distortion is
// anchored to the body. Crater rims, self-shadow and the normal map all
// sample the same height field, including on the small debris sprites.
function fragment(size, seed, hero=false) {
  const c=sheet(size,size), image=c.createImageData(size,size);
  const heights=new Float32Array(size*size);
  const rnd=random(seed), phase=rnd()*PI*2;
  const mid=size/2;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const a=(x-mid)/mid, b=(y-mid)/mid;
    const u=a*.975+b*.16, v=b*1.18;
    const radial=u*u+v*v;
    if (radial>1)continue;
    const theta=Math.atan2(v,u);
    const rough=fbm(u*3+seed,v*3);
    const shape=.704+min(1,1.62*radial)*(.085*cos(3*theta+phase)+.073*sin(5*theta+seed)
      +.047*sin(9*theta+seed)+.034*cos(11*theta+phase));
    const scar=.034*sin(14*u+7.5*v)+.028*cos(21*u-9*v);
    const skin=shape-radial+.39*(rough-.5)+scar;
    if (skin<=0)continue;
    const crag=abs(fbm(u*17+seed,v*21+2*rough)-.45);
    const fold=abs(noise(7*u+seed+rough,9*v)-.56);
    const base=.08+.79*sqrt(skin);
    const foldV=v+.38*u+.24*(rough-.53);
    const rift=hero ? .073*exp(-abs(foldV+.046)*17)*clamp((rough-.25)*3.15):0;
    const strata=hero ? .024*(noise(8*u+seed,27*foldV)-.5):0;
    heights[y*size+x]=base+strata-rift+.062*fold+.119*crag+.013*(noise(u*81,v*88)-.5);
  }
  const impacts=size<70?16:246;
  for(let k=0;k<impacts;k++){
    const cx=k===0?mid*1.38:rnd()*size,cy=k===0?mid*.765:rnd()*size;
    const radius=(k===0?(hero?.205:.128):.009+.106*pow(rnd(),6))*mid;
    if(radius<1.2)continue;
    const d=radius*1.4;
    for(let j=max(1,Math.floor(cy-d));j<min(size-1,cy+d);j++){
      for(let i=max(1,Math.floor(cx-d));i<min(size-1,cx+d);i++){
        const t=j*size+i;
        if(!heights[t])continue;
        const q=((i-cx)**2+1.32*(j-cy)**2)/radius**2;
        heights[t]+=radius/mid*(.226*exp(-18*(q-.93)**2)-.42*max(0,1-q)**2);
      }
    }
  }
  // Light arrives from +x; rotate the sprite toward the disk while drawing.
  for(let y=1;y<size-1;y++){
    let horizon=0;
    for(let x=size-2;x>=1;x--){
      const t=y*size+x, h=heights[t];
      horizon-=.17/mid;
      if(!h)continue;
      const nx=.5*mid*(heights[t-1]-heights[t+1]);
      const ny=.5*mid*(heights[t-size]-heights[t+size]);
      const nz=1/sqrt(1+nx*nx+ny*ny);
      const terrain=.68+.49*noise(x/mid*26,y/mid*32)+.34*(rnd()-.5);
      const shadow=clamp(1+(h-horizon)*mid*.59);
      horizon=max(h,horizon);
      const warm=terrain*clamp((nx-.34)*nz)*(.046+.954*shadow);
      const fill=terrain*clamp((-nx-.58*ny+.16)*nz)*(.31+.69*h);
      const edge=heights[t+1]===0||heights[t+2]===0 ? clamp((x-mid*.66)/mid) : 0;
      image.data[t*4]=6+warm*241+fill*32+edge*182;
      image.data[t*4+1]=8+warm*183+fill*44+edge*111;
      image.data[t*4+2]=12+warm*133+fill*66+edge*59;
      image.data[t*4+3]=255;
    }
  }
  c.putImageData(image,0,0);
  return c.canvas;
}

function place(c,sprite,x,y,r,angle){
  c.save();
  c.translate(x,y); c.rotate(angle);
  c.drawImage(sprite,-r,-r,2*r,2*r);
  c.restore();
}

// Each plane is an extended, cached image. Distant silhouettes, two
// offset midground lanes and the reference boulder project independently.
function lane(c,W,H,cx,cy,view,atlas,offset,far,portrait) {
  const [zero,incline,bow,scatter]=view.lane;
  const rnd=random(view.rock[3]+(far?23:47));
  const yAt=(t,b)=>(zero+t*incline+t*t*bow+b*(far?.074:.13)*(1-.40*t)-(portrait?.1:0))*H;
  const boulderCount=far?338:belt.count-1-338;
  const thickness=far?scatter*.99:scatter*.72;
  const source=view.exposure??1;
  const clusters=far?7200:2350;
  for(let j=0;j<clusters;j++){
    const t=rnd()*1.75-.875, x=offset+W*(t+.5);
    const width=1+.35*sin(t*19);
    const f=rnd()+rnd()+rnd()+rnd()-2;
    const lobe=j%3===0?1:0;
    const y=yAt(t,lobe)+H*thickness*width*(f+.16*sin(t*42));
    c.fillStyle=rnd()>(far?.32:.56)?'#a78467':'#a2aed1';
    const d=pow(rnd(),2)*(far?.82:1.39)+.29;
    c.globalAlpha=(.055+rnd()*.47)*(far?.81:1)*(source*.65+.35);
    c.fillRect(x,y,d*(far?1:1.45),d*.62);
  }
  for(let k=0;k<boulderCount;k++){
    const t=rnd()*1.64-.82, x=offset+W*(t+.5);
    const z=k/boulderCount, lobe=k%3===0?1:0;
    const y=yAt(t,lobe)+H*thickness*(rnd()+rnd()+rnd()-1.5)*(1+z);
    const r=max(1.35,H*(far ? .0017+pow(z,3)*.0082 : .006+pow(z,3)*.026)*(.48+rnd()));
    const a=Math.atan2(cy-y,cx+offset-x);
    c.globalAlpha=(far?.69:.99)*(source*.46+.54);
    place(c,atlas[k%atlas.length],x,y,r,a+rnd()*.7-.35);
  }
  c.globalAlpha=1;
}

function arrows(c,x,y,r,a,k,H) {
  c.save();
  c.translate(x,y); c.rotate(a);
  c.lineWidth=max(1.5,H/390); c.lineCap='round';
  c.shadowColor='#040506'; c.shadowBlur=4;
  for (let i=0;i<4;i++) {
    const radial=i%2===0;
    const length=(radial?k.radial:-k.transverse)*H*.049;
    const head=.009*H, radius=r*1.04;
    const tip=radial?radius+length:radius;
    const tail=radial?radius:radius+length;
    c.strokeStyle=radial?'#ffe0a4':'#8bf0fd';
    c.beginPath(); c.moveTo(tail,0); c.lineTo(tip,0);
    c.moveTo(tip+(radial?-head:head),-head*.61); c.lineTo(tip,0); c.lineTo(tip+(radial?-head:head),head*.61);
    c.stroke(); c.rotate(PI/2);
  }
  c.restore();
}

// The renderer never regenerates optical or rock assets per animation
// frame. Only position, scale, occlusion and arrow geometry change.
export function createField(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  const atlas=Array.from({length:25},(_,k)=>fragment(k<10?109:156,140+k*11));
  let cache;
  return function draw(view,radius,vectors,pass=0) {
    if (!view) { cache=null; atlas.length=0; return; }
    const W=canvas.width,H=canvas.height;
    const portrait=W/H<.95;
    const unit=min(H,W*1.06), pad=Math.ceil(W*.27), extW=W+2*pad;
    const [bx,by,bs,angle]=view.shadow, [fx,fy,fs,seed]=view.rock;
    const cx=W*bx,cy=H*(portrait?.32+.42*(by-.39):by);
    const R=bs*unit;
    if(!cache||cache.view!==view||cache.W!==W||cache.H!==H){
      const background=sheet(W,H), distance=sheet(extW,H), middle=sheet(extW,H);
      sky(background,W,H,cx,cy,R,angle,seed,view.exposure??1);
      lane(distance,W,H,cx,cy,view,atlas,pad,true,portrait);
      lane(middle,W,H,cx,cy,view,atlas,pad,false,portrait);
      const rock=fragment(min(1040,max(365,Math.ceil(fs*unit*2.4))),seed,true);
      cache={background:background.canvas,distance:distance.canvas,middle:middle.canvas,rock,view,W,H};
    }
    const shift=(radius-view.r)/(belt.outer-belt.inner);
    const {far,middle,near,depth}=cameraParallax(view.r,radius,pass);
    const homeX=fx*W, homeY=H*(portrait?.497+.35*(fy-.49):fy);
    const axis=Math.atan2(homeY-cy,homeX-cx);
    const bound=(v,limit)=>vectors ? min(limit-unit*.27,max(unit*.27,v)) : v;
    const x=bound(homeX+.15*shift*unit*cos(axis)+near*unit*(fx<.5?.85:-.85),W);
    const y=bound(homeY+.15*shift*unit*sin(axis)+near*.285*unit,H);
    const size=(vectors?min(.133,fs):fs)*unit*depth;
    // The sunward rim remains near +x in rock space; slight viewpoint shift
    // does not spin the rock to follow the camera.
    const direction=Math.atan2(cy-homeY,cx-homeX)+.117*(shift+pass);
    c.drawImage(cache.background,0,0);
    c.drawImage(cache.distance,-pad-far*unit,-.13*far*unit,extW,H*(1+abs(far)*.20));
    c.drawImage(cache.middle,-pad-middle*unit,-.15*middle*unit,extW,H*(1+abs(middle)*.49));
    const nearExposure=view.exposure??1;
    c.save();
    // Darken only the rock, not the HUD or the instrument ratios.
    if(nearExposure<.7)c.filter='brightness('+nearExposure+')';
    place(c,cache.rock,x,y,size,direction);
    c.restore();
    if(vectors) arrows(c,x,y,size,Math.atan2(cy-y,cx-x),gradient(radius),unit);
  };
}
