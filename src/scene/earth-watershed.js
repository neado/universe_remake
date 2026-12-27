import * as THREE from 'three';
import { flightMapBytes } from './flight-map-bytes.js';
import { shapeRegion, regionGLSL } from './earth-landforms.js';
import { cityRoof, waterfrontHeight } from './earth-city-lights.js';
import { planetLiquidGLSL } from './planet-liquid.js';

// Metres east and north of the pad. The two height bytes are linear, so the
// same four taps work for the GPU surface and the pilot's ground clearance.
const N=768, extent=36864, spacing=extent/N;
let pixels;
const mix=(x,y,t)=>x+(y-x)*t;
const fade=(x,a,b)=>THREE.MathUtils.smoothstep(x,a,b);
function heights() {
  pixels ??= flightMapBytes(0,N*N*4);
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
      const code=Math.round(waterfrontHeight(x,y,shaped,water)*16);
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

// Building footprints sit on the bare DEM. Keep the roof out of the map
// used to generate the city, but include it for both pilot and chase eye.
export function flightFloor(x,north) {
  return Math.max(watershedHeight(x,north),cityRoof(x,north,watershedHeight));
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
${planetLiquidGLSL}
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
      // A metre of error on a steep wall can cross several rock beds.
      // Refine the visible intersection before deriving material coordinates.
      for(int j=0;j<8;j++){
        float m=(prev+s)*.5;
        if(h+v.y*m+dot(d,d)*m*m/(2.*R)>ridgeHeight(eye+d*m)) prev=m;
        else s=m;
      }
      hit=true;t=.5*(prev+s);p=eye+d*t;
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
  vec2 current=liquidFlow(p,cloudElapsed,vec2(.46,-.81),120.);
  vec2 q=rot*p;
  vec2 wind=vec2(.63,-.39)*cloudElapsed;
  vec2 flowBend=vec2(texture2D(rock,(current+wind)/157.).r,
                     texture2D(rock,rot*current/96.+.23).r)-.5;
  q+=flowBend*14.;
  vec2 waves=vec2(texture2D(rock,(q+wind)/vec2(860.,201.)).r,
                   texture2D(rock,(p+wind+flowBend*7.)/vec2(278.,93.)).r)-.5;
  waves.y+=.12*liquidWave(current,cloudElapsed,102.);
  vec2 chop=vec2(texture2D(rock,(q*1.7+wind*2.2)/vec2(174.,47.)).r,
                 texture2D(rock,(p*1.3-wind*1.4)/vec2(91.,34.)).r)-.5;
  waves+=chop*.19;
  // Grazing rays span many metres along the water. Retire short crests
  // before the horizon compresses them into parallel, shimmering stripes.
  float waterPixel=pixel*t/max(.09,abs(v.y));
  float waveDetail=1.-smoothstep(.85,4.5,waterPixel);
  float swell=sin(dot(p,vec2(.126,.47))+20.*waves.x+cloudElapsed*.73);
  float crossSea=sin(dot(q,vec2(-.18,.69))+9.*waves.y-cloudElapsed*1.04);
  waves.y+=waveDetail*(.19*swell+.13*crossSea);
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
  float ripple=smoothstep(.21,.54,waves.y+.29*waves.x)*(.22+.78*waveDetail);
  float crest=smoothstep(.43,.66,chop.x+.38*waves.y+.18*sin(dot(p,vec2(.011,.083))+cloudElapsed*1.6));
  float foam=liquidShoreFoam(depth,waves.y,.41)*.65;
  foam=max(foam,crest*(1.-smoothstep(.18,.78,depth))*.46);
  // Break up the broad wave bands at skimming height. Keep these short
  // crests attached to the water and filter them out before they alias.
  float nearWater=(1.-smoothstep(.18,1.1,waterPixel))*(1.-smoothstep(60.,280.,h));
  if(nearWater>.001) {
    vec2 rip=mix(p+wind*1.35,current,.64);
    float gust=textureLod(rock,rot*rip/vec2(78.,49.),0.).r;
    float cap=textureLod(rock,(rip+chop*1.1)/vec2(32.,8.),0.).r;
    float rough=textureLod(rock,(rot*rip+chop*.9)/vec2(11.,5.4),0.).r;
    float breaker=sin(dot(rip,vec2(-.84,1.1))+gust*8.+chop.y*4.-cloudElapsed*.46);
    float crestLine=sin(dot(rip,vec2(.29,1.73))+waves.x*8.+gust*4.+1.6*breaker);
    float curls=smoothstep(.525,.72,.41*cap+.27*gust+.16*crestLine+.16*rough);
    curls*=smoothstep(.29,.63,rough+.15*breaker);
    ripple*=1.+nearWater*(.64*breaker+.86*(rough-.5));
    foam=max(foam,nearWater*curls*(.3+.47*smoothstep(.35,.73,cap)));
    bed*=1.+nearWater*(.35*(gust-.5)+.21*(cap-.5)+.055*crestLine);
  }
  float night=smoothstep(-.19,.06,-sun.y);
  float moonlit=pow(max(0.,dot(ray,visibleMoonDir())),116.)*night;
  vec3 reflected=mix(bed,sky,fresnel)
    +vec3(1.,.93,.68)*(.13*pow(shimmer,42.)+.93*pow(shimmer,480.))
    +vec3(.34,.57,.92)*moonlit*(.22+.64*ripple);
  // The lakefront shares its facade map with the direct view. Limit the
  // second ray to the night waterfront and let the small chop break it up.
  if(night>.01 && ray.y>0. && t<3900. && length(p-vec2(2256.,5424.))<2800.) {
    vec3 mirror=normalize(vec3(ray.x,-ray.z,ray.y)+vec3(chop*.022,waves.y*.11));
    float distanceHit;
    vec3 lamps;
    if(waterfront(vec3(p,1.),mirror,2500.,distanceHit,lamps)) {
      float reflection=night*(1.-smoothstep(850.,2500.,distanceHit))*(1.-smoothstep(2700.,3900.,t));
      reflected+=lamps*reflection*(.13+.5*fresnel)*(.65+.7*ripple);
    }
  }
  // Keep the volcanic lake's wind streaks readable from the panorama camera.
  // The boost is local to the lake basin so ordinary watershed lakes keep
  // their quieter surface response.
  vec2 volcanicCenter=vec2(9200.,-5000.);
  float volcanicDistance=length(p-volcanicCenter);
  float volcanicWater=1.-smoothstep(980.,1600.,volcanicDistance);
  vec2 crossWind=p*rot+wind*1.7+flowBend*9.;
  float gustWarp=texture2D(rock,crossWind/vec2(1630.,1143.)).r-.5;
  vec2 gustUV=(crossWind+vec2(gustWarp*131.,gustWarp*45.+5.*waves.x))/vec2(201.,38.);
  float volcanicGust=texture2D(rock,gustUV+.17).r;
  float whitecaps=smoothstep(.55,.74,volcanicGust+.4*waves.y+.24*chop.x+.38*gustWarp);
  float breakers=smoothstep(.095,.28,depth)*(1.-smoothstep(.32,.60,depth));
  float foamBand=smoothstep(.41,.9,.5+.5*sin(47.*depth+11.*waves.x-cloudElapsed*.85));
  foam=max(foam,breakers*foamBand*(.075+.49*whitecaps)*(1.-smoothstep(5.,18.,waterPixel)));
  reflected+=vec3(.09,.16,.195)*whitecaps*volcanicWater*smoothstep(.28,2.,waterPixel)*(1.-smoothstep(5.,15.,waterPixel));
  // Keep the panorama readable without turning the whole basin into a white
  // ring. Foam receives a restrained boost, while finer ripples follow a
  // second wind field so their cadence stays irregular across the lake.
  float foamFocus=1.+volcanicWater*(.08+.18*volcanicGust);
  float rippleFocus=1.+volcanicWater*(.16+.32*volcanicGust);
  float crestLight=max(foam*.82*foamFocus,.12*ripple*rippleFocus);
  return liquidTint(reflected,vec3(.83,.94,.98)*(1.-.86*night),waves.y,crestLight,.11);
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
  vec4 heights=vec4(ridgeHeight(p-k),ridgeHeight(p+k),ridgeHeight(p+k.yx),ridgeHeight(p-k.yx));
  vec2 slope=(heights.xz-heights.yw)/88.;
  vec3 face=normalize(vec3(slope.x,1.,slope.y));
  // A foreshortened mountainside can cover many more metres per pixel
  // than a face-on cliff at the same distance. Fade to the local mean.
  float footprint=t*pixel/max(.21,abs(dot(face,v)));
  float detail=1.-smoothstep(.85,5.8,footprint);
  float relief=1.-smoothstep(4.,21.,footprint);
  float hollow=dot(heights-vec4(alt),vec4(.25))*face.y;
  float shelter=smoothstep(1.,17.,hollow);
  float crest=smoothstep(1.,19.,-hollow);
  float grove=texture2D(rock,p/4940.+.34).r;
  vec2 warp=vec2(texture2D(rock,rot*p/2780.).r,texture2D(rock,p/1570.).r)-.5;
  vec2 wall=rot*p+alt*vec2(.31,.64)+warp*317.;
  vec3 grit=texture2D(rock,wall/vec2(1320.,715.)+.16).rgb;
  float fine=mix(.5,texture2D(rock,rot*wall/327.+.35).r,relief);
  float timber=texture2D(rock,(rot*p+213.*warp)/1280.+.27).r;
  float forest=smoothstep(.463,.51,.46*grove+.34*timber+.12*fine+.08*grit.r);
  float wood=smoothstep(220.,1140.,length(p));
  float patchLight=smoothstep(.50,.56,.50*grove+.35*grit.r+.15*fine);
  vec3 grass=mix(vec3(.345,.632,.257),vec3(.773,.814,.36),patchLight);
  vec3 pine=treeCover(p,footprint)*(.70+.62*timber);
  vec3 color=mix(grass,pine,forest*wood);
  color*=.898+.151*grit.r+.074*fine;
  float steep=length(slope);
  float cliff=smoothstep(.86,1.,steep*.65+.27*(grit.r-.5)+alt/1600.);
  vec3 grain=mix(vec3(.5),texture2D(rock,(rot*wall+grit.r*26.)/vec2(175.,79.)).rgb,detail);
  float veins=smoothstep(.26,.76,.45*grit.r+.35*fine+.2*grain.r);
  vec3 crag=mix(vec3(.284,.462,.59),vec3(.769,.714,.623),smoothstep(.36,.62,veins));
  vec3 alpine=mix(color,mix(vec3(.096,.427,.356),vec3(.305,.672,.355),smoothstep(.43,.52,veins)),
    smoothstep(440.,790.,alt)*.83);
  color=mix(alpine,crag,cliff);
  float snow=smoothstep(1210.,1330.,alt+415.*(grit.r-.5)+102.*(fine-.5)-steep*236.);
  color=mix(color,vec3(.958,.967,1.),snow);
  float bedHeight=max(0.,h+v.y*t+dot(v.xz,v.xz)*t*t/(2.*R));
  color=regionPaint(color,p,bedHeight,steep,veins,footprint);
  // Bedding follows the mountain instead of the screen. Break ledges
  // along the downhill gradient and retire them before they become lines.
  float exposure=smoothstep(.24,.95,steep)*(1.-snow*.87)*relief;
  vec2 strata=vec2(dot(rot*p,vec2(.74,.32)),alt+.06*p.x-.08*p.y)+warp*115.+grit.rg*56.;
  vec2 breaks=texture2D(rock,strata/vec2(243.,790.)+fine*.05).rg;
  float ledge=texture2D(rock,(strata+breaks*26.)/vec2(720.,153.)).r;
  float fissure=smoothstep(.53,.71,breaks.x+.18*(grain.r-.5))*(1.-smoothstep(.36,.59,ledge));
  color*=1.+exposure*(.52*(ledge-.5)-.29*fissure+.26*(veins-.5));
  vec2 bump=(grit.gb-.5)*(.11+.32*cliff)*relief+(grain.gb-.5)*.17;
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
  float band=.35*smoothstep(.21,.45,direct)+.21*smoothstep(.59,.82,direct)+.44*direct;
  vec3 shadeColor=color*vec3(.52,.637,.79)+vec3(.026,.053,.082)*(.52+.48*face.y);
  color=mix(shadeColor,color*vec3(1.105,1.07,.908),band);
  // Reuse the height taps to deepen sheltered folds and catch sunlight
  // on projecting ridges. The broad light shapes survive the detail fade.
  color*=1.-shelter*(.26-.12*band)+crest*(.055+.12*band);
  // Compress sunlit snow gently so ridges retain their blue shadow detail.
  vec3 excess=max(color-.805,vec3(0.));
  color=mix(color,min(color,vec3(.805))+.18*(1.-exp(-excess*5.55)),snow);
  // Apply the night-side terrain lift before the city pass. Otherwise the
  // emissive roads and windows are multiplied down with the dark land and
  // disappear into thin orange traces.
  color*=mix(vec3(.065,.088,.16),vec3(1.),day);
  float roads=(1.-smoothstep(.13,.48,steep))*(1.-day*.82*smoothstep(1.,6.,footprint));
  color=mix(color,streets(p,color,day,clamp(t*pixel,1.,24000.)),roads);
  float lake=smoothstep(.043,.155,land.b);
  if(lake>0.) color=mix(color,alpineLake(p,v,land.b,t),lake);
  // Shallow, cool air gathers in the valleys. The planetary scattering
  // pass handles the rest of the column, including the overhead view.
  float lateral=length(v.xz)*max(0.,t-480.);
  float column=lateral*exp(-.00031*h-.00071*alt);
  float veil=1.-exp(-column*.000094);
  vec3 air=mix(vec3(.026,.058,.116),vec3(.49,.699,.878),day);
  color=mix(color,air,veil*(.64+.24*day));
  float valleyMist=(1.-exp(-lateral*.00013))*(1.-smoothstep(90.,950.,alt))
                  *exp(-h*.00053)*(1.-lake);
  color=mix(color,air,valleyMist*(.16+.12*shelter));
  return mix(back,color,edge*(1.-smoothstep(19500.,41500.,h)));
}
`;
