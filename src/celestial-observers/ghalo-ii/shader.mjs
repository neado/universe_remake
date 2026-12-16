export const vertex = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

// Screen-space fictional optics; q is in half-frame heights. All scene layers
// are linear until the output shoulder. No NASA image assets, measured spectra,
// or claims of relativistic ray tracing. Order: sky, accretion system, far ring,
// planet, near ring, moon. Translate the camera rather than spinning sky shells.
export const fragment = `
precision highp float;
uniform vec2 uSize;
uniform vec3 uMoon, uGiant, uHole;
uniform vec2 uSpin;
uniform float uOpen, uGain, uMode, uGuides, uLens, uPass;
uniform sampler2D uLattice;

float sq(float x){ return x*x; }
float soft(float x){ return exp(-x*x); }
float sat(float x){ return clamp(x,0.,1.); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float n2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  return texture2D(uLattice,(i+.5+f*f*(3.-2.*f))*(1./256.)).r;
}
float n3(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 a=texture2D(uLattice,(i.xy+i.z*vec2(37.,17.)+f.xy+.5)*(1./256.)).rg;
  return mix(a.r,a.g,f.z);
}
float cloud(vec2 p){
  mat2 r=mat2(1.61,-1.27,1.27,1.61);
  float n=.51*n2(p);
  p=r*p+17.;n+=.26*n2(p);
  p=r*p+10.;n+=.13*n2(p);
  p=r*p+2.;n+=.067*n2(p);
  return n+.033*n2(r*p);
}
float stone(vec3 p){
  return .51*n3(p)+.265*n3(2.04*p.zxy+17.)+.135*n3(4.23*p.yzx+9.)+.07*n3(8.37*p+13.);
}
vec3 turn(vec3 n){
  n.xz=rot(uSpin.x)*n.xz;
  n.yz=rot(-uSpin.y)*n.yz;
  return n;
}
vec3 stars(vec2 q,float scale,float chance,float width){
  vec2 p=q*scale;
  vec4 seed=texture2D(uLattice,(floor(p)+.5)/256.);
  vec2 d=(fract(p)-.18-seed.xy*.64)/scale;
  vec2 pix=d*.5*uSize.y;
  float rarity=smoothstep(chance,1.,seed.w);
  float radius=width*(.6+seed.z*.8);
  float r=length(pix)/radius;
  float core=soft(r);
  float flare=soft(r*.31)*.042+soft(r*.09)*.004;
  if(width>1. && rarity>.66) flare+=.061*(soft(pix.x*1.6)+soft(pix.y*1.6))*soft(r*.20);
  return mix(vec3(.37,.65,1.),vec3(1.,.79,.52),seed.z)*rarity*(core+flare);
}
vec3 sky(vec2 q){
  // Irregular interstellar lane: one field anchors wisps, opaque dust and
  // filaments. Leave the upper left dark around the hot caustic.
  vec2 p=rot(-.53)*(q-vec2(.07,-.05));
  float a=cloud(p*1.77+11.);
  p.y+=.26*sin(p.x*2.15)+.88*(a-.5);
  vec2 u=p*vec2(3.7,5.1);
  float b=cloud(u+3.*a),c=cloud(3.05*u.yx+3.3*b);
  float f=cloud(9.*u+vec2(b,c)*4.);
  float gas=.51*b+.29*c+.2*f;
  float edge=p.y+.86*(gas-.5)+.12*(f-.5);
  float bank=soft((edge+.04)*2.2);
  float fire=soft((edge-.19)*9.)*.6+soft((edge+.16)*5.);
  float curl=soft((gas-.48)*42.)+.52*soft((c-.54)*29.);
  float knots=smoothstep(.31,.78,gas);
  float dust=exp(-2.9*bank*smoothstep(.38,.66,b+.37*(f-.5)));
  vec3 bg=vec3(.00054,.0011,.0034)+vec3(.0011,.004,.009)*soft((p.y+.13)*1.5);
  vec3 mist=mix(vec3(.0035,.024,.050),vec3(.042,.019,.037),smoothstep(-.7,.7,p.x+.75*b));
  bg+=mist*bank*(.22+1.5*knots+.33*curl);
  float whorl=soft((edge-.18)*21.)+.62*soft((edge+.24)*26.);
  float thread=soft((f-.42)*25.)+.33*soft((f-.58)*56.);
  bg+=vec3(.012,.062,.108)*fire*(.11+.89*knots)*(.12+.89*curl);
  bg+=vec3(.21,.083,.026)*whorl*(.16+.8*knots)*(.12+.57*thread);
  bg+=stars(q+4.01,57.,.74,.31)*.16+stars(q-.27,18.,.87,.62)*.6
     +stars(q+3.94,5.7,.92,1.17)*1.55;
  return bg*dust;
}

// A rest-frame optical-depth profile shared by the near disk and its
// compressed far-side images. Log-radius and an advected polar coordinate
// keep differential turbulence attached to the annuli, not to the screen.
vec3 diskAt(float r,vec2 dir,float footprint,float boost) {
  float x=log(max(r,1.));
  vec2 a=rot(-1.4*x+.8*uPass/(.6+r))*dir;
  float turbulence=cloud(a*vec2(4.2,3.)+x*vec2(14.,13.));
  float wind=cloud(a*15.+x*vec2(61.,34.)+2.8*turbulence);
  float grain=n2(vec2(x*236.,a.x*42.+wind*1.4));
  float resolved=1.-smoothstep(.012,.092,footprint);
  float wisps=(.24+.98*turbulence+.39*wind)*mix(1.,.33+grain*1.25,resolved);
  float edge=smoothstep(1.05,1.29,r)*(1.-smoothstep(2.12,4.9,r+.36*turbulence));
  float inner=exp(-1.64*max(0.,r-1.12));
  vec3 heat=mix(vec3(1.,.083,.005),vec3(1.,.64,.26),sat(1.06*inner+.42*wind));
  heat=mix(heat,vec3(1.,.94,.78),sat((boost-.62)*.65*inner));
  return heat*wisps*boost*edge*(3.33*inner+.19/(r+.01));
}
vec3 accretion(vec2 q,vec3 bg) {
  vec2 p=rot(-.135)*(q-uHole.xy)/uHole.z;
  float d=length(p),px=2./(uHole.z*uSize.y);
  if(d>9.)return bg;
  vec2 dir=p/max(d,.0001);
  float vis=smoothstep(.99-px,1.+px,d);
  float boost=.3+1.2*sq(sat(.52-.48*dir.x));
  float scatter=.11*exp(-1.47*abs(d-1.19))+.024*soft(d*.23);
  vec3 glow=vec3(.98,.29,.055)*(scatter*boost
    +.126*soft(p.y*3.)*soft(p.x*.31)+.098*soft(p.y*12.)*soft(p.x*.19));
  vec3 farLight=vec3(0.);
  if (uLens>.5) {
    // Qualitative far-side arcs. Map each image to one smooth disk
    // coordinate; the lower image is dimmer and much more compressed.
    float top=smoothstep(-.035,.035,p.y);
    float fall=mix(7.8,2.65,top);
    float arcShape=1.+.49*pow(abs(dir.x),4.)+.06*dir.y;
    float radial=1.1+fall*(d/arcShape-1.);
    if(radial>1.04 && radial<4.95){
      float side=smoothstep(.055,.31,abs(dir.y));
      farLight+=diskAt(radial,vec2(dir.x,abs(dir.y)),px*fall,boost)
               *side*mix(.23,.98,top);
    }
    float caustic=soft((d-1.02)/max(.009,px*.77))*.72+soft((d-1.04)*16.)*.09;
    farLight+=vec3(1.,.76,.46)*caustic*boost*min(1.,.018/px);
  }
  vec3 result=(bg+glow*(1.-smoothstep(5.,8.95,d))+farLight)*vis;
  // Direct tilted disk. The front strip occludes; the rear strip is
  // hidden inside the silhouette. Filter subpixel filaments near edge-on.
  vec2 uv=vec2(p.x,p.y/uOpen);
  float r=length(uv);
  if(r>1.04 && r<4.96){
    float nearSide=1.-smoothstep(-px,px,p.y);
    float streak=exp(-.34*abs(p.y/uOpen));
    float a=mix(vis,1.,nearSide);
    result*=1.-.58*soft((r-1.51)*2.1)*nearSide;
    float localBoost=.45+.94*sq(.5-.5*p.x/r);
    vec3 radiation=diskAt(r,uv/r,px/uOpen,localBoost);
    result+=radiation*a*(.64+.61*streak);
  }
  return result;
}

float opacity(float r,float pix){
  float outer=smoothstep(1.16-pix,1.27+pix,r)*(1.-smoothstep(2.08-pix,2.18+pix,r));
  float broad=.28+.56*soft((r-1.48)*5.7)+.18*soft((r-1.98)*13.);
  float lane=1.-.94*soft((r-1.72)/max(.034,pix*.82));
  float fine=(1.-smoothstep(.004,.021,pix))*(n2(vec2(r*108.,4.))-.5);
  return outer*lane*clamp(broad+fine*.6+.12*sin(r*45.),.035,.96);
}
vec3 giant(vec2 q,vec3 bg){
  vec2 v=(q-uGiant.xy)/uGiant.z;
  float r=length(v),px=2./(uGiant.z*uSize.y);
  if(r>2.42) return bg;
  vec2 w=rot(-.40)*v;
  // Sky-positive Y, positive Z toward camera. Plane normal tips toward
  // camera; the near ansa therefore projects below the equator.
  vec3 pole=normalize(vec3(0.,.958,.287));
  vec3 sun=normalize(vec3(.46,.65,-.36));
  vec3 point=vec3(w,-w.y*pole.y/pole.z);
  float rr=length(point);
  float sigma=px*length(vec2(w.x,w.y/sq(pole.z)))/max(rr,.1);
  vec3 gold=vec3(1.,.58,.26);
  float arc=soft((r-1.)*11.);
  bg+=gold*.096*arc*sat(.53+dot(w,sun.xy));
  if (r<1.+px){
    vec3 n=vec3(w,sqrt(max(0.,1.-r*r)));
    float lat=dot(n,pole);
    // A sheared oval sits in a jet; smooth latitude bands split into
    // short-lived wisps near the vortex instead of masking the whole globe.
    vec2 oval=(vec2(n.x,lat)-vec2(.36,.41))*vec2(4.4,10.5);
    float eddy=soft(length(oval)*.78);
    vec2 advected=rot(eddy*2.38)*oval;
    float stream=lat+.095*(advected.y-oval.y);
    float storm=stone(n*vec3(4.4,10.,4.4)+stream*8.);
    float jet=stream+.087*(storm-.5)+.023*(n3(n*48.)-.5);
    float band=cloud(vec2(jet*25.,n.x*2.5));
    float filaments=n2(vec2(jet*163.,n.x*8.));
    float haze=.43+.19*cos(jet*23.+storm)+.08*sin(67.*jet)+.63*(band-.5)+.19*(filaments-.5);
    vec3 albedo=mix(vec3(.085,.05,.056),vec3(1.,.63,.34),sat(haze));
    albedo=mix(albedo,vec3(.78,.18,.035)*(.74+.53*band),eddy*.6);
    float travel=-lat/dot(pole,sun);
    float transmission=travel>0.?1.-.82*opacity(length(n+travel*sun),px*1.4):1.;
    float light=dot(sun,n);
    float terminator=smoothstep(-.15,.22,light);
    vec3 radiance=albedo*(.016+1.27*pow(max(0.,light+.035),.64)*terminator*transmission);
    radiance+=vec3(.006,.012,.023)*(.85-n.z*.51);
    radiance+=gold*pow(1.-n.z,4.)*max(0.,light)*1.12;
    bg=mix(bg,radiance,1.-smoothstep(1.-px*.62,1.+px*.62,r));
  }
  if (rr>1.08 && rr<2.26) {
    float toward=dot(point,sun);
    float clear=length(point-min(0.,toward)*sun);
    float beam=smoothstep(.95,1.057,clear);
    float density=opacity(rr,sigma);
    float occ=smoothstep(1.-px*.66,1.+px*.66,r);
    float cover=point.z>0.?1.:occ;
    vec3 scatter=mix(gold,vec3(.74,.78,.88),.27+.22*cos(rr*31.));
    bg=mix(bg,scatter*(.024+.82*beam)*(.85+.15*cos(rr*24.)),density*cover);
  }
  return bg;
}
// One height function for the albedo, normal reconstruction and cast shade.
// Basin rims, ejecta and cross-cutting faults persist under yaw and pitch.
float impact(vec3 p,vec3 center,float radius,float jitter){
  float r=length(p-normalize(center))/radius+jitter;
  float bowl=1.-smoothstep(.48,.97,r);
  float rim=soft((r-.97)*10.7);
  float peak=soft(r*5.4);
  return radius*(.053*rim-.089*bowl+.062*peak+.013*soft((r-1.13)*3.7));
}
vec4 terrain(vec3 p) {
  float continent=stone(p*3.16+7.);
  float fold=stone(p.yzx*9.7+continent*1.8);
  float detail=stone(p.zxy*24.4+vec3(fold,continent,fold));
  float talus=n3(p*108.)-.5;
  float bend=fold+.31*(detail-.5)+.082*talus;
  float lat=p.y*.86+p.x*.42;
  float fissure=abs(lat+.28*p.z-.31+.24*(bend-.48));
  float fork=abs(.63*p.y-.67*p.x-.16+.23*(continent-.5)+.084*(bend-.47));
  float edge=min(fissure*.86,fork);
  float gouge=soft(edge*78.)+.28*soft(edge*19.);
  float spine=soft((edge-.022)*93.);
  float streaks=soft((abs(sin(19.*lat+11.*continent+2.*bend))-.05)*7.)*smoothstep(.25,.7,fold);
  float rubble=1.-abs(2.*detail-1.);
  float shear=soft((fold-.48)*8.);
  float scarp=1.-abs(2.*stone(p*49.+fold*3.)-1.);
  float terrainH=(continent-.5)*.036+(fold-.5)*.022+(rubble-.5)*.0045+.0009*talus
                 +.003*(scarp-.5)*shear;
  float j=.13*(detail-.5)+.031*talus;
  float basins=impact(p,vec3(-.41,.14,.82),.243,j)+impact(p,vec3(.27,-.26,.78),.13,j)
      +impact(p,vec3(-.24,-.24,.97),.069,j)+impact(p,vec3(.4,.57,.88),.116,j)
      +impact(p,vec3(-.87,.19,.5),.125,j)+impact(p,vec3(.91,-.1,.035),.178,j);
  float altitude=terrainH+basins-.007*gouge+.003*spine-.003*streaks;
  return vec4(altitude,sat(gouge+.49*streaks),sat(.4*spine+rubble*.4+detail*.27+.43*talus),continent);
}
vec3 ice(vec3 normal,vec2 xy,float px){
  vec3 p=turn(normal);
  vec3 L=turn(normalize(vec3(-.78, .53,.04)));
  vec3 t=normalize(cross(abs(p.y)>.91?vec3(0.,0.,1.):vec3(0.,1.,0.),p));
  vec3 b=cross(p,t);
  vec4 v=terrain(p);
  float stepSize=max(.0038,px*.67)*(1.+1.6*sq(1.-normal.z));
  float u=terrain(normalize(p+stepSize*t)).x-v.x;
  float w=terrain(normalize(p+stepSize*b)).x-v.x;
  vec3 N=normalize(p-.93*(t*u+b*w)/stepSize);
  float mu=dot(p,L);
  float key=max(dot(N,L),0.)*smoothstep(-.11,.16,mu);
  if(mu>-.08 && mu<.45){
    float h=terrain(normalize(p+.044*L)).x;
    key*=.12+.88*smoothstep(-.005,.002,v.x-h+.044*mu+.001);
  }
  float shade=1.;
  if(uMode==3.)shade=.009+.991*smoothstep(1.09,1.20,length(xy-vec2(.48,-.05)));
  vec3 albedo=mix(vec3(.05,.091,.135),vec3(.57,.73,.79),smoothstep(.29,.72,.62*v.w+.38*v.z+v.x*4.));
  albedo*=1.-.81*v.y;
  vec3 H=normalize(L+turn(vec3(0.,0.,1.)));
  float glint=pow(max(0.,dot(N,H)),28.)*smoothstep(.1,.72,v.z);
  float frost=pow(1.-normal.z,3.);
  vec3 fill=vec3(.022,.059,.126)*(.15+.77*sat(dot(N,turn(normalize(vec3(.38,-.34,.62))))));
  vec3 bounce=vec3(.103,.25,.52)*frost*sat(normal.x-.44*normal.y);
  vec3 keyColor=mix(vec3(1.79,1.27,.74),vec3(1.73,1.84,2.02),sat(mu+.12));
  vec3 direct=keyColor*(albedo*pow(key,.86)+glint*key*.9);
  direct+=vec3(1.,.46,.15)*frost*key*1.89;
  return direct*shade + albedo*(fill+bounce)*(.33+.67*shade);
}
void main(){
  vec2 q=(2.*gl_FragCoord.xy-uSize.xy)/uSize.y;
  vec2 xy=(q-uMoon.xy)/uMoon.z;
  float d=length(xy);
  float px=2./(uMoon.z*uSize.y);
  float curve=1.;
  if(abs(d-1.)<.07){
    vec3 rim=turn(vec3(xy/d,0.));
    curve+=terrain(rim).x*.64;
  }
  vec3 bg=vec3(0.);
  if(d>curve-px){
    vec2 p=q-uHole.xy;
    if(uLens>.5){
      float f=length(p)/uHole.z;
      p*=1.-.66/max(1.,f*f);
    }
    bg=sky(uHole.xy+p+vec2(.014,.003)*uPass);
    bg=accretion(q,bg);
    bg=giant(q,bg);
  }
  if(d<curve+px){
    // Only displace the silhouette, keeping the inner surface sphere smooth.
    vec2 v=xy/(1.+(curve-1.)*smoothstep(.94,.994,d));
    vec3 normal=normalize(vec3(v,sqrt(max(0.,1.-dot(v,v)))));
    bg=mix(bg,ice(normal,xy,px),1.-smoothstep(curve-.64*px,curve+.64*px,d));
  }
  if(uGuides>.5 && uPass<.1){
    float t=atan(xy.y,xy.x+.000001);
    float tick=step(.994,abs(cos(t*2.+.35)));
    bg+=vec3(.082,.21,.31)*tick*soft((d-1.068)/px)*(1.-smoothstep(.0,.1,uPass));
  }
  bg*=1.-.18*smoothstep(.56,1.7,length(q*vec2(.68,1.)));
  vec3 hdr=max(bg*uGain,vec3(0.));
  vec3 color=hdr/(1.+hdr);
  gl_FragColor=vec4(pow(color,vec3(.489)),1.);
}
`;
