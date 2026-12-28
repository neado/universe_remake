import * as THREE from 'three';
import { flightMapBytes } from './flight-map-bytes.js';
import { planetReliefGLSL } from './planet-relief.js';
import { landingReliefGLSL } from './landing-relief.js';
import { rigilStrataGLSL } from './celestial-flight-styles.js';
import { marsMapGLSL } from './mars-flight-soil.js';
import { marsRockGLSL } from '../gallery/mars-detail.js';

// Periodic multiscale elevation and gradients. Each level is sampled through GPU mip maps.

let reliefPixels;
function generateRelief(n) {
 const a=new Float32Array(n*n),data=new Uint8Array(n*n*4);let seed=633;
 const val=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 let sum=0;
 for(let f=4,k=1;f<=256;f*=2,k*=.575) {
   const d=Float32Array.from({length:f*f},val),g=(x,y)=>d[(y%f)*f+(x%f)];
   sum+=k;
   for(let i=0;i<n*n;i++) {
     let x=i%n*f/n,y=Math.floor(i/n)*f/n,u=Math.floor(x),v=Math.floor(y);
     x-=u;y-=v;x=x*x*(3-2*x);y=y*y*(3-2*y);
     a[i]+=k*((1-y)*((1-x)*g(u,v)+x*g(u+1,v))+y*((1-x)*g(u,v+1)+x*g(u+1,v+1)));
   }
 }
 let H=(x,y)=>a[((y+n)%n)*n+((x+n)%n)]/sum;
 const encode=v=>Math.round(255*Math.max(0,Math.min(1,v)));
 for(let i=0;i<n*n;i++){
   let x=i%n,y=Math.floor(i/n);
   data[4*i]=encode(H(x,y));data[4*i+1]=encode(.5+(H(x+1,y)-H(x-1,y))*10);
   data[4*i+2]=encode(.5+(H(x,y+1)-H(x,y-1))*10);data[4*i+3]=255;
 }
 return data;
}
export function makeRelief() {
 // Reuse immutable CPU pixels across scene changes. Each stage owns its GPU texture.
 const n=512;
 reliefPixels ??= flightMapBytes(768*768*4,n*n*4) ?? generateRelief(n);
 const tex=new THREE.DataTexture(reliefPixels,n,n,THREE.RGBAFormat);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
export const fragmentShader = /* glsl */ `
varying vec3 entryDir;
uniform float h,longitude,crossTrack,fas,tau0,pixel,alpha,uOpacity;
uniform vec3 sun,ph,de;
uniform vec2 moonR,moonLit;
uniform sampler2D rock;
const float R=3389500.,HD=10800.;
const vec3 dark=vec3(.008,.016,.036);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
${planetReliefGLSL}
${rigilStrataGLSL}
${landingReliefGLSL}
${marsMapGLSL}
const float radius=R;
${marsRockGLSL}
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
const mat2 rot=mat2(.8,.6,-.6,.8);
float pit(vec2 p){
 vec2 id=floor(p),z=fract(p)-.5;
 vec2 delta=vec2(hash(id+23.),hash(id+78.))-.5;
 float r=length(z-delta*.32)/(.10+.22*hash(id+91.));
 float prof=-.49*(1.-smoothstep(.22,1.,r))+.21*exp(-sq((r-1.)*6.))+.13*exp(-sq(11.*r));
 return prof*smoothstep(.62,.96,hash(id));
}
float craters(vec2 p,float sz){
 float m=pit(p/85000.+.3)*10600.;
 m+=560.*pit(rot*p/5500.+.28)*(1.-smoothstep(70.,320.,sz));
 m+=32.*pit(p/640.+.14)*(1.-smoothstep(8.,43.,sz));
 return m;
}
// Illustrative geography in the entry chart, not a survey of Mars.
// The long fault, shield apron, northern plain and the smaller landing
// valley stay fixed as the camera crosses the limb and descends.
// Channels: elevation (m), fault shadow, volcanic basalt, dusty lowlands.
vec4 marsDistricts(vec2 p) {
 vec2 km=p*.001;
 float spur=prNoise(rot*km/133.,46.)-.5;
 float talus=prNoise(km/47.,89.)-.5;
 float seam=km.x+.118*(km.y+5300.)+167.*sin(.00175*km.y)+125.*spur+39.*talus;
 float north=smoothstep(290.,1340.,seam+710.*(prNoise(km/880.,130.)-.5));
 vec2 shield=(km-vec2(-710.,-5350.))*vec2(.92,1.12);
 float r=length(shield)+42.*spur+12.*talus;
 float cone=1.-smoothstep(0.,465.,r);
 float caldera=1.-smoothstep(27.,53.,r);
 float shelf=1.-smoothstep(370.,410.,r);
 float lava=1.-smoothstep(400.,1050.,r+350.*spur+92.*talus);
 float branch=seam-305.-145.*sin(.0026*km.y);
 float gorge=min(abs(seam-310.),abs(branch)*1.75+12.);
 float lengthMask=1.-smoothstep(1260.,2120.,abs(km.y+5060.));
 float rift=(1.-smoothstep(22.,102.,gorge))*lengthMask;
 float floorMask=(1.-smoothstep(5.,27.,gorge))*lengthMask;
 // Smaller, asymmetric terraces cross the last 140 km of the route.
 float runoff=km.x+6.+km.y*.18+6.*sin(.059*km.y)+3.8*(prNoise(km/8.,100.)-.5);
 float apron=1.-smoothstep(82.,183.,abs(km.y+52.));
 float local=(1.-smoothstep(1.2,5.7,abs(runoff)))*apron*smoothstep(1.,6.,length(km));
 float relief=15200.*cone+2300.*shelf-4600.*caldera-5900.*rift-1350.*floorMask-2460.*north-1870.*local;
 return vec4(relief,rift*.72+floorMask*.28+local*.91,lava*(1.-.45*cone)+.35*caldera,north);
}
vec3 fallbackGround(vec3 n,vec2 p,float stepm){
 // Each band is warped by longer wavelengths. Suppress detail once its
 // dominant length drops below a few pixels to avoid grids in orbital views.
 vec2 warp=vec2(texture2D(rock,p/915000.).r,texture2D(rock,rot*p/615000.+.34).r)-.5;
 vec3 a=texture2D(rock,p/1430000.+.17*warp).rgb;
 vec3 b=texture2D(rock,rot*p/223000.+warp*.45+vec2(.12,.56)).rgb;
 vec3 c=texture2D(rock,p/39000.+1.6*warp+vec2(a.x,b.x)*.64).rgb;
 vec3 d=texture2D(rock,rot*p/4000.+vec2(b.x,c.x)*1.55).rgb;
 vec3 e=texture2D(rock,p/620.+vec2(c.x,d.x)*1.26).rgb;
 vec3 gravel=texture2D(rock,rot*p/108.+vec2(d.x,e.x)*1.19).rgb;
 vec4 band=1.-smoothstep(vec4(690.,66.,10.,1.5),vec4(3600.,370.,63.,10.),vec4(stepm));
 float ridge=abs(.47-a.x+.18*(b.x-.5)+.12*(c.x-.5));
 float cany=smoothstep(.005,.032,ridge);
 vec2 grad=(a.yz-.5)*.54+((b.yz-.5)*rot)*.52+(c.yz-.5)*.49*band.x
          +((d.yz-.5)*rot)*.43*band.y+(e.yz-.5)*.38*band.z+((gravel.yz-.5)*rot)*.37*band.w;
 // The regional field is evaluated in the same meter coordinates at every
 // altitude, so the mountain provinces and dry channels remain registered.
 float regionalFade=1.-smoothstep(2300.,12100.,stepm);
 vec4 province=marsDistricts(p);
 float regional=planetMountainValleyMeters(p,633.)*regionalFade+province.x;
 float regionalStep=clamp(stepm*1.12,75.,12500.);
 vec2 px=p+vec2(regionalStep,0.),py=p+vec2(0.,regionalStep);
 vec2 regionalGrad=vec2(
   planetMountainValleyMeters(px,633.)*regionalFade+marsDistricts(px).x-regional,
   planetMountainValleyMeters(py,633.)*regionalFade+marsDistricts(py).x-regional)/regionalStep;
 grad=grad*(.46+.54*regionalFade)+regionalGrad*1.67;
 float delta=clamp(1.4*stepm,2.,6700.);
 vec2 diff=vec2(delta,0.);
 grad+=vec2(craters(p+diff,stepm)-craters(p-diff,stepm),craters(p+diff.yx,stepm)-craters(p-diff.yx,stepm))*.35/delta*regionalFade;
 vec3 az=normalize(vec3(0.,n.z,-n.y));
 vec3 rt=normalize(cross(az,n));
 vec3 nm=normalize(n-rt*grad.x-az*grad.y);
 float relief=(a.x-.5)*1.04+(b.x-.5)*.92+(c.x-.5)*.91*band.x
             +(d.x-.5)*.78*band.y+(e.x-.5)*.64*band.z+(gravel.x-.5)*.47*band.w;
 relief*=mix(.34,1.,regionalFade)*(1.-.53*province.w);
 relief+=clamp((regional-province.x)/6500.,-.25,.38);
 float banding=cos(62.*(d.x+.29*e.x+.21*c.x)+5.*gravel.x);
 float base=sat(.48+relief+.075*(cany-.62)*regionalFade+band.w*.048*banding);
 vec3 col=mix(vec3(.168,.102,.088),vec3(.74,.371,.196),smoothstep(.04,.87,base));
 col=mix(col,vec3(.90,.636,.464),.68*smoothstep(.56,.99,base));
 // Long volcanic provinces and asymmetric polar frost read even at
 // whole-disc range, where wind streaks and individual pits disappear.
 float wind=prNoise(rot*p/vec2(1190000.,650000.)+warp*.74,253.);
 float basalt=(1.-smoothstep(.32,.59,wind))*(1.-.52*smoothstep(.33,.77,base));
 col=mix(col,col*vec3(.48,.63,.80)+vec3(.044,.041,.046),max(basalt,.91*province.z));
 col=mix(col,vec3(.83,.495,.287)*(.79+.37*base),.7*province.w);
 col=mix(col,vec3(.94,.57,.34),.46*smoothstep(3000.,13800.,province.x));
 col*=1.+.21*clamp(dot(regionalGrad,vec2(-5.3,4.7)),-1.,1.);
 col=mix(col,vec3(.135,.071,.062)*(.68+.58*base),.87*province.y);
 float wall=smoothstep(.02,.26,province.y)*(1.-smoothstep(.72,1.,province.y));
 col=rigilStrata(col,-7400.*province.y,6.*length(regionalGrad),.48*b.r+.52*c.r,wall*regionalFade);
 float polar=smoothstep(.866,.962,abs(n.x)+.046*(a.x-.5)+.028*(b.x-.5)+.036*n.x);
 col=mix(col,vec3(.91,.86,.81)*(.88+.12*base),polar);
 float sunH=dot(n,sun),day=smoothstep(-.045,.058,sunH);
 float accent=max(.0,dot(nm,sun));
 float brightness=.024+.13*smoothstep(-.2,.12,sunH)+day*(.18+.76*sqrt(accent));
 col*=brightness;
 col+=vec3(.013,.020,.039)*(1.-day);
 return col;
}
// Measured relief and geographic albedo remain fixed under the camera.
// Only add synthetic structure below the native raster footprint.
vec3 mappedGround(vec3 n,vec3 v,vec2 p,float stepm){
 vec2 course;
 vec2 uv=marsUV(p,course);
 float mu=clamp(dot(n,-v),0.,1.);
 float stride=max(marsPi*R/max(1.,float(textureSize(marsDEM,0).y)),stepm*.75);
 vec2 du=vec2(stride/(2.*marsPi*R*max(.025,cos((uv.y-.5)*marsPi))),0.);
 vec2 dv=vec2(0.,stride/(marsPi*R));
 float height=marsMetres(uv);
 float west=marsMetres(uv-du),east=marsMetres(uv+du);
 float south=marsMetres(uv-dv),north=marsMetres(uv+dv);
 vec2 slope=vec2(east-west,north-south)/max(1.,2.*stride);
 vec2 grad=vec2(dot(slope,vec2(course.y,-course.x)),dot(slope,course));
 grad*=marsDEMMix;
 float hollow=clamp((4.*height-east-west-north-south)/stride,-.34,.27)*marsDEMMix;
 vec3 rgb=marsAlbedo(uv);
 float fine=1.-smoothstep(550.,3400.,stepm);
 if(fine>0.){
   // Evaluate the gallery's fractured rock in a stationary planet frame,
   // then project its derivative back into the vehicle tangent frame.
   vec2 c=cos(p/R),s=sin(p/R);
   vec3 radial=vec3(c.x*c.y,c.x*s.y,s.x);
   vec3 eastward=vec3(-s.y,c.y,0.),rightward=cross(radial,eastward);
   float variation;
   vec3 micro=reliefNormal(radial,stepm/R,rightward*grad.x+eastward*grad.y,
      height*marsDEMMix,fine,variation);
   grad=grad*2.3+vec2(dot(rightward,micro),dot(eastward,micro))*1.26;
   rgb*=1.+variation;
 }else{
   grad*=2.3;
 }
 if(stepm<95.){
   vec3 a=texture2D(rock,p/4900.).rgb;
   vec3 b=texture2D(rock,rot*p/640.+.63*a.r).rgb;
   vec3 c=texture2D(rock,p/85.+.51*b.r).rgb;
   vec3 band=1.-smoothstep(vec3(17.,2.,.28),vec3(95.,15.,2.),vec3(stepm));
   float ridge=dot(vec3(a.r,b.r,c.r)-.5,band*vec3(.87,.73,.62));
   rgb*=clamp(1.+ridge,.55,1.52);
   grad+=((a.gb-.5)*band.x+((b.gb-.5)*rot)*band.y+(c.gb-.5)*band.z)*.34;
 }
 vec3 along=normalize(vec3(0.,n.z,-n.y));
 vec3 across=normalize(cross(along,n));
 vec3 face=normalize(n-across*grad.x-along*grad.y);
 float incidence=dot(n,sun),lit=max(0.,dot(face,sun));
 float day=smoothstep(-.045,.058,incidence);
 float reflectance=.63*lit+.58*lit/(lit+mu+.13)+.084*max(0.,incidence);
 rgb*=(.014+day*(reflectance+.065))*(1.+.72*hollow);
 return pow(max(rgb,vec3(0.)),vec3(1./2.2));
}
vec3 ground(vec3 n,vec3 v,float t,float lat,float lon){
 vec2 p=vec2(lat+crossTrack,lon);
 float stepm=clamp(t*pixel,.25,42000.);
 // One bounded correction to the ray hit. A grazing ray must converge
 // back to the analytic limb, and the pad keeps its own collision datum.
 float incidence=max(0.,-dot(n,v));
 float displace=marsDEMMix*smoothstep(.12,.42,incidence)*smoothstep(4500.,24000.,h);
 if(displace>0.){
   vec2 course;
   float rise=marsMetres(marsUV(p,course));
   vec3 forward=normalize(vec3(0.,n.z,-n.y));
   vec2 dir=vec2(dot(v,cross(forward,n)),dot(v,forward));
   p-=dir*(clamp(rise,-.17*h,.17*h)*displace/incidence);
 }
 vec3 col=vec3(0.);
 if(marsColorMix<1.)col=fallbackGround(n,p,stepm);
 if(marsColorMix>0.)col=mix(col,mappedGround(n,v,p,stepm),marsColorMix);
 // The welded grid is only 760 metres across. Do not paint its high
 // contrast square outline onto distant photographs of the landing site.
 float footprint=length(p-vec2(0.,7.));
 float nearPad=(1.-smoothstep(60.,325.,footprint))*(1.-smoothstep(1.,5.,stepm));
 return mix(col,landingSoil(col,p,stepm,sun),mix(1.,.48*nearPad,marsColorMix));
}
float stars1(vec2 p,float seed,float width){
 vec2 cell=floor(p),q=fract(p);
 float k=hash(cell+seed);
 vec2 d=q-.12-.76*vec2(hash(cell+seed+234.),hash(cell+seed+54.));
 float mag=pow(sat((k-.66)/.34),7.);
 return mag*exp(-dot(d,d)*1.7/(width*width));
}
vec3 space(vec3 v){
 float a=atan(-v.z,v.y)+fas,b=asin(v.x);
 vec2 st=vec2(a,b);
 float size1=clamp(34.*pixel,.025,.105);
 float starlight=stars1(st*36.,134.,size1)*.80+stars1(st*83.,23.,size1*1.94)*.56;
 return dark*(1.4+.45*texture2D(rock,st*1.9).r)+vec3(.81,.91,1.)*starlight;
}
vec3 moon(vec3 sky,vec3 v,vec3 c,float r,float lit){
 vec3 dv=v-c;
 float ang=length(dv),aa=pixel*.53;
 float a=(1.-smoothstep(max(0.,r-aa),r+aa,ang))*min(1.,3.14159*sq(r/pixel));
 vec3 n=normalize(dv/max(r,pixel*.3)-c*sqrt(max(.0001,1.-sq(ang/r))));
 float lightMix=lit<0.?0.:mix(lit,max(0.,dot(n,sun)),smoothstep(.5,2.1,r/pixel));
 return mix(sky,vec3(.015,.021,.032)+vec3(.85,.775,.624)*lightMix,a);
}
float altRay(float s,float B,float C) {
 float e=C+s*(s+2.*B);
 return max(0.,e/(sqrt(max(0.,R*R+e))+R));
}
void main(){
 vec3 v=normalize(entryDir);
 float B=v.y*(R+h),C=h*(2.*R+h),L=B*B-C;
 bool hit=B<0.&&L>=0.;
 float t=hit?C/(-B+sqrt(max(0.,L))):0.;
 vec3 pt=vec3(v.x*t,R+h+v.y*t,v.z*t);
 vec3 n=normalize(pt);
 vec3 soil=vec3(0.);
 if(hit)soil=ground(n,v,t,R*atan(n.x,max(1.e-6,length(n.yz))),longitude+R*atan(-n.z,n.y));
 float glare=length(v-sun),solar=smoothstep(-.22,.04,sun.y);
 vec3 bg=space(v);
 bg*=1.-.93*solar*(1.-smoothstep(7500.,78000.,h));
 bg=moon(bg,v,ph,moonR.x,moonLit.x);
 bg=moon(bg,v,de,moonR.y,moonLit.y);
 float disc=1.-smoothstep(.00307-pixel*.5,.00307+pixel*.5,glare);
 bg+=vec3(1.,.83,.61)*(disc*2.5+.33*exp(-glare*33.)+.7*exp(-glare*136.)+.028*exp(-glare*6.));
 if(hit)bg=soil;
 float dext=L+180000.*(2.*R+180000.);
 float end=hit?t:max(0.,-B+sqrt(max(dext,0.)));
 float start=max(0.,-B-sqrt(max(dext,0.)));
 float mid=clamp(-B,start,max(start,end));
 float tau=0.,on=0.,red=0.;
 if(dext>0.&&end>start&&tau0>0.){
   for(int j=0;j<2;j++){
     float e=(j==0?start:end)-mid;
     if(abs(e)<.01)continue;
     for(int i=0;i<10;i++){
       float z=(float(i)+.5)*.1;
       float s=mid+e*z*z;
       float H=altRay(s,B,C);
       float weight=exp(-H/HD)*abs(e)*z*.2*tau0/HD;
       vec3 P=(vec3(0.,R+h,0.)+v*s)/(R+H);
       float a=dot(P,sun);
       float light=smoothstep(-.095,.05,a+.79*sqrt(2.*H/R));
       on+=weight*light;
       red+=weight*light*(1.-smoothstep(.01,.37,a));
       tau+=weight;
     }
   }
 }
 float sh=on/max(.00001,tau),twilight=red/max(.00001,on);
 float dustPath=tau*(hit?mix(.73,1.,smoothstep(.87,.996,1.-abs(dot(v,n)))):1.);
 if(hit) dustPath*=1.-.48*marsColorMix*smoothstep(.035,.31,abs(dot(v,n)));
 float tr=exp(-dustPath), haze=1.-exp(-dustPath*.83);
 vec3 skyCol=mix(vec3(.905,.578,.375),vec3(.873,.365,.153),twilight*.69);
 float atGround=exp(-h/HD);
 float glint=exp(-glare*7.);
 skyCol=mix(skyCol,vec3(.53,.71,.9),glint*.94);
 skyCol+=vec3(.125,.154,.186)*exp(-glare*3.);
 skyCol=mix(vec3(.035,.043,.075),skyCol,sh);
 vec3 color=bg*tr+skyCol*haze*(1.-uOpacity*smoothstep(14000.,96000.,h));
 if(!hit)color+=vec3(.42,.293,.20)*solar*sqrt(atGround)*clamp(tau0*2.,0.,1.)*(1.-haze);
 color+=vec3(.008,.017,.032)*(1.-haze);
 if(!hit)color+=vec3(.89,.844,.79)*disc*.78*min(1.,3.*tr);
 color+=(hash(gl_FragCoord.xy)-.5)*.006;
 // The palette above is specified in display space. Three handles the
 // output transform, including offscreen linear render targets.
 gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(2.2)),alpha);
 #include <colorspace_fragment>
}
`;
