import { NOTUS_TERRAIN } from './terrain.mjs';
export default `precision highp float;
uniform vec2 uSize;
uniform vec3 uMoon;
uniform vec3 uView;
uniform vec3 uLight;
uniform float uGain;
uniform float uMode;
uniform float uGuide;
uniform float uRingAngle;
uniform vec3 uParent;
uniform vec3 uAperture;
uniform float uReference;
uniform sampler2D uTransmission;

${NOTUS_TERRAIN}
float hs(float n){return fract(sin(n)*43758.5453);}
vec3 turn(vec3 p){
 float a=uView.x,b=uView.y;
 p=vec3(cos(a)*p.x+sin(a)*p.z,p.y,-sin(a)*p.x+cos(a)*p.z);
 return vec3(p.x,cos(b)*p.y-sin(b)*p.z,sin(b)*p.y+cos(b)*p.z);
}
vec3 stars(vec2 q,float grid,float threshold){
 vec2 uv=q*grid, cell=floor(uv), f=fract(uv);
 float key=dot(cell,vec2(41.21,127.17)), rand=hs(key+4.19);
 vec2 spot=.18+.64*vec2(hs(key+7.11),hs(key+19.2));
 float d=length(f-spot);
 return mix(vec3(.89,.57,.34),vec3(.43,.68,.91),hs(key+1.91))*smoothstep(threshold,1.,rand)
  *exp(-d*d/(.0035+.012*rand*rand));
}
vec3 sky(vec2 q){
 vec2 qq=vec2(q.x*.56,q.y);
 float strand=exp(-7.*abs(q.y+q.x*.28+.28+.09*nf(vec3(q*3.,3.))));
 vec3 violet=mix(vec3(.025,.039,.066),vec3(.085,.042,.034),smoothstep(-1.,1.,q.x));
 vec3 c=vec3(.0030,.0075,.014)+violet*strand*(.38+.63*nf(vec3(q*3.,6.2)))+.013*exp(-1.3*dot(qq,qq));
 return c+.48*stars(q,31.,.91)+.20*stars(q+23.117,68.,.89)+.063*stars(q+43.81,128.,.80);
}
vec3 giant(vec3 n) {
 float l=max(dot(n,normalize(vec3(-.78,.58,.60))),0.);
 // Refract the flow around a sheared vortex, not a circular decal.
 vec2 eddy=(n.xy-vec2(-.22,.22))*vec2(1.,2.35);
 float radius=length(eddy);
 float twist=2.6*exp(-43.*radius*radius);
 float bend=eddy.x*sin(twist)+eddy.y*(cos(twist)-1.);
 n.y+=bend/2.35;
 float warp=nf(n*vec3(6.,11.,8.));
 float s=n.y+.056*warp+.021*sin(9.*n.x+10.*n.z)*smoothstep(.16,.77,warp);
 float bands=.45+.09*sin(25.*s)+.046*sin(64.*s+.7)+.32*nf(vec3(n.x*3.5,s*83.,n.z*13.));
 bands+=.16*nn(vec3(n.x*15.,s*154.,n.z*11.))*sin(13.*s+.3);
 vec3 albedo=mix(vec3(.082,.19,.221),vec3(.45,.69,.73),bands);
 float storm=(.35+.5*warp)*nrim(radius,.112,.080);
 albedo*=.78+.31*warp+.13*nn(vec3(n.x*45.,s*247.,n.z*29.));
 albedo=mix(albedo,vec3(.70,.74,.66),storm);
 return albedo*(.026+1.38*l)+vec3(.16,.41,.62)*pow(1.-n.z,9.)*(.04+.21*l);
}
vec2 ringUV(vec2 q){
 if(uMode==4.)return vec2(.996*q.x+.09*q.y,-.09*q.x+.996*q.y);
 return vec2(.966*q.x+.259*q.y,-.259*q.x+.966*q.y);
}
vec4 ringSample(vec2 p,float angle,float pix){
 float absSin=abs(sin(angle));
 // Analytic min projected thickness for antialiasing; brightness limited by
 // projected width near exactly zero. No finite thick facade at plane crossing.
 float rho=length(vec2(p.x,p.y/max(absSin,pix*1.45)));
 float aa=max(.012,pix/max(absSin,.11)*.25);
 float a=smoothstep(1.25-aa,1.34+aa,rho)*(1.-smoothstep(2.82-aa,2.855+aa,rho));
 a*=1.-.92*nrim(rho,2.10,.077+aa*.4);
 a*=1.-.52*nrim(rho,1.53,.036+aa*.7);
 float strand=sin(112.*rho)*.16+sin(51.*rho)*.12+sin(187.*rho)*.075;
 float strata=.55+strand+nn(vec3(rho*68.,4.3,2.))*.24;
 float inner=smoothstep(1.31,1.66,rho), outer=smoothstep(2.32,2.76,rho);
 vec3 c=mix(vec3(.28,.34,.36),vec3(.84,.71,.51),inner*(1.-outer*.65));
 c=mix(c,vec3(.35,.63,.69),outer*.64);
 float weight=clamp(absSin*8.9+.20,.18,1.);
 return vec4(c*(.72+.54*strata),a*(.44+.50*strata)*weight);
}
void main(){
 vec2 q=(2.*gl_FragCoord.xy-uSize.xy)/uSize.y;
 float aspect=uSize.x/uSize.y;
 float narrow=1.-smoothstep(.67,.99,aspect);
 vec2 center=vec2(-.60,.22);float pr=.29;
 if(uMode==1.){center=vec2(-.30,.04);pr=.425;}
 if(uMode==2.){center=vec2(-.78,.40);pr=.13;}
 if(uMode==3.){center=vec2(-.81,.39);pr=.13;}
 center.x*=mix(1.,.76,narrow);
 if(uMode==4.){center=uParent.xy;pr=uParent.z;}
 vec2 p=(q-center)/pr, ru=ringUV(p);
 float ds=length(p), pix=2./(pr*uSize.y);
 float B=uRingAngle;
 vec4 rt=ringSample(ru,B,pix);
 float glowed=exp(-2.7*pow(max(0.,ds-1.0),2.))*.007;
 vec3 color=sky(q)+vec3(.060,.113,.148)*glowed;
 bool nearRing=ru.y*B<0.;
 // Project the parent penumbra onto the portions of the ring behind it.
 if(!nearRing){
  vec3 point=vec3(p,ru.y*cos(B)/max(.012,abs(sin(B)))*sign(-B));
  vec3 sun=normalize(vec3(-.78,.58,.60));
  float along=max(0.,-dot(point,sun));
  float shade=smoothstep(.96,1.04,length(point+along*sun));
  color=mix(color,rt.rgb*(.15+.85*shade),rt.a);
 }
 float giantMask=1.-smoothstep(1.-pix,1.+pix,ds);
 if(giantMask>0.) {
  vec3 n=normalize(vec3(p,sqrt(max(0.,1.-dot(p,p)))));
  color=mix(color,giant(n),giantMask);
 }
 if(nearRing && uMode!=4.)color=mix(color,rt.rgb,rt.a);
 vec2 pt=(q-uMoon.xy)/uMoon.z;
 float d=length(pt), theta=atan(pt.y,pt.x);
 float outline=1.+.012*sin(theta*3.+1.)+.008*sin(theta*7.-1.2)+.005*sin(theta*13.);
 float edge=1.8/(uMoon.z*uSize.y);
 float disk=1.-smoothstep(outline-edge,outline+edge,d);
 if(disk>0.) {
  vec2 d0=pt/outline;
  vec3 n=normalize(vec3(d0,sqrt(max(0.,1.-dot(d0,d0)))));
  vec3 local=turn(n);
  vec3 l=turn(normalize(uLight));
  vec3 resolved=notusShade(local,l,uMode==2.?1.:.3);
  if(uMode==4.)resolved*=.77;
  color=mix(color,resolved,disk);
 }
 // Eclipse station is a LINE-OF-SIGHT ring occultation, not a shadow painted
 // on the moon. Only the nearer part of the annulus is in front of Notus.
 if(uMode==4.&&nearRing){
  float rho=length(vec2(ru.x,ru.y/sin(B)));
  float direct=texture2D(uTransmission,vec2(rho/3.,.5)).r;
  // In the control view, switch only the foreground medium out of the
  // line of sight to the moon. The parent and the terrain never move.
  float transmission=mix(direct,1.,disk*uReference);
  vec3 fibers=rt.rgb*mix(.70,.062,disk);
  color=mix(fibers,color,transmission);
 }
 if(uMode==4.&&uGuide>.5){
  vec2 dA=q-uAperture.xy;
  float px=2./uSize.y;
  float circle=abs(length(dA)-uAperture.z);
  float mark=1.-smoothstep(.45*px,1.5*px,circle);
  float dash=1.-smoothstep(.4*px,1.25*px,min(abs(dA.x),abs(dA.y)));
  mark=max(mark,dash*(1.-smoothstep(6.*px,8.*px,circle))*step(3.*px,circle));
  color=mix(color,vec3(1.55,.76,.18)/uGain,mark);
 }
 if(uGuide>.5){
  if(uMode==1.||uMode==4.){
   float trace=nrim(ru.y,0.,.011+pix*.17)*smoothstep(1.,1.14,abs(ru.x))*(1.-smoothstep(3.05,3.22,abs(ru.x)));
   trace*=smoothstep(.35,.49,fract(ru.x*13.));
   color+=vec3(.082,.19,.18)*trace*(1.-.9*disk);
  }else{
   float frame=nrim(d,outline+.050,.0038)*step(.91,abs(cos(theta*2.+.66)));
   color+=vec3(.08,.19,.18)*frame;
  }
 }
 color*=1.-.15*max(0.,length(q*vec2(.46,.71))-.35);
 color=vec3(1.)-exp(-color*(1.40*uGain));
 gl_FragColor=vec4(pow(max(vec3(0.),color),vec3(.78)),1.);
}`;
