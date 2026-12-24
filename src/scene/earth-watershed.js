import * as THREE from 'three';
import { shapeRegion, regionGLSL } from './earth-landforms.js';

// Metres east and north of the pad. The two height bytes are linear, so the
// same four taps work for the GPU surface and the pilot's ground clearance.
const N=768, extent=36864, spacing=extent/N;
let pixels;
const mix=(x,y,t)=>x+(y-x)*t;
const fade=(x,a,b)=>THREE.MathUtils.smoothstep(x,a,b);
function heights() {
  if(pixels) return pixels;
  const data=new Uint8Array(N*N*4);
  // Local seed, independent of the rest of the expedition.
  let state=38017;
  const field=Float32Array.from({length:65536},()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296));
  function noise(x,y) {
    let i=Math.floor(x), j=Math.floor(y);
    const u=fade(x-i,0,1),v=fade(y-j,0,1);
    const a=(j&255)*256,b=((j+1)&255)*256;
    i&=255;
    const k=(i+1)&255;
    return mix(mix(field[a+i],field[a+k],u),mix(field[b+i],field[b+k],u),v);
  }
  for(let j=0,k=0;j<N;j++) {
    const y=(j+.5-N/2)*spacing;
    const axis=1100*Math.sin(y/3420)+560*Math.sin(y/1010)-490;
    const width=200+1370*Math.exp(-(((y-4600)/2580)**2))+550*Math.exp(-(((y-10200)/1700)**2));
    for(let i=0;i<N;i++,k+=4){
      const x=(i+.5-N/2)*spacing;
      const r=Math.sqrt(x*x+y*y);
      const u=x+1530*(noise(x/4800+13,y/5000)-.5),v=y+920*(noise(x/4000,y/4200)-.5);
      let a=(u+.43*v)/3800,b=(v-.6*u)/5200,ridge=0,gain=.55;
      for(let octave=0;octave<6;octave++){
        const crest=1-Math.abs(2*noise(a+7.6,b+8.3)-1);
        ridge+=gain*crest*crest;
        const next=a*1.77+b*1.16;
        b=b*1.77-a*1.16; a=next; gain*=.50;
      }
      const shore=Math.abs(x-axis+(noise(u/1150,v/850)-.5)*580+(noise(u/310,v/350)-.5)*147)-width;
      const valley=fade(shore,0,3550);
      const belt=fade(r,420,3600)*(.68+.38*noise(u/6600,v/7700));
      // Leave the southern final approach in the low pass.
      const pass=1-.91*fade(-y,0,1900)*(1-fade(Math.abs(x),1450,3900));
      const relief=pass*belt*(225+2390*ridge)*(.10+.9*valley);
      const basin=fade(y,660,1360);
      const shoreRise=mix(1,fade(shore,-35,550),basin);
      const boundary=1-fade(Math.max(Math.abs(x),Math.abs(y)),13700,18100);
      const lake=basin*boundary*(1-fade(shore,-450,60));
      const altitude=boundary*shoreRise*(relief+fade(r,410,1500)*82*noise(a*.051,b*.051))
        *(1-fade(lake,0,.065));
      const [shaped,water]=shapeRegion(x,y,altitude,lake,noise);
      const code=Math.round(shaped*16);
      data[k]=code>>8; data[k+1]=code&255;
      data[k+2]=Math.round(255*water);
    }
  }
  // One conservative ceiling per 384 m tile. Include the bilinear footprint
  // across the four borders. Each alpha unit represents sixteen metres.
  for(let j=0;j<N;j+=8) for(let i=0;i<N;i+=8){
    let ceiling=0;
    for(let y=Math.max(j-1,0);y<Math.min(j+9,N);y++)
      for(let x=Math.max(i-1,0);x<Math.min(i+9,N);x++)
        ceiling=Math.max(ceiling,data[(y*N+x)*4]+1);
    for(let y=j;y<j+8;y++) for(let x=i;x<i+8;x++)
      data[(y*N+x)*4+3]=ceiling;
  }
  pixels=data;
  return pixels;
}

export function watershedHeight(x,north) {
  const u=x/spacing+N/2-.5,v=north/spacing+N/2-.5;
  if(u<0||v<0||u>=N-1||v>=N-1) return 0;
  const i=Math.floor(u),j=Math.floor(v),data=heights();
  const read=k=>(data[k*4]*256+data[k*4+1])/16;
  const k=i+j*N;
  return mix(mix(read(k),read(k+1),u-i),mix(read(k+N),read(k+N+1),u-i),v-j);
}

export function watershedMap(){
  const tex=new THREE.DataTexture(heights(),N,N);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export const watershedGLSL=/* glsl */ `
uniform sampler2D watershed;
${regionGLSL}
vec4 basinMap(vec2 p) {return textureLod(watershed,p/36864.+.5,0.);}
float ridgeHeight(vec2 p) {return dot(basinMap(p).rg,vec2(4080.,15.9375));}

// March only within the local relief slab. A spherical datum keeps the
// range falling away toward the horizon. Leave planetary rays untouched.
void basinHit(vec3 v,inout float t,inout bool hit,inout vec2 p,inout vec3 n) {
  vec2 eye=vec2(crossTrack,longitude);
  if(h>42000. || length(eye)>84000. || (h>3100. && v.y>=0.))return;
  vec2 d=vec2(v.x,-v.z);
  vec2 inv=sign(d+1.e-12)/max(abs(d),vec2(.000001));
  vec2 a=(-18432.-eye)*inv,b=(18432.-eye)*inv;
  float begin=max(0.,max(min(a.x,b.x),min(a.y,b.y)));
  float end=min(hit?t:100000.,min(max(a.x,b.x),max(a.y,b.y)));
  if(h>3100.) begin=max(begin,(h-3100.)/(-v.y));
  if(v.y>0.) end=min(end,(3100.-h)/v.y);
  if(begin>=end)return;
  float s=begin,prev=begin;
  for(int i=0;i<156;i++) {
    vec2 xy=eye+s*d;
    float alt=h+v.y*s+dot(d,d)*s*s/(2.*R);
    vec2 tile=384.*floor(xy/384.)+192.;
    vec2 leave=(tile+sign(d)*192.-xy)*inv;
    if(abs(d.x)<.000001) leave.x=1.e7;
    if(abs(d.y)<.000001) leave.y=1.e7;
    float stride=min(min(leave.x,leave.y)+.25,end-s);
    if(alt+min(v.y,0.)*stride>basinMap(tile).a*4080.) {
      prev=s;
      s+=stride;
      if(s>=end) break;
      continue;
    }
    float gap=alt-ridgeHeight(xy);
    if(gap<0.) {
      for(int j=0;j<6;j++){
        float m=(prev+s)*.5;
        if(h+v.y*m+dot(d,d)*m*m/(2.*R)>ridgeHeight(eye+d*m)) prev=m;
        else s=m;
      }
      hit=true;t=s;p=eye+d*s;
      n=normalize(vec3(v.x*t,R+h+v.y*t,v.z*t));
      return;
    }
    prev=s;
    s+=min(stride,max(24.+min(48.,s*.003),min(128.,gap*.22)));
    if(s>=end) break;
  }
}
// Shallow glacial silt, reflected slopes and wind ruffles. The reflected
// sightline only sees the local relief and daylight sky, never a second
// atmosphere or a recursive water surface.
vec3 alpineLake(vec2 p,vec3 v,float depth,float t){
  vec2 q=rot*p;
  vec2 wind=vec2(.63,-.39)*cloudElapsed;
  vec2 waves=vec2(texture2D(rock,(q+wind)/vec2(860.,201.)).r,
                   texture2D(rock,(p+wind)/vec2(278.,93.)).r)-.5;
  vec2 chop=vec2(texture2D(rock,(q*1.7+wind*2.2)/vec2(174.,47.)).r,
                 texture2D(rock,(p*1.3-wind*1.4)/vec2(91.,34.)).r)-.5;
  waves+=chop*.19;
  waves.y+=.36*sin(dot(p,vec2(.026,.66))+30.*waves.x+cloudElapsed*.73)
           *(1.-smoothstep(2.,7.,pixel*t));
  vec3 N=normalize(vec3(.102*waves.x,1.,.028*waves.y));
  vec3 ray=reflect(v,N);
  // Keep the lake in a deep alpine blue-green range. The old bright cyan bed
  // flattened the whole basin into one luminous sticker at low altitude.
  vec3 sky=mix(vec3(.72,.86,.96),vec3(.055,.31,.62),smoothstep(0.,.56,ray.y));
  float dist=58.;
  if(ray.y<.65 && t<15500.) {
    float occlusion=0.;
    vec3 reflection=vec3(0.);
    for(int i=0;i<26;i++){
      vec2 samplePos=p+dist*vec2(ray.x,-ray.z);
      float peak=ridgeHeight(samplePos);
      float mask=smoothstep(-.056,.08,(peak-3.)/dist-max(.002,ray.y));
      if(mask>0.){
        vec3 rockColor=mix(vec3(.059,.245,.236),vec3(.31,.39,.49),smoothstep(120.,550.,peak));
        rockColor=mix(rockColor,vec3(.82,.91,1.),smoothstep(1000.,1540.,peak));
        float blend=(1.-occlusion)*mask*.74;
        reflection+=mix(rockColor,sky,smoothstep(1700.,13800.,dist))*blend;
        occlusion+=blend;
        if(occlusion>.992) break;
      }
      dist=dist*1.156+42.;
    }
    sky=sky*(1.-occlusion)+reflection;
  }
  float shimmer=sat(dot(ray,sun));
  vec3 bed=mix(vec3(.07,.34,.37),vec3(.012,.19,.34),smoothstep(.12,.64,depth));
  // A restrained Fresnel edge keeps the far shore readable while retaining
  // the broad reflected sky band that makes the water feel open and deep.
  float fresnel=.045+.34*pow(1.-sat(dot(-v,N)),4.);
  float ripple=smoothstep(.36,.58,waves.y+.29*waves.x);
  float crest=smoothstep(.43,.66,chop.x+.38*waves.y+.18*sin(dot(p,vec2(.011,.083))+cloudElapsed*1.6));
  float foam=(1.-smoothstep(.08,.22,depth+waves.y*.073))*.65;
  foam=max(foam,crest*(1.-smoothstep(.18,.78,depth))*.46);
  // Break up the broad wave bands at skimming height. Keep these short
  // crests attached to the water and filter them out before they alias.
  float nearWater=(1.-smoothstep(.12,.58,pixel*t))*(1.-smoothstep(60.,280.,h));
  if(nearWater>.001) {
    vec2 rip=p+wind*1.35;
    float gust=textureLod(rock,rot*rip/vec2(78.,49.),0.).r;
    float cap=textureLod(rock,(rip+chop*1.1)/vec2(32.,8.),0.).r;
    float crestLine=sin(dot(rip,vec2(.29,1.73))+waves.x*8.+gust*4.);
    float curls=smoothstep(.54,.72,.5*cap+.31*gust+.19*crestLine);
    foam=max(foam,nearWater*curls*(.3+.47*smoothstep(.35,.73,cap)));
    bed*=1.+nearWater*(.35*(gust-.5)+.21*(cap-.5)+.055*crestLine);
  }
  float moonlit=pow(max(0.,dot(reflect(v,N),normalize(companion))),116.)*smoothstep(-.19,.06,-sun.y);
  vec3 reflected=mix(bed,sky,fresnel)
    +vec3(1.,.93,.68)*(.13*pow(shimmer,42.)+.93*pow(shimmer,480.))
    +vec3(.34,.57,.92)*moonlit*(.22+.64*ripple);
  // Keep the volcanic lake's wind streaks readable from the panorama camera.
  // The boost is local to the lake basin so ordinary watershed lakes keep
  // their quieter surface response.
  vec2 volcanicCenter=vec2(9200.,-5000.);
  float volcanicDistance=length(p-volcanicCenter);
  float volcanicWater=1.-smoothstep(980.,1600.,volcanicDistance);
  float volcanicGust=textureLod(rock,rot*(p-volcanicCenter)/vec2(96.,54.)+.17,0.).r;
  // Keep the panorama readable without turning the whole basin into a white
  // ring. Foam receives a restrained boost, while finer ripples follow a
  // second wind field so their cadence stays irregular across the lake.
  float foamFocus=1.+volcanicWater*(.08+.18*volcanicGust);
  float rippleFocus=1.+volcanicWater*(.16+.32*volcanicGust);
  float crestLight=max(foam*.82*foamFocus,.12*ripple*rippleFocus);
  return mix(reflected,vec3(.78,.94,.96),crestLight);
}

// Small, irregular crown highlights on the distant forest. Switch to the
// integrated canopy colour before the cell spacing drops below a pixel.
vec3 treeCover(vec2 p,float footprint) {
  vec2 q=rot*p;
  vec2 bend=vec2(texture2D(rock,q/406.).r,texture2D(rock,p/311.).r)-.5;
  vec2 grove=q+47.*bend;
  float tips=texture2D(rock,grove/97.).r;
  float cones=texture2D(rock,(rot*grove+tips*11.)/42.).r;
  float pine=texture2D(rock,(rot*p+bend*11.)/19.).r;
  float glow=smoothstep(.34,.74,.40*tips+.37*cones+.23*pine);
  vec3 canopy=mix(vec3(.068,.286,.207),vec3(.418,.621,.211),glow);
  return mix(canopy,vec3(.174,.427,.196),smoothstep(1.2,6.5,footprint));
}
vec3 alpineColor(vec2 p,vec3 v,float t,vec3 back) {
  float edge=1.-smoothstep(14000.,18300.,max(abs(p.x),abs(p.y)));
  if(edge<=0.) return back;
  vec4 land=basinMap(p);
  float alt=ridgeHeight(p);
  vec2 k=vec2(44.,0.);
  vec2 slope=vec2(ridgeHeight(p-k)-ridgeHeight(p+k),ridgeHeight(p+k.yx)-ridgeHeight(p-k.yx))/88.;
  float grove=texture2D(rock,p/4940.+.34).r;
  vec2 warp=vec2(texture2D(rock,rot*p/2780.).r,texture2D(rock,p/1570.).r)-.5;
  vec2 wall=rot*p+alt*vec2(.31,.64)+warp*317.;
  vec3 grit=texture2D(rock,wall/vec2(1320.,715.)+.16).rgb;
  float fine=texture2D(rock,rot*wall/327.+.35).r;
  float timber=texture2D(rock,(rot*p+213.*warp)/1280.+.27).r;
  float forest=smoothstep(.463,.51,.46*grove+.34*timber+.12*fine+.08*grit.r);
  float wood=smoothstep(220.,1140.,length(p));
  float patchLight=smoothstep(.50,.56,.50*grove+.35*grit.r+.15*fine);
  vec3 grass=mix(vec3(.378,.728,.234),vec3(.824,.875,.30),patchLight);
  vec3 pine=treeCover(p,t*pixel)*(.76+.54*timber);
  vec3 color=mix(grass,pine,forest*wood);
  color*=.898+.151*grit.r+.074*fine;
  float steep=length(slope);
  float cliff=smoothstep(.86,1.,steep*.65+.27*(grit.r-.5)+alt/1600.);
  vec3 grain=texture2D(rock,(rot*wall+grit.r*26.)/vec2(175.,79.)).rgb;
  float veins=smoothstep(.26,.76,.45*grit.r+.35*fine+.2*grain.r);
  vec3 crag=mix(vec3(.284,.462,.59),vec3(.769,.714,.623),smoothstep(.36,.62,veins));
  vec3 alpine=mix(color,mix(vec3(.096,.427,.356),vec3(.305,.672,.355),smoothstep(.43,.52,veins)),
    smoothstep(440.,790.,alt)*.83);
  color=mix(alpine,crag,cliff);
  float snow=smoothstep(1230.,1280.,alt+415.*(grit.r-.5)+102.*(fine-.5)-steep*236.);
  color=mix(color,vec3(.958,.967,1.),snow);
  color=regionPaint(color,p,alt,steep,veins);
  vec2 bump=(grit.gb-.5)*(.11+.32*cliff)+(grain.gb-.5)*.17;
  vec3 N=normalize(vec3(slope.x+bump.x,1.,slope.y+bump.y));
  float lit=max(0.,dot(N,sun));
  float day=smoothstep(-.08,.24,sun.y);
  vec2 lightDir=vec2(sun.x,-sun.z);
  float shade=0.;
  for(int i=0;i<4;i++){
    float dist=96.*exp2(float(i));
    shade=max(shade,smoothstep(.01,.26,(ridgeHeight(p+dist*lightDir)-alt)/dist-sun.y));
  }
  float direct=lit*(1.-.85*shade);
  float band=.56*smoothstep(.30,.38,direct)+.32*smoothstep(.68,.76,direct)+.12*direct;
  vec3 shadeColor=mix(color*vec3(.45,.687,.861),vec3(.146,.398,.586),.18);
  color=mix(shadeColor,color*vec3(1.105,1.07,.908),band);
  color+=vec3(.056,.093,.092)*smoothstep(.79,.97,snow);
  // Apply the night-side terrain lift before the city pass. Otherwise the
  // emissive roads and windows are multiplied down with the dark land and
  // disappear into thin orange traces.
  color*=mix(vec3(.065,.088,.16),vec3(1.),day);
  color=streets(p,color,day,clamp(t*pixel,1.,24000.));
  // Distance-based aerial perspective separates the near lake basin from
  // blue-grey ridges instead of leaving every mountain at the same saturation.
  float aerialDistance=smoothstep(4200.,16000.,t);
  vec3 aerialTint=mix(vec3(.25,.39,.56),vec3(.58,.76,.88),day);
  color=mix(color,mix(color,aerialTint,.28),aerialDistance);
  float lake=smoothstep(.043,.155,land.b);
  if(lake>0.) color=mix(color,alpineLake(p,v,land.b,t),lake);
  float haze=1.-exp(-max(0.,t-950.)*.000081*exp(-h/11000.));
  color=mix(color,vec3(.546,.786,.965)*(.07+.93*day),haze);
  // Restore the caldera rim after aerial haze. Otherwise the volcanic band
  // is composited first and the long-distance wash removes its identity.
  float volcanoArea=(1.-smoothstep(4050.,4900.,length(p-vec2(9200.,-5000.))))
    *step(3500.,abs(p.x));
  float calderaRim=exp(-sq((length(p-vec2(9200.,-5000.))-2350.)/430.));
  vec3 rimTint=mix(vec3(.055,.075,.10),vec3(.58,.27,.095),calderaRim);
  color=mix(color,rimTint,volcanoArea*calderaRim*.42);
  vec2 volcanoCenter=vec2(9200.,-5000.);
  vec2 volcanoOffset=p-volcanoCenter;
  float volcanoRadius=length(volcanoOffset);
  float volcanoAngle=atan(volcanoOffset.y,volcanoOffset.x);
  float rimJitter=180.*(texture2D(rock,rot*volcanoOffset/vec2(800.,770.)).r-.5)
    +75.*sin(volcanoAngle*5.+volcanoRadius/620.);
  float ringError=volcanoRadius-(2350.+rimJitter);
  float ringTrace=exp(-sq(ringError/140.));
  float traceNoise=.5+.5*sin(volcanoRadius*.006+alt*.018+volcanoAngle*1.7);
  vec3 traceTint=mix(vec3(.14,.07,.045),vec3(.72,.30,.085),traceNoise);
  color=mix(color,traceTint,volcanoArea*ringTrace*.22);
  return mix(back,color,edge*(1.-smoothstep(19500.,41500.,h)));
}
`;
