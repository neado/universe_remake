/** Target-only orbit plates for the fictional volcanic planet dyson-relay-inner. */
export const DYSON_RELAY = Object.freeze({
  id:'dyson-relay-inner', route:'atlas-orbit:dyson-relay-inner', system:'dyson-horizon',
  name:'聚能熔岩前哨星', displayName:'Inner Relay', parent:'Helios-IX Dyson',
  kind:'fictional rocky planet', evidence:'procedural fiction, schematic scale', supportsSurfaceMode:false,
});
const PI=Math.PI, TAU=2*PI, rad=a=>a*PI/180, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const smooth=(a,b,v)=>{const p=clamp((v-a)/(b-a));return p*p*(3-2*p);};
const unit=(x,y,z)=>{const a=Math.hypot(x,y,z)||1;return [x/a,y/a,z/a];};
const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
const seed=s=>()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};
const shot=(id,label,copy,mode,lon,tilt,roll,x,y,r,light,star)=>Object.freeze({
  id,label,copy,mode,lon,tilt,roll,x,y,r,light:Object.freeze(light),star:star&&Object.freeze(star)
});
// Screen framing and system distance are artistic, not an orbital ephemeris.
// The same Cartesian surface is queried from every view (no longitude seam).
export const DYSON_RELAY_SHOTS=Object.freeze([
  shot('arrival','First light','The inner arc appears above a broken lid of glass.','visible',20,12,15,.215,.92,.675,[.75,-.6,-.36],[.716,.323,.107,-.27]),
  shot('basalt','Obsidian provinces','Raking light reveals the shoulders of an old rift.','visible',-36,12,-22,.44,.74,.672,[-.71,-.61,.36],null),
  shot('transit','Collector transit','Move the phased collectors across the stellar disc.','visible',57,7,11,.057,.663,.47,[.88,-.28,-.44],[.608,.442,.198,.38]),
  shot('nightside','Night currents','Only the hottest parts of the crust still radiate.','night',103,-16,-18,.51,.506,.425,[-.9,-.36,-.9],null),
  shot('thermal','Synthetic thermal','Relative emission in false colour, not temperature.','thermal',24,-19,28,.492,.49,.407,[-.62,-.21,.68],null),
  shot('grazing','Low pass','Against Helios, a thread of light traces the edge.','visible',-112,9,-12,.69,1.68,1.335,[-.34,-.97,-.28],[.414,.323,.088,-.19]),
  shot('polar','South polar fold','An oblique survey of the opposite face of the planet.','visible',86,-66,25,.773,.57,.506,[-.59,-.745,.28],null),
  shot('departure','Outbound array','The planet clears the inner array.','visible',-149,21,35,.705,.65,.226,[-.74,-.63,-.45],[.364,.359,.076,-.7]),
]);
const byId=new Map(DYSON_RELAY_SHOTS.map(v=>[v.id,v]));
export function resolveDysonRelayShot(id='arrival'){
  const v=byId.get(id);if(!v)throw new RangeError('Unknown Inner Relay plate: '+id);return v;
}
/** Strict target routing; labels and nearby Dyson entries cannot collide. */
export function isDysonRelayRoute(route){return route===DYSON_RELAY.route;}

function surface(owner,w,h){
  const cnv=owner?.ownerDocument?.createElement('canvas') ??
    (typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null);
  if(!cnv)throw new TypeError('Canvas factory unavailable');
  cnv.width=w;cnv.height=h;return cnv;
}
function contextSize(c){
  if(!c?.canvas||typeof c.createImageData!=='function')throw new TypeError('Expected Canvas 2D context');
  const {width:w,height:h}=c.canvas;if(w<200||h<200)throw new RangeError('Inner Relay requires 200×200 canvas');
  return [w,h];
}

// Reproducible smooth volume noise. One periodic 64³ scalar field (1 MiB).
const volume=(()=>{
  const random=seed(0x41e1c7);
  return Float32Array.from({length:64**3},()=>random()*2-1);
})();
function noise(x,y,z){
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
  let u=x-a,v=y-b,w=z-c;
  u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);
  const x0=a&63,x1=(a+1)&63,y0=(b&63)<<6,y1=((b+1)&63)<<6,z0=(c&63)<<12,z1=((c+1)&63)<<12;
  const N=volume;
  return ((N[x0+y0+z0]*(1-u)+N[x1+y0+z0]*u)*(1-v)+(N[x0+y1+z0]*(1-u)+N[x1+y1+z0]*u)*v)*(1-w)
       + ((N[x0+y0+z1]*(1-u)+N[x1+y0+z1]*u)*(1-v)+(N[x0+y1+z1]*(1-u)+N[x1+y1+z1]*u)*v)*w;
}

// Rotate between octaves so detail doesn't form a rectilinear grid.
function folds(x,y,z,n,gain=.52){
  let value=0,amp=.6;
  for(let i=0;i<n;i++){
    value+=noise(x,y,z)*amp; amp*=gain;
    const a=1.236*x-1.648*y,b=1.648*x+1.236*y;
    x=a+3.22;y=z*2.06;z=b+5.1;
  }
  return value;
}
function rock(x,y,z){
  const continent=folds(2.8*x+11,2.8*y,2.8*z,5);
  const shear=folds(6*x,6*y,6*z+2,5);
  const scar=folds(16*x+4,16*y,16*z,5);
  const rubble=folds(62*x,62*y,62*z+4,4,.62);
  // Folded fault planes, only partly open. Their shoulders break into
  // coherent rock blocks; discontinuous splays end in the same basins.
  const u=x+.23*continent+.065*shear+.015*scar, v=y+.133*shear+.061*scar+.009*rubble;
  const s=z+.26*shear+.036*scar;
  const major=Math.abs(v-.34*u-.13*s+.1+.03*shear+.005*rubble);
  const fork=Math.abs(.57*v+.83*u-.38*s-.14+.078*scar+.011*rubble);
  const cross=Math.abs(.18*v+.4*u+.87*s+.284+.026*scar+.045*shear);
  const trunk=Math.min(major,fork*1.7+.003,cross*1.3);
  const plates=noise(u*6.3+1,v*6.3,s*6.3);
  const little=Math.abs(shear+.2*scar+.055*rubble-.025);
  const lava=clamp(.56+.8*continent+.74*shear+.57*scar+.28*rubble);
  const active=clamp(.62+.8*plates+.39*scar);
  const width=.007+.035*lava*lava;
  const scarHeat=(1-smooth(.24,1.1,trunk/width))*(.23+.77*active);
  const dike=(1-smooth(0,.078,little))*smooth(-.04,.38,continent+.23*scar)*(.36+.63*active);
  const flank=1-smooth(.006,.097,trunk);
  const talus=1-smooth(.03,.39,Math.abs(plates)+.012*rubble);
  const pockets=smooth(.215,.67,shear+.35*scar+.16*rubble);
  const crust=smooth(.23,.68,rubble+.29*scar+.1*plates);
  const heat=clamp(Math.max(scarHeat,dike,.89*pockets*flank)*(.9+.34*scar+.26*rubble)*(1-.87*crust));
  const terraces=(.48+.35*continent+.28*shear+.13*scar+.07*rubble);
  const relief=clamp(terraces+.14*talus-.17*flank-.11*heat-.062*(1-smooth(0,.18,little)));
  const albedo=clamp(.4+.23*continent-.24*plates+.25*scar+.12*rubble+.05*talus);
  return {relief,emission:heat,albedo,halo:flank*(.36+.6*active)+.19*talus*lava};
}
export function sampleDysonRelaySurface(lon,lat){
  if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>90)throw new RangeError('Invalid survey coordinate');
  const l=rad(lon%360),p=rad(lat),f=rock(Math.sin(l)*Math.cos(p),Math.sin(p),Math.cos(l)*Math.cos(p));
  return Object.freeze({relief:f.relief,emission:f.emission,albedo:f.albedo});
}

// A shallow height buffer supports both relief and a sparse horizon test.
// Only the visible rectangle is sampled. No sampling at the antipode.
function terrain(c,w,h,view){
  const {cx,cy,R}=view;
  const l=Math.max(0,Math.floor(cx-R*1.02)),t=Math.max(0,Math.floor(cy-R*1.02));
  const sw=Math.min(w,Math.ceil(cx+R*1.02))-l,sh=Math.min(h,Math.ceil(cy+R*1.02))-t;
  const im=c.createImageData(sw,sh), d=im.data;
  const longitude=rad(view.lon),latitude=rad(view.tilt),roll=rad(view.roll);
  const X0=[Math.cos(longitude),0,-Math.sin(longitude)],Y0=[-Math.sin(longitude)*Math.sin(latitude),Math.cos(latitude),-Math.cos(longitude)*Math.sin(latitude)];
  const n0=[Math.sin(longitude)*Math.cos(latitude),Math.sin(latitude),Math.cos(longitude)*Math.cos(latitude)];
  const cr=Math.cos(roll),sr=Math.sin(roll),u=X0.map((x,i)=>x*cr+Y0[i]*sr),v=Y0.map((x,i)=>x*sr-X0[i]*cr);
  const n=sw*sh, heights=new Float32Array(n), emission=new Float32Array(n),
        rockTint=new Float32Array(n), recess=new Float32Array(n);
  for(let j=0;j<sh;j++){
    const q=(t+j+.5-cy)/R;
    for(let i=0;i<sw;i++){
      const p=(l+i+.5-cx)/R, r2=p*p+q*q;
      if(r2>1.033)continue;
      const z=Math.sqrt(Math.max(.0036,1-r2)), k=sw*j+i;
      const f=rock(u[0]*p+v[0]*q+n0[0]*z,u[1]*p+v[1]*q+n0[1]*z,u[2]*p+v[2]*q+n0[2]*z);
      heights[k]=f.relief;emission[k]=f.emission;rockTint[k]=f.albedo;recess[k]=f.halo;
    }
  }
  const [lx,ly,lz]=unit(...view.light);
  const [hx,hy,hz]=unit(lx,ly,lz+1);
  const day=view.mode!=='night';
  
  const shift=Math.min(1,440/R), rise=.0094*R*shift+.008*R;
  const steps=[2,5,11,24].map(b=>[Math.round(lx*b),Math.round(ly*b),b]);
  for(let j=0;j<sh;j++){
    const q=(t+j+.5-cy)/R;
    for(let i=0;i<sw;i++){
      const p=(l+i+.5-cx)/R,r2=p*p+q*q;
      if(r2>1.033)continue;
      const k=j*sw+i, f=heights[k], edge=Math.sqrt(r2),z=Math.sqrt(Math.max(0,1-r2));
      const sun=p*lx+q*ly+z*lz;
      const rim=clamp(1-edge+.003*(f-.45),-.03,.03)*R;
      const a=clamp(rim+.55);
      if(!a)continue;
      const foreshorten=smooth(.04,.27,z);
      const e=emission[k]*(.10+.90*foreshorten), albedo=rockTint[k];
      const left=i?heights[k-1]:f,right=i<sw-1?heights[k+1]:f,top=j?heights[k-sw]:f,bottom=j<sh-1?heights[k+sw]:f;
      const slopeX=(right-left)*rise*foreshorten,slopeY=(bottom-top)*rise*foreshorten;
      const normalDistortion=1+(slopeX*p+slopeY*q);
      const nx=normalDistortion*p-slopeX,ny=normalDistortion*q-slopeY,nz=normalDistortion*z;
      const invN=1/Math.sqrt(nx*nx+ny*ny+nz*nz+.00001);
      const ndl=clamp((nx*lx+ny*ly+nz*lz)*invN),spec=clamp((nx*hx+ny*hy+nz*hz)*invN);
      let shadow=0,bounce=0;
      for(const [du,dv,b] of steps){
        const delta=dv*sw+du;
        if(i+du>=0&&i+du<sw&&j+dv>=0&&j+dv<sh){
          shadow=Math.max(shadow,(heights[k+delta]-f)*rise*2/b);
          bounce+=emission[k+delta]*.15;
        }
        if(i-du>=0&&i-du<sw&&j-dv>=0&&j-dv<sh)bounce+=emission[k-delta]*.15;
      }
      const mask=smooth(-.09,.14,sun)*(.13+.87*smooth(-.10,.24,sun-shadow*foreshorten));
      const lit=ndl*mask*(day?1:.46);
      const contrast=clamp(.69+.13*rise*foreshorten*(4*f-right-top-bottom-left),.20,1.2);
      let rr,gg,bb;
      if(view.mode==='thermal'){
        // A diagnostic LUT, unrelated to the visible light transform.
        const j=clamp(.048+.20*albedo+.17*lit+.20*recess[k]+.58*e+.14*bounce);
        rr=12+228*smooth(.19,.79,j)+9*j;
        gg=9+41*j+187*smooth(.48,.98,j);
        bb=26+136*smooth(0,.39,j)-114*smooth(.40,.74,j)+102*smooth(.76,1,j);
      }else{
        const facet=lit*(.53+.92*albedo)*(.83+.31*f)*contrast;
        const reflected=mask*(.47+.56*albedo)*(spec**22*.63+spec**114*.48);
        const ambient=contrast*(.28+.78*albedo+.48*f)*(.32+.68*clamp(.53-p*.29-q*.47));
        const streak=clamp(.34+sun)*Math.exp(-Math.max(0,rim)/Math.max(.8,R*.0034));
        const ember=(.17*recess[k]+.75*bounce)*foreshorten;
        // Channel-wise soft shoulders; no additive clipping to white.
        rr=5+15*ambient+185*facet+120*reflected+152*streak+101*ember+362*e;
        gg=7+23*ambient+133*facet+110*reflected+105*streak+32*ember+182*e*e;
        bb=10+37*ambient+98*facet+109*reflected+67*streak+12*ember+62*e**4;
        rr=rolloff(rr);gg=rolloff(gg);bb=rolloff(bb);
      }
      d[4*k]=rr;d[4*k+1]=gg;d[4*k+2]=bb;d[4*k+3]=255*a;
    }
  }
  c.putImageData(im,l,t);
}
function rolloff(x){return x<160?x:160+93*(1-Math.exp((160-x)/93));}

// Stars and a thin, self-obscuring dust lane. The sun's halo is outside the
// hard photosphere, so a collector on the far side cannot silhouette the core.
function field(c,w,h,view){
  const {star}=view;
  const nx=Math.ceil(w/3),ny=Math.ceil(h/3),buf=c.createImageData(nx,ny),b=buf.data;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const u=i/nx,v=j/ny,k=(j*nx+i)*4;
    const large=folds(5*u,3*v,2,5), dust=folds(20*u,11*v,6,5);
    const lane=(v+.52*u-.759+.18*large+.058*dust);
    const nebula=Math.exp(-lane*lane*21)*clamp(.51+.74*large+.29*dust)*(1-.55*smooth(.08,.47,dust));
    let light=0;
    if(star){
      const dx=(u*w-star[0])/star[2],dy=(v*h-star[1])/star[2],q=Math.sqrt(dx*dx+dy*dy);
      // Extended scatter with muted anisotropy rather than a drawn circle.
      const scatter=clamp(.7+.20*large+.09*dust,.37,.93);
      light=scatter*(1.17/(1+.32*q*q)+.52*Math.exp(-Math.abs(q-1)*3.4));
    }
    const vignette=clamp(1.16-.81*((u-.46)**2+(v-.54)**2));
    b[k]=3+(10*nebula+2*large+189*light)*vignette;
    b[k+1]=6+(21*nebula+2*large+97*light)*vignette;
    b[k+2]=12+(35*nebula+3*large+37*light)*vignette;
    b[k+3]=255;
  }
  const sky=surface(c.canvas,nx,ny);sky.getContext('2d').putImageData(buf,0,0);c.drawImage(sky,0,0,w,h);
  const random=seed(0x3246), count=Math.min(4000,Math.ceil(w*h*.0031));
  for(let i=0;i<count;i++){
    const x=random()*w,y=random()*h,m=random()**9,s=(.38+1.2*m)*clamp(h/740,.66,1.4);
    if(star&&Math.hypot(x-star[0],y-star[1])<star[2]*1.7)continue;
    c.fillStyle=i%3?rgba(182,214,249,.13+.77*m):rgba(252,224,187,.12+.74*m);
    c.fillRect(x,y,s,s);
    if(m>.96){
      c.fillStyle=rgba(190,220,253,.13);c.fillRect(x-3*s,y+.19*s,7*s,.47*s);
      c.fillRect(x+.21*s,y-2*s,.47*s,5*s);
    }
  }
}
function photosphere(c,star){
  const [x,y,r]=star;
  const half=Math.ceil(1.25*r),size=2*half+1;
  const im=c.createImageData(size,size),d=im.data;
  for(let i=0;i<size;i++)for(let j=0;j<size;j++){
    const u=(i-half)/r,v=(j-half)/r,r2=u*u+v*v;
    if(r2>1.53)continue;
    const h=Math.sqrt(Math.max(0,1-r2)),radius=Math.sqrt(r2);
    const cell=folds(u*11,v*11,h*11,4), micro=folds(u*39,v*39,h*39,3);
    const graph=folds(2*u+.22*cell,2*v-.14*cell,2*h+17,4);
    const stream=clamp(.41+.65*cell+.49*micro+.47*graph);
    const active=smooth(.23,.53,graph);
    const plasma=clamp(.53+.36*folds(u*5+1.6*cell,v*5+1.6*cell,h*5+9,5)+.18*micro);
    const strand=1-smooth(.008,.056,Math.abs(graph+.18*cell+.09));
    const m=clamp(.18+.435*h+.24*stream-.35*active+.11*micro+.12*plasma+.081*strand);
    const k=(j*size+i)*4;
    d[k]=228+25*m;d[k+1]=88+151*m;d[k+2]=31+158*m*m;
    let amount=Math.max(clamp((1-radius)*r+.5),stream*.91*Math.exp(-Math.abs(radius-1)*46));
    // Mask the plasma features outside the opaque disc. Arc centres and
    // widths are artistic, not measurements of the fictional star.
    if(radius>1){
      const tuft=Math.abs(noise(u*31,v*31+cell,cell*3));
      const angle=Math.atan2(v,u), height=radius-1;
      const d0=(angle+1.893)*.74+cell*.024+micro*.023;
      const d1=angle+.196+.019*micro;
      const a0=Math.abs(Math.sqrt(d0*d0+height*height*.61)-.094);
      const a1=Math.abs(Math.sqrt(d1*d1+height*height)-.049);
      const arc=(1-smooth(.002,.041,Math.min(a0,a1)))*(.37+.39*plasma);
      const wisp=Math.exp(-height*18)*tuft*clamp(.57+graph+micro);
      amount=Math.max(amount,arc+.49*wisp);
      d[k]=251;d[k+1]=115+83*stream;d[k+2]=55+48*stream;
    }
    d[k+3]=255*clamp(amount);
  }
  const disc=surface(c.canvas,size,size);disc.getContext('2d').putImageData(im,0,0);
  c.drawImage(disc,Math.round(x-half),Math.round(y-half));
}

// Project a ribbon in each of four differently inclined collector orbits.
// Split each orbit at its two nodes. The back and front passes paint on
// opposite sides of the stellar disc; wide shadows are opaque, gaps are real.
const orbits=[
  {span:2.13,tilt:.27,angle:-.245,count:68,thickness:.055,rate:.57},
  {span:3.01,tilt:.102,angle:.06,count:81,thickness:.121,rate:.338},
  {span:4.16,tilt:.49,angle:.48,count:76,thickness:.135,rate:.41},
  {span:6.08,tilt:.495,angle:-.12,count:61,thickness:.265,rate:.34},
];
function collect(c,w,h,star,progress,front){
  const [x,y,r,axis]=star;
  const sequence=front?orbits:[...orbits].reverse();
  for(const row of sequence){
    const theta=axis+row.angle, ca=Math.cos(theta),sa=Math.sin(theta);
    const step=TAU/row.count, R=r*row.span;
    function project(t){
      const z=Math.sin(t),k=1/(1-.286*z),X=R*Math.cos(t)*k,Y=R*z*row.tilt*k;
      return [x+ca*X-sa*Y,y+sa*X+ca*Y,z,k];
    }
    for(let n=0;n<row.count;n++){
      const t=(n+.61)*step+row.rate*progress;
      if((Math.sin(t)>=0)!==front)continue;
      if((n+row.count)%13===1||n%19>16)continue;
      const [px,py,z,k]=project(t);
      const scale=r*row.thickness*(.28+.92*Math.abs(z))*k;
      const a=project(t-step*.443),b=project(t+step*.443);
      const span=Math.hypot(b[0]-a[0],b[1]-a[1]),pad=span+scale;
      if(px<-pad||px>w+pad||py<-pad||py>h+pad)continue;
      const rot=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const incidence=clamp(.41+.43*Math.cos(t*2+row.angle+n*.22));
      const h2=scale*.5,w2=span*.5;
      c.save();
      c.translate(px,py);c.rotate(rot);
      // Dual side rails, dark photovoltaic faces and axial ribs.
      c.fillStyle=front?'#080b11':'#231e1c';
      c.fillRect(-w2,-h2,span,scale);
      c.fillStyle=front?rgba(46,62,83,.18+.47*incidence):rgba(210,148,88,.10+.34*incidence);
      c.fillRect(-w2,-.34*scale,span,.66*scale);
      const flash=clamp(1-9*Math.abs(Math.cos(t)+.185));
      c.fillStyle=rgba(249,193,119,(front ? .18 : .39)+.34*incidence+.22*flash);
      c.fillRect(-w2,-h2,span,Math.max(.6,.048*scale));
      if(scale>4){
        c.fillStyle=rgba(134,172,209,.22+.33*incidence);
        c.fillRect(-w2,h2-.8,span,.75);
        c.fillStyle='#090d15';
        c.fillRect(-w2,-.04*scale,span,Math.max(1,.11*scale));
        c.fillRect(-.06*span,-h2,.12*span,scale);
        if(scale>9){
          // Little continuous changes in grazing reflection prevent the
          // array looking like a dashed stroke with a single flat tint.
          c.fillStyle=rgba(199,168,118,.085+.12*incidence);
          c.fillRect(-w2,-.42*scale,span,.098*scale);
          c.fillRect(w2-1.6,-h2,1.6,scale);
          c.fillStyle=rgba(252,201,142,.12+.58*flash);
          c.fillRect(-w2+1,-h2,span*.54,Math.max(1.3,scale*.055));
          c.fillStyle='#11151b';
          c.fillRect(-.09*span,-h2-scale*.05,.18*span,scale*1.09);
          c.fillStyle=rgba(125,165,181,.23);
          for(let j=1;j<6;j++)c.fillRect(-w2+j*span/6,-h2,.6,scale);
          c.fillStyle='#c9a261';c.fillRect(-.06*span,-h2-1,.11*span,1.2);
          if(scale>20){
            c.fillStyle='#060a0f';c.fillRect(-.016*span,-h2-3,.032*span,scale+5);
            c.fillStyle='#698b9e';c.fillRect(-w2+2,h2-1,span*.3,.54);
          }
        }
      }
      c.restore();
    }
  }
}

function overlay(c,w,h,v,plain){
  if(plain && v.mode!=='thermal')return;
  const s=clamp(Math.min(w/1100,h/630),.87,1.65), x=w*.044, y=h*.063;
  const narrow=w/h<1.16;
  const text=(str,x,y,size,tint,maxWidth,mono=true)=>{
    c.font=(mono?'500 ':'600 ')+size*s+'px '+(mono?'"DejaVu Sans Mono", monospace':'system-ui, "DejaVu Sans", sans-serif');
    c.fillStyle=tint;
    c.fillText(str,x,y,maxWidth);
  };
  const ink='#ecf1f3', warm='#f4ae6a',cool='#adc2d3';
  const fade=c.createLinearGradient(0,h*.80,0,h);
  fade.addColorStop(0,'rgba(3,6,12,0)');fade.addColorStop(1,'rgba(2,5,10,.73)');
  c.fillStyle=fade;c.fillRect(0,h*.80,w,h*.20);
  c.textAlign='left';c.textBaseline='alphabetic';
  c.shadowBlur=5;c.shadowColor='#000';
  const ordinal=String(DYSON_RELAY_SHOTS.indexOf(v)+1).padStart(2,'0');
  text('ATLAS    /    DYSON HORIZON',x,y,11,cool,w*.55);
  text('INNER RELAY',x,y+25*s,19,ink,w*.5,false);
  if(!narrow){
    c.textAlign='right';
    text('HELIOS–IX     /     '+ordinal+'   08',w-x,y,11,cool,w*.39);
    c.textAlign='left';
  }
  const thermal=v.mode==='thermal';
  text(ordinal+'    '+v.label.toUpperCase(),x,h-y-10*s,13,thermal?'#f5c1f4':warm,w*.8);
  text(thermal?'RELATIVE ONLY    /    NO UNITS':'FICTION    /    SCHEMATIC SCALE',x,h-y+8*s,10,cool,w*(narrow ? .92 : .47));
  c.textAlign='right';
  text(thermal?'FICTION    /    COMPONENT':'COMPONENT RENDER',w-x,narrow?y:h-y+8*s,10,cool,w*(narrow ? .34 : .36));
}
function reset(c){
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.shadowBlur=0;c.shadowColor='transparent';c.shadowOffsetX=0;c.shadowOffsetY=0;
  if('filter' in c)c.filter='none';
}
function framing(view,w,h,match){
  const compact=w/h<1.2;
  const v=match?{...view,...match}:view;
  let cx=v.x*w,cy=v.y*h,R=v.r*h;
  let star=v.star&&[v.star[0]*w,v.star[1]*h,v.star[2]*h,v.star[3]];
  if(compact){
    cx=w*.5;cy=h*(star ? .79 : .51);R=Math.min(v.r*h,.447*w);
    if(star)star=[w*.59,h*.293,.135*w,star[3]];
  }
  return {...v,cx,cy,R,star};
}
function build(owner,w,h,v,match){
  // Cap scratch buffers on high-DPI hosts. Captures up to 1800×1050 are 1:1.
  const factor=Math.min(1,1800/w,1050/h);
  const W=Math.max(1,Math.round(w*factor)),H=Math.max(1,Math.round(h*factor)),frame=framing(v,W,H,match);
  const sky=surface(owner,W,H),body=surface(owner,W,H);
  field(sky.getContext('2d'),W,H,frame);terrain(body.getContext('2d'),W,H,frame);
  const disc=frame.star?surface(owner,W,H):null;
  if(disc)photosphere(disc.getContext('2d'),frame.star);
  return {sky,body,disc,star:frame.star,W,H};
}
function composite(ctx,layers,w,h,v,phase,plain){
  const {sky,disc,body,star,W,H}=layers;
  ctx.save();
  try{
    reset(ctx);ctx.scale(w/W,h/H);
    ctx.drawImage(sky,0,0);
    if(star){
      collect(ctx,W,H,star,phase,false);
      ctx.drawImage(disc,0,0);
      collect(ctx,W,H,star,phase,true);
    }
    ctx.drawImage(body,0,0);
    overlay(ctx,W,H,v,plain);
  }finally{ctx.restore();}
}
function phaseFor(v,p){
  if(!Number.isFinite(p)||p<0||p>1)throw new RangeError('Collector phase must be within [0,1]');
  return v.star?p:0;
}
export function renderDysonRelay(ctx,{view='arrival',phase=0,clean=false,referenceFraming=false}={}){
  const [w,h]=contextSize(ctx),v=resolveDysonRelayShot(view);
  const p=phaseFor(v,phase);
  // Exact legacy left/right camera envelope for the matched inspection pair.
  const match=referenceFraming&&v.id==='arrival'?{x:.66,y:.55,r:.305,light:[-.60,-.57,.65],star:[.77,.38,.064,-.34+15/105]}:null;
  composite(ctx,build(ctx.canvas,w,h,v,match),w,h,v,p,clean);
  return v;
}

// A session keeps only the current view's static layers. Moving the collector
// train does not resample crust, photosphere or sky. Exit drops all references.
export function createDysonRelayObserver(){
  let session=null,cache=null;
  return Object.freeze({
    enter(route,returnTo){
      if(!isDysonRelayRoute(route)||session)return false;
      session=Object.freeze({route,returnTo});return true;
    },
    observe(ctx,{view='arrival',phase=0,clean=false,retained=false}={}){
      if(!session)throw new Error('Inner Relay observer is not entered');
      const [w,h]=contextSize(ctx),state=resolveDysonRelayShot(view),owner=ctx.canvas.ownerDocument??null;
      const p=phaseFor(state,phase);
      if(!cache||cache.w!==w||cache.h!==h||cache.state!==state||cache.owner!==owner){
        const layers=build(ctx.canvas,w,h,state),frame=surface(ctx.canvas,layers.W,layers.H);
        cache={w,h,state,owner,frame,layers};
      }
      // Only the caller can know whether its destination has been cleared
      // externally. Opt in only for private, untouched presentation surfaces.
      if(retained&&cache.lastOwner===ctx&&cache.p===p&&cache.clean===clean)return state;
      cache.lastOwner=null;
      if(cache.p!==p||cache.clean!==clean){
        composite(cache.frame.getContext('2d'),cache.layers,cache.frame.width,cache.frame.height,state,p,clean);
        cache.p=p;cache.clean=clean;
      }
      ctx.save();
      try{
        reset(ctx);
        if(w===cache.frame.width&&h===cache.frame.height)ctx.drawImage(cache.frame,0,0);
        else ctx.drawImage(cache.frame,0,0,w,h);
      }finally{ctx.restore();}
      if(retained)cache.lastOwner=ctx;
      return state;
    },
    exit(){const prior=session;session=null;cache=null;return prior;},
    isActive(){return session!==null;},
  });
}
