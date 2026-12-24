import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { watershedGLSL } from './earth-watershed.js';
import { earthGroundGLSL } from './earth-flight-ground.js';
import { earthCloudGLSL } from './earth-cloud-model.js';
import { earthMiddleCloudGLSL } from './earth-middle-clouds.js';
import { earthConvectiveCloudGLSL } from './earth-convective-clouds.js';
export { makeEarthCloudNoise } from './earth-cloud-model.js';
import { orbitalCloudGLSL } from './earth-orbital-clouds.js';
import { nightSkyGLSL } from './earth-night-sky.js';
import { moonGroundGLSL } from './moon-flight-ground.js';
import { cityGLSL } from './earth-city-lights.js';
import {
  lunarObserverGeometry, EARTH_MEAN_RADIUS_KM, MOON_MEAN_RADIUS_KM,
  EARTH_MOON_MEAN_SEPARATION_KM,
} from './lunar-observer.js';

const axis=new THREE.Vector3(1,0,0);
const solarOrigin=new THREE.Vector3(.39,.32,-.86).normalize()
  .multiplyScalar(EARTH_MOON_MEAN_SEPARATION_KM);

export function surfaceSun(out,world,phase) {
  if (world==='moon') return out.set(-.78,.51*Math.sin(phase),.64*Math.cos(phase)).normalize();
  if (world==='earth') return out.set(-.74,1.23*Math.sin(phase),.67*Math.cos(phase)).normalize();
  return out.set(-.56*Math.cos(phase),.84*Math.sin(phase),.86).normalize();
}

export function companionOrigin(world,site) {
  if (world!=='moon') return solarOrigin;
  const observer=lunarObserverGeometry(site);
  const origin=new THREE.Vector3().fromArray(observer.direction).multiplyScalar(observer.rangeKm);
  origin.y+=MOON_MEAN_RADIUS_KM;
  return origin;
}

// The Moon is synchronous. Its fixed sub-Earth meridian, the observer's
// remaining arc, and the physical eye height determine the apparent Earth.
export function updateCompanion(u,profile,origin,path,height) {
  const lunar=profile.lunar;
  const angle=lunar ? -path.arc/(1000*profile.radiusKm) : -path.rotation;
  const point=u.companion.value.copy(origin).applyAxisAngle(axis,angle);
  point.y-=profile.radiusKm+height*.001;
  u.discRadius.value=(lunar ? EARTH_MEAN_RADIUS_KM : MOON_MEAN_RADIUS_KM)/point.length();
  point.normalize();
}

const earthAir = /* glsl */ `
${earthCloudGLSL}
${earthMiddleCloudGLSL}
${earthConvectiveCloudGLSL}
${orbitalCloudGLSL}
vec4 cloudOver(vec4 a,vec4 b) { return a+b*(1.-a.a); }
void cloudSwap(inout vec4 a,inout vec4 fa,inout float da,inout vec4 b,inout vec4 fb,inout float db) {
  if(da>db) {
    vec4 c=a; a=b; b=c; c=fa; fa=fb; fb=c;
    float d=da; da=db; db=d;
  }
}
vec3 earthSky(vec3 col,vec3 v,float B,float C,float endRay,bool hit,vec2 groundPos) {
  // Separate the same land and cloud fields for the orbit guide, retaining
  // the current tangent frame and the station above the limb.
  float limb=.35+.65*smoothstep(.025,.46,-(B+endRay)/R);
  if (uEarthObservation==1) return hit ? col*limb : col;
  if (uEarthObservation==3 && hit) col=vec3(.008,.013,.022)*limb;
  float isolated=0.;
  float hSun=dot(v,sun);
  float d=B*B-C+115000.*(2.*R+115000.);
  if (d<0.) return col;
  float start=max(0.,-B-sqrt(d));
  float finish=hit?endRay:max(0.,-B+sqrt(d));
  if(finish<=start)return col;
  // Concentrate samples around the closest point of the ray. The atmosphere
  // has no hard material boundary at the entry interface.
  float mid=clamp(-B,start,finish);
  float ray=0., dust=0., light=0., sunset=0.;
  for(int j=0;j<2;j++) {
    float e=(j==0?start:finish)-mid;
    if(abs(e)<.01)continue;
    for(int i=0;i<8;i++) {
      float u=(float(i)+.5)*.125;
      float t=mid+e*u*u;
      float l=C+t*(2.*B+t);
      float z=max(0.,l/(sqrt(max(0.,R*R+l))+R));
      float ds=abs(e)*u*.25;
      float amount=exp(-z/8000.)*ds/8000.;
      float elev=dot(sun,vec3(v.x*t,R+h+v.y*t,v.z*t)/(R+z));
      float sunward=smoothstep(-.085,.035,elev+sqrt(2.*z/R));
      ray+=amount;
      dust+=exp(-z/1450.)*ds/1450.;
      light+=amount*sunward;
      sunset+=amount*sunward*(1.-smoothstep(-.035,.095,elev));
    }
  }
  float day=light/max(.000001,ray);
  float dawn=sunset/max(.000001,light);
  // A shallow ray can resolve hundreds of kilometres of weather even below
  // the stratosphere. Retire the small cells according to their slant range.
  #ifdef EARTH_ORBIT
  float upperAir=1.,synoptic=1.;
  #else
  // Keep the lower deck visible while climbing through the lower stratosphere.
  float upperAir=smoothstep(9000.,18000.,h);
  vec2 baseRange=cloudInterval(B,1550.,3250.,finish);
  float remote=baseRange.y>baseRange.x ? smoothstep(15000.,63000.,baseRange.x) : 1.;
  float synoptic=max(smoothstep(9200.,26500.,h),upperAir*remote);
  if (synoptic<1. && hit && sun.y>.035 && uEarthObservation==0) {
    float shade=max(cloudShadow(groundPos),convectiveShadow(groundPos));
    col*=mix(vec3(1.),vec3(.60,.71,.84),shade*(1.-synoptic));
  }
  #endif
  vec3 extinction=ray*vec3(.043,.098,.221)+dust*(.012+.034*tau0);
  vec3 trans=exp(-extinction);
  float forward=pow(sat(.5+.5*hSun),17.);
  // A nearby ridge can fill the view above the horizon during a low pass.
  // Its short sightline already includes haze through transmittance.
  float above=hit?0.:smoothstep(0.,.23,v.y)*(1.-smoothstep(0.,24000.,h));
  vec3 scatter=mix(vec3(.55,.72,.94),vec3(.86,.90,.98),forward*.56);
  scatter=mix(scatter,vec3(.97,.48,.19),dawn*.93);
  vec3 haze=(1.-trans)*scatter*(.026+day*.91);
  vec3 color=col*trans+haze;
  float night=1.-smoothstep(-.19,.02,sun.y);
  float moonAngle=length(v-visibleMoonDir());
  if(!hit) {
    // Blue night air persists near the horizon. Stars and Moon remain
    // behind the cloud column while the mountains occult both.
    color+=night*(1.-trans)*vec3(.121,.209,.322)*(1.-smoothstep(6500.,45000.,h));
    color+=moonGlow(v)*sqrt(trans);
  }
  // Fade blue skylight into the actual atmospheric column. Never add a
  // constant sky term to the sunlit planet or to clouds below the camera.
  vec3 sky=vec3(.16,.35,.55)*(1.-exp(-ray*1.45))*above;
  sky+=vec3(.055,.14,.24)*above*(1.-smoothstep(1500.,6000.,h));
  sky+=vec3(.25,.28,.28)*forward*(1.-exp(-dust*.64));
  color+=(1.-min(vec3(1.),color))*day*(1.-dawn*.93)*sky;
  // Forward scattering brightens the sunward air near cloud edges.
  color+=vec3(.12,.10,.075)*pow(sat(hSun),28.)*(1.-exp(-dust*.38))*day;
  // Fair weather: short clear-air paths retain blue chroma. Keep twilight,
  // the orbital limb, the solar disc and the Moon in the ray integration.
  float clear=day*(1.-dawn)*(1.-smoothstep(6200.,30000.,h));
  if(uEarthObservation==0 && (!hit || (upperAir>0. && limb<1.))) {
    float u=max(0.,v.y+sqrt(2.*h/R));
    float depth=1.-exp(-u*4.8);
    vec3 azure=mix(vec3(.637,.947,.997),vec3(.028,.528,.937),depth);
    azure=mix(azure,vec3(.015,.175,.56),smoothstep(0.,16400.,h)*depth);
    azure+=vec3(.43,.30,.135)*pow(sat(hSun),7.);
    // The visible Moon can be offset from its orbital direction. Leave a
    // little of its lit surface in daylight, never punch a second dark disk.
    float lunarDisk=1.-smoothstep(discRadius-pixel,discRadius+pixel,moonAngle);
    float mask=(1.-smoothstep(.965,.99995,hSun))*(1.-lunarDisk*.25);
    float fade=hit ? upperAir*(1.-smoothstep(.35,.42,limb)) : 1.;
    color=mix(color,azure,clear*mask*.96*fade);
  }
  if(uEarthObservation!=3) {
    vec4 clouds=vec4(0.);
    #ifndef EARTH_ORBIT
    // Keep a faint volume read through the high band, then let it grow as the
    // flight approaches the cloud field. The orbital decks remain underneath
    // this weight, so silhouettes never appear as a hard-loaded slab.
    float detailWeight=1.-smoothstep(9000.,36000.,h);
    if(detailWeight>.0005 && h<36000.) {
      vec3 air=mix(scatter*(.026+day*.91),vec3(.57,.752,.922),.89*clear);
      float ds;
      vec4 storm=vec4(0.);
      // The lower deck remains visible from high altitude. All three shells
      // are evaluated with the same fixed loops and faded by detailWeight.
      // This avoids a shader branch that makes the layer pop in on descent.
      storm=convectiveCloud(v,B,finish,air,ds);
      vec4 lf=vec4(0.),mf=vec4(0.),hf=vec4(0.);
      vec4 low=lowCloudVolume(v,B,finish,air,ds,lf);
      vec4 middle=middleCloud(v,B,finish,air,ds,mf);
      vec4 high=cirrus(v,B,finish,air,ds,hf);
      vec2 li=baseRange;
      if(upperAir>0. && li.y>li.x) {
        // Open irregular clear sectors between banks. Fade the premultiplied
        // radiance and its foreground column together, including in tower views.
        vec2 local=mapPoint(normalize(cloudPoint(v,li.x)))+lowWind();
        float bank=province(local/28000.+.36)*.7+province(rot*local/9100.)*.3;
        // Clear sectors never erase the entire lower deck before descent.
        float gaps=mix(1.,.42+.58*smoothstep(.26,.64,bank),upperAir);
        low*=gaps;
        lf*=gaps;
        middle*=mix(1.,gaps,.85);
        mf*=mix(1.,gaps,.85);
      }
      vec2 mi=cloudInterval(B,4500.,7500.,finish);
      vec2 hi=cloudInterval(B,9280.,10020.,finish);
      float dl=low.a>.0001 && li.y>li.x ? li.x : 1.e9;
      float dm=middle.a>.0001 && mi.y>mi.x ? mi.x : 1.e9;
      float dh=high.a>.0001 && hi.y>hi.x ? hi.x : 1.e9;
      cloudSwap(low,lf,dl,middle,mf,dm);
      cloudSwap(middle,mf,dm,high,hf,dh);
      cloudSwap(low,lf,dl,middle,mf,dm);
      // An entire shell can straddle the tower. Only its foreground optical
      // column occludes the tower, avoiding a hard cut at the shell boundary.
      clouds=cloudOver(low,cloudOver(middle,high));
      vec4 foreground=cloudOver(lf,cloudOver(mf,hf));
      clouds*=detailWeight;
      foreground*=detailWeight;
      storm*=detailWeight;
      clouds=mix(clouds,foreground,storm.a)+(1.-foreground.a)*storm;
    }
    #endif
    float orbitalWeight=smoothstep(16000.,40000.,h);
    if(orbitalWeight>.001) {
      vec4 bank=orbitalDeck(v,B,finish,day,dawn,false);
      vec4 ice=orbitalDeck(v,B,finish,day,dawn,true);
      vec4 deck=cloudOver(ice,bank);
      clouds=cloudOver(clouds,deck*orbitalWeight);
    }
    // Keep the 12 -> 6 km descent readable by easing optical depth with the
    // camera altitude. The curve is continuous, so lower cloud banks reveal
    // more terrain without a hard-loaded shell or a white exposure jump.
    float descentCloudWeight=mix(.80,.98,smoothstep(5000.,15000.,h));
    clouds*=descentCloudWeight;
    if(uEarthObservation==2) {
      isolated=clouds.a;
      if (!hit && isolated==0.) return col;
      return mix(vec3(.012,.020,.032),vec3(.77,.84,.94),isolated)*limb;
    }
    // Soft-edged painted masses. Remap the integrated illumination, keeping
    // the actual cloud depth and the moving sun for dusk and night.
    if(clouds.a>.001 && clear>.001){
      vec3 lit=clouds.rgb/clouds.a;
      float value=dot(lit,vec3(.25,.61,.14));
      // Preserve the integrated optical depth. Give only the brightest
      // sun-facing lobes a warm edge, keeping the shaded cores distinct.
      vec3 milk=mix(vec3(.48,.614,.782),vec3(.75,.84,.929),smoothstep(.58,.88,value));
      milk=mix(milk,vec3(.975,.974,.953),smoothstep(.86,.986,value));
      float descentMilk=mix(.76,1.,smoothstep(5200.,14000.,h));
      float weight=clear*.54*descentMilk*(1.-synoptic)*(1.-upperAir*.62);
      clouds.rgb=mix(lit,milk,weight)*clouds.a;
    }
    if(night>0. && clouds.a>.001) {
      float edges=4.*clouds.a*(1.-clouds.a);
      vec3 silver=vec3(.45,.68,1.)*(.13+.59*exp(-5.7*moonAngle));
      clouds.rgb+=night*silver*(.26*clouds.a+.53*edges);
      // Scattering through thin cloud preserves a diffuse lunar aureole.
      if(!hit) clouds.rgb+=moonGlow(v)*clouds.a*.43;
    }
    color=color*(1.-clouds.a)+clouds.rgb;
    if(!hit && night>.01) {
      vec3 md=visibleMoonDir();
      vec3 mdAlt=normalize(vec3(-md.x,md.y,-md.z));
      float mr=discRadius*moonScale();
      float mdist=length(v-md), altDist=length(v-mdAlt);
      bool altMoon=altDist<mdist;
      md=altMoon?mdAlt:md;
      mdist=min(mdist,altDist);
      float disk=1.-smoothstep(mr-pixel*.54,mr+pixel*.54,mdist);
      vec3 mdv=(v-md)/max(.0001,mr);
      vec3 mdn=normalize(mdv-md*sqrt(max(.0001,1.-dot(mdv,mdv))));
      vec3 mcol=vec3(.78,.88,1.)*(.33+sqrt(max(0.,dot(mdn,sun)))*.77);
      color=mix(color,mcol,disk*night*(1.-clouds.a*.48));
    }
  }
  return color;
}
`;

export function worldShader(profile) {
  const luna=profile.lunar;
  return /* glsl */ `
varying vec3 entryDir;
uniform sampler2D rock;
${luna?iceObservationGLSL:'uniform int uEarthObservation; uniform float cloudElapsed;'}
uniform vec3 sun,companion;
uniform float pixel,h,longitude,crossTrack,alpha,discRadius,tau0,cloudTime,fas;
const float R=${(profile.radiusKm*1000).toFixed(1)};
const mat2 rot=mat2(.8,.6,-.6,.8);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
vec2 mapPoint(vec3 n) {
  return vec2(crossTrack+R*atan(n.x,max(.00001,length(n.yz))),longitude+R*atan(-n.z,n.y));
}
${luna?moonGroundGLSL:cityGLSL+watershedGLSL+earthGroundGLSL}
${luna?'':nightSkyGLSL+earthAir}
vec3 spaceView(vec3 v){
  ${luna?`
  vec2 star=vec2(atan(-v.z,v.y)+fas,asin(clamp(v.x,-1.,1.)))*79.;
  vec2 cell=floor(star);
  vec2 xy=fract(star)-.13-.74*vec2(hash(cell+33.),hash(cell-76.));
  float mag=pow(hash(cell),24.)*exp(-dot(xy,xy)/sq(max(.024,pixel*46.)));
  float exposure=mix(.81,.012,smoothstep(-.15,.025,sun.y));
  vec3 bg=vec3(.002,.003,.006)+mag*exposure*vec3(.74,.87,1.);
  float radius=discRadius;`:`vec3 bg=earthNight(v);
  float radius=discRadius*moonScale();`}
  vec3 moonDir=${luna?'companion':'visibleMoonDir()'};
  float a=length(v-moonDir);
  if(a<radius+pixel){
    vec3 d=(v-moonDir)/radius;
    vec3 N=normalize(d-moonDir*sqrt(max(.0001,1.-dot(d,d))));
    float lit=max(0.,dot(N,sun));
    vec2 uv=vec2(atan(N.z,N.x),asin(clamp(N.y,-1.,1.)))*.25;
    float m=texture2D(rock,uv).r;
    vec3 albedo=${luna?`mix(vec3(.055,.28,.60),vec3(.28,.48,.28),smoothstep(.48,.57,m));
    albedo=mix(albedo,vec3(1.),smoothstep(.43,.67,texture2D(rock,rot*uv*1.9+.25).r));
    albedo+=vec3(.12,.21,.35)*smoothstep(.64,1.,length(d))`:`vec3(.97,1.,1.09)*(.78+.29*m)
      *(1.-.33*smoothstep(.53,.65,textureLod(rock,uv*1.63+.26,0.).r))`};
    vec3 body=albedo*${luna?'(.043+sqrt(lit)*1.28)':'(.155+sqrt(lit)*1.31)'};
    bg=mix(bg,body,1.-smoothstep(radius-pixel*.54,radius+pixel*.54,a));
  }
  float g=length(v-sun);
  float disc=1.-smoothstep(.00465-pixel*.45,.00465+pixel*.45,g);
  return bg+vec3(1.,.96,.9)*(disc*2.2${luna?'':'+.23*exp(-g*48.)+.42*exp(-g*155.)'});
}
void main(){
  vec3 v=normalize(entryDir);
  float B=v.y*(R+h), C=h*(2.*R+h), delta=B*B-C;
  bool hit=B<0. && delta>=0.;
  float t=hit ? C/(-B+sqrt(max(0.,delta))) : 0.;
  vec3 n=normalize(vec3(v.x*t,R+h+v.y*t,v.z*t));
  vec2 p=mapPoint(n);
  #ifndef EARTH_ORBIT
  ${luna?'':'basinHit(v,t,hit,p,n);'}
  #endif
  vec3 color=hit?flightGround(n,v,t,p):spaceView(v);
  #ifndef EARTH_ORBIT
  ${luna?'':'if(hit && h<42000.)color=mix(alpineColor(p,v,t,color),color,smoothstep(26000.,42000.,h));'}
  #endif
  ${luna?'':'color=earthSky(color,v,B,C,t,hit,p);'}
  color+=(hash(gl_FragCoord.xy)-.5)*.004;
  gl_FragColor=vec4(pow(max(vec3(0.),color),vec3(2.2)),alpha);
  #include <colorspace_fragment>
}
`;
}
