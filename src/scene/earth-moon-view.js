import * as THREE from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { watershedGLSL } from './earth-watershed.js';
import { earthGroundGLSL } from './earth-flight-ground.js';
import { landingReliefGLSL } from './landing-relief.js';
import { cloudShader } from './clouds/index.js';
import { transferGroundGLSL } from './earth-transfer-sky.js';
export { makeEarthCloudNoise } from './earth-cloud-model.js';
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
#ifdef EARTH_BANKS
float bankAlpha=0.;
#endif
vec3 earthSky(vec3 col,vec3 v,float B,float C,float endRay,bool hit,vec2 groundPos) {
  // Separate the same land and cloud fields for the orbit guide, retaining
  // the current tangent frame and the station above the limb.
  float limb=.35+.65*smoothstep(.025,.46,-(B+endRay)/R);
  if (uEarthObservation==1) return hit ? col*limb : col;
  if (uEarthObservation==3 && hit) col=vec3(.008,.013,.022)*limb;
  float isolated=0.;
  float hSun=dot(v,sun);
  // Grazing light through the oxygen layer. The tangent height is valid
  // only on rays looking down toward the limb and missing the planet.
  if (!hit && B < 0. && h > 82000. && uEarthObservation == 0) {
    float tangentHeight=(C-B*B)/(sqrt(max(0.,R*R+C-B*B))+R);
    float gain=smoothstep(82000.,149000.,h)*(1.-.77*smoothstep(-.13,.38,sun.y));
    float green=exp(-sq((tangentHeight-93000.)/7300.));
    float red=exp(-sq((tangentHeight-208000.)/35500.));
    float ripple=.82+.12*sin(v.x*43.+fas)+.06*sin(v.z*89.-fas);
    col+=gain*ripple*(vec3(.068,.255,.174)*green+vec3(.084,.021,.019)*red);
  }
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
  vec2 baseRange=vec2(0.);
  #else
  // Keep the lower deck visible while climbing through the lower stratosphere.
  float upperAir=smoothstep(9000.,18000.,h);
  vec2 baseRange=cloudInterval(B,640.,2260.,finish);
  float remote=baseRange.y>baseRange.x ? smoothstep(15000.,63000.,baseRange.x) : 1.;
  float synoptic=max(smoothstep(9200.,26500.,h),upperAir*remote);
  #if !defined(EARTH_BANKS)
  if (synoptic<1. && hit && sun.y>.035 && uEarthObservation==0) {
    float shade=max(cloudMix.x*cloudShadow(groundPos),cloudMix.w*convectiveShadow(groundPos));
    col*=mix(vec3(1.),vec3(.43,.54,.71),shade*(1.-synoptic));
  }
  #endif
  #endif
  vec3 extinction=ray*vec3(.043,.098,.221)+dust*(.012+.034*tau0);
  vec3 trans=exp(-extinction);
  float forward=pow(sat(.5+.5*hSun),17.);
  // A nearby ridge can fill the view above the horizon during a low pass.
  // Its short sightline already includes haze through transmittance.
  float above=hit?0.:smoothstep(0.,.23,v.y)*(1.-smoothstep(0.,24000.,h));
  vec3 scatter=mix(vec3(.55,.72,.94),vec3(.86,.90,.98),forward*.56);
  scatter=mix(scatter,vec3(.97,.72,.46),sunHalo*.24*dawn);
  scatter=mix(scatter,vec3(.97,.48,.19),dawn*.93);
  vec3 haze=(1.-trans)*scatter*(.026+day*(.88+.03*descentPhase))*(1.+.14*sunHalo);
  vec3 color=col*trans+haze;
  // A long oblique view through the blue column separates distant ridges
  // from the water. Apply this before compositing the bright cloud tops.
  if(hit && uEarthObservation==0) {
    float aerial=day*(1.-dawn)*smoothstep(1800.,8800.,h)*(1.-smoothstep(16500.,47000.,h));
    float slant=1.-exp(-max(0.,finish-2700.)*.000023);
    color=mix(color,vec3(.114,.394,.772),aerial*(.17+.32*slant)*(1.-.28*terrainResolve));
  }
  float night=1.-smoothstep(-.19,.02,sun.y);
  float moonAngle=length(v-visibleMoonDir());
  if(!hit) {
    // Blue night air persists near the horizon. Stars and Moon remain
    // behind the cloud column while the mountains occult both.
    color+=night*(1.-trans)*vec3(.121,.209,.322)*(1.-smoothstep(6500.,45000.,h));
    color+=moonGlow(v)*sqrt(trans);
    // Prismatic ice-crystal halo at 22 degrees. Gate it to the cirrus
    // layer above the camera, with a red inner edge and a short blue tail.
    if (hSun>.84 && hSun<.982 && v.y>.015 && h<11500. && sun.y>0. && uEarthObservation==0) {
      float scatterAngle=acos(clamp(hSun,-1.,1.));
      float column=1.-smoothstep(5600.,11500.,h);
      vec2 highIce=vec2(crossTrack,longitude)+v.xz*(11200.-h)/max(.035,v.y);
      float veil=smoothstep(.35,.79,textureLod(rock,highIce/53000.,1.).g);
      vec3 fringe=vec3(.19,.17,.14)*exp(-pow(abs(scatterAngle-vec3(.379,.386,.393))/.014,vec3(2.)));
      color+=cloudMix.z*day*column*smoothstep(.02,.16,v.y)*(.16+.84*veil)*fringe;
    }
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
  vec3 distantAir=mix(scatter*(.026+day*.91),vec3(.67,.814,.94),clear);
  distantAir*=mix(.94,1.08,cloudContrast);
  if(uEarthObservation==0 && clear>.001) {
    // Use signed elevation relative to the tangent ray on *both* sides.
    // A nearby peak may project above that ray and must keep its contrast.
    float elevation=v.y+sqrt(max(0.,C))/(R+h);
    float u=max(0.,elevation);
    float depth=1.-exp(-u*4.8);
    vec3 azure=mix(vec3(.645,.823,.988),vec3(.038,.496,.909),depth);
    azure=mix(azure,vec3(.012,.197,.515),smoothstep(0.,16400.,h)*depth);
    azure+=vec3(.43,.30,.135)*pow(sat(hSun),7.);
    // The visible Moon can be offset from its orbital direction. Leave a
    // little of its lit surface in daylight, never punch a second dark disk.
    float lunarDisk=1.-smoothstep(discRadius-pixel,discRadius+pixel,moonAngle);
    float mask=(1.-smoothstep(.965,.99995,hSun))*(1.-lunarDisk*.25);
    float farColumn=smoothstep(18000.,98000.,finish);
    float fade=smoothstep(-mix(.075,.112,upperAir),.012,elevation)*farColumn;
    color=mix(color,azure,clear*mask*.96*fade);
    // Far decks and clear slots converge on the same horizon radiance.
    // A fixed blue behind a grey cloud edge reads as a horizontal cut.
    distantAir=mix(distantAir,azure,clear*mask*fade);
  }
  if(uEarthObservation!=3) {
    vec4 clouds=flightCloudColumn(v,B,finish,day,dawn,distantAir,baseRange,upperAir);
    if(uEarthObservation==2) {
      isolated=clouds.a;
      if (!hit && isolated==0.) return col;
      return mix(vec3(.012,.020,.032),vec3(.77,.84,.94),isolated)*limb;
    }
    // Cloud tops still receive direct light above the clear-air layer.
    // Work with straight radiance, then restore premultiplication for
    // both the orbital composite and the separate close-range pass.
    float sunlit=day*(1.-dawn)*smoothstep(.006,.085,abs(v.y+sqrt(max(0.,C))/(R+h)));
    if(clouds.a>.001 && sunlit>.001){
      vec3 lit=clouds.rgb/clouds.a;
      float value=dot(lit,vec3(.25,.61,.14));
      float crown=smoothstep(.49,.868,value);
      float solid=smoothstep(.20,.78,clouds.a);
      vec3 milk=mix(vec3(.67,.759,.866),vec3(1.,.999,.996),crown);
      float top=smoothstep(3300.,14500.,h);
      // Light the slopes independently of coverage and optical thickness.
      float strength=sunlit*mix(.095,.12,top)*smoothstep(.36,.83,value);
      vec3 white=mix(lit,milk,strength);
      white+=(1.-white)*sunlit*smoothstep(.66,.95,value)*(.05+.04*solid);
      // Deepen only the dense column. Leave the edge of each sunlit
      // cell, open sky and the thin cirrus between decks translucent.
      float thick=sunlit*solid*mix(.09,.18,top)*(.6+.4*crown);
      float slopeShade=(1.-crown)*smoothstep(.36,.85,clouds.a)*cloudContrast;
      white*=vec3(1.)-slopeShade*vec3(.11,.075,.035);
      clouds.a=1.-pow(max(.00001,1.-clouds.a),1.+thick);
      clouds.rgb=white*clouds.a;
    }
    if(night>0. && clouds.a>.001) {
      float edges=4.*clouds.a*(1.-clouds.a);
      vec3 silver=vec3(.45,.68,1.)*(.13+.59*exp(-5.7*moonAngle));
      clouds.rgb+=night*silver*(.26*clouds.a+.53*edges);
      // Scattering through thin cloud preserves a diffuse lunar aureole.
      if(!hit) clouds.rgb+=moonGlow(v)*clouds.a*.43;
    }
    #ifdef EARTH_BANKS
    // Three blends this layer above the atmospheric background. Keep the
    // foreground straight-alpha only at the output, never inside the march.
    bankAlpha=clouds.a;
    return clouds.rgb/max(.0001,bankAlpha);
    #else
    color=color*(1.-clouds.a)+clouds.rgb;
    // Use the same single lunar direction as spaceView. A mountain or
    // skyline in front of the disc must remain opaque during a bank.
    if(!hit && night>.01 && moonAngle<discRadius*moonScale()+pixel) {
      vec3 md=visibleMoonDir();
      float mr=discRadius*moonScale();
      float disk=1.-smoothstep(mr-pixel*.54,mr+pixel*.54,moonAngle);
      vec3 mdv=(v-md)/max(.0001,mr);
      vec3 mdn=normalize(mdv-md*sqrt(max(.0001,1.-dot(mdv,mdv))));
      float maria=textureLod(rock,mdn.xy*.42+.37,1.).r;
      float stone=textureLod(rock,mdn.xy*1.4+.69,2.).r;
      vec3 mcol=vec3(.83,.91,1.)*(.53+sqrt(max(0.,dot(mdn,sun)))*.67);
      mcol*=.93-.24*smoothstep(.47,.63,maria)+.22*stone;
      color=mix(color,mcol,disk*night*(1.-clouds.a));
    }
    #endif
  }
  #ifndef EARTH_BANKS
  // Integrate the distant tangent across neighbouring pixels. The air
  // column doubles across a hit/miss boundary, causing staircase edges.
  float tangent=v.y+sqrt(max(0.,C))/(R+h);
  float rim=1.-smoothstep(0.,max(3.*pixel,.008),abs(tangent));
  float veil=rim*day*(1.-dawn)*smoothstep(11000.,23500.,h)*(1.-smoothstep(57000.,110000.,h));
  if(uEarthObservation==0)color=mix(color,vec3(.50,.716,.947),veil*.92);
  #endif
  return color;
}
`;

export function worldShader(profile,{transfer=false}={}) {
  const luna=profile.lunar;
  return /* glsl */ `
varying vec3 entryDir;
uniform sampler2D rock;
${luna?iceObservationGLSL:'uniform int uEarthObservation,lightSamples; uniform float cloudElapsed,detailBlend;'}
uniform vec3 sun,companion;
uniform float pixel,h,longitude,crossTrack,alpha,discRadius,tau0,cloudTime,fas;
uniform float descentPhase,sunHalo,cloudContrast,terrainResolve;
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
${luna?moonGroundGLSL:nightSkyGLSL+cloudShader(transfer?'orbit':'flight')+
  (transfer?transferGroundGLSL:cityGLSL+landingReliefGLSL+watershedGLSL+earthGroundGLSL)+earthAir}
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
  return bg+vec3(1.,.96,.9)*(disc*2.2${luna?'':'+(.23+.08*sunHalo)*exp(-g*48.)+(.42+.34*sunHalo)*exp(-g*155.)'});
}
void main(){
  vec3 v=normalize(entryDir);
  float B=v.y*(R+h), C=h*(2.*R+h), delta=B*B-C;
  bool hit=B<0. && delta>=0.;
  float t=hit ? C/(-B+sqrt(max(0.,delta))) : 0.;
  #ifdef EARTH_BANKS
  // Nothing between the camera and the ground can reach the lowest
  // cloud base on these rays. Avoid a second valley march over the water.
  if(h>=88000. || (hit && h<640.) || detailBlend<=0.)discard;
  #endif
  vec3 n=normalize(vec3(v.x*t,R+h+v.y*t,v.z*t));
  vec2 p=mapPoint(n);
  #ifndef EARTH_ORBIT
  ${luna?'':'basinHit(v,t,hit,p,n);'}
  #endif
  #ifdef EARTH_BANKS
  // An uphill ray can hit a valley wall below every cloud. The entire
  // chord stays inside the sphere through its higher endpoint.
  if(hit && h<640. && C+t*(2.*B+t)<640.*(2.*R+640.))discard;
  vec3 color=vec3(0.);
  #else
  vec3 color=vec3(0.);
  // The inner basin replaces 100% of the orbital ground on these rays.
  // Do not evaluate the distant coastline, snow and city pass underneath.
  if(hit) {
    ${luna?'color=flightGround(n,v,t,p);':`
    #ifdef EARTH_ORBIT
      color=flightGround(n,v,t,p);
    #else
      if(h>=19500. || max(abs(p.x),abs(p.y))>=14000.) color=flightGround(n,v,t,p);
    #endif`}
  }
  else color=spaceView(v);
  #endif
  #ifndef EARTH_ORBIT
  ${luna?'':`
  #ifndef EARTH_BANKS
  if(hit && h<42000.) {
    color=mix(alpineColor(p,v,t,color),color,smoothstep(26000.,42000.,h));
    color=landingSoil(color,p,t*pixel,sun);
  }
  #endif
  // Resolve a local facade before the atmospheric pass so roofs, clouds
  // and the skyline share the same depth ordering. Retire distant blocks
  // into the street layer before individual windows fall below a pixel.
  vec3 eye=vec3(crossTrack,longitude,h);
  if(h<7000. && length(eye.xy-vec2(2256.,5424.))<10800.){
    float facade;
    vec3 building;
    if(waterfront(eye,vec3(v.x,-v.z,v.y),hit?min(t,8800.):8800.,facade,building)){
      float weight=(1.-smoothstep(4800.,8800.,facade))*(1.-smoothstep(5100.,7000.,h));
      color=mix(color,building,weight);
      t=mix(hit?t:8800.,facade,weight);
      p=eye.xy+vec2(v.x,-v.z)*t;
      hit=true;
    }
  }`}
  #endif
  ${luna?'':'color=earthSky(color,v,B,C,t,hit,p);'}
  color+=(hash(gl_FragCoord.xy)-.5)*.004;
  gl_FragColor=vec4(pow(max(vec3(0.),color),vec3(2.2)),alpha);
  #ifdef EARTH_BANKS
  gl_FragColor.a*=bankAlpha;
  #endif
  #if !defined(EARTH_ORBIT)
  ${luna?'':'gl_FragColor.a*=detailBlend;'}
  #endif
  #include <colorspace_fragment>
}
`;
}
