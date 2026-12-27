export const compositeGLSL = /* glsl */ `
vec4 cloudOver(vec4 a,vec4 b) { return a+b*(1.-a.a); }
// Scale optical depth instead of fading the already-integrated colour.
// Thin edges stay soft while the opaque part of a bank hides the ground.
vec4 cloudColumn(vec4 c,float weight){
  if(c.a<.0001)return vec4(0.);
  float cover=1.-pow(max(.0001,1.-c.a),weight);
  return vec4(c.rgb*(cover/c.a),cover);
}
void cloudSwap(inout vec4 a,inout vec4 fa,inout float da,inout vec4 b,inout vec4 fb,inout float db) {
  if(da>db) {
    vec4 c=a; a=b; b=c; c=fa; fa=fb; fb=c;
    float d=da; da=db; db=d;
  }
}

vec4 flightCloudColumn(vec3 v,float B,float finish,float day,float dawn,
                       vec3 distantAir,vec2 baseRange,float upperAir) {
    vec4 clouds=vec4(0.);
    #if !defined(EARTH_ORBIT) && !defined(EARTH_BASE)
    // Keep the same 3-D storm silhouettes above the terrain LOD boundary.
    // Retire the fine banks before the largest, optically thick updrafts.
    float detailWeight=1.-smoothstep(18500.,88000.,h);
    if(detailWeight>.0005 && h<88000.) {
      vec3 air=distantAir;
      float ds=1.e9;
      vec4 storm=vec4(0.);
      // The lower deck remains visible from high altitude. All three shells
      // are evaluated with the same fixed loops and faded by detailWeight.
      // This avoids a shader branch that makes the layer pop in on descent.
      if(cloudMix.w>0.)storm=convectiveCloud(v,B,finish,air,ds);
      vec4 lf=vec4(0.),mf=vec4(0.),hf=vec4(0.);
      vec4 low=vec4(0.),middle=vec4(0.),high=vec4(0.);
      if(cloudMix.x>0.)low=lowCloudVolume(v,B,finish,air,ds,lf);
      if(cloudMix.y>0.)middle=middleCloud(v,B,finish,air,ds,mf);
      if(cloudMix.z>0.)high=cirrus(v,B,finish,air,ds,hf);
      vec2 li=baseRange;
      if(upperAir>0. && li.y>li.x) {
        // Open irregular clear sectors between banks. Fade the premultiplied
        // radiance and its foreground column together, including in tower views.
        vec2 local=mapPoint(normalize(cloudPoint(v,li.x)))+lowWind();
        vec2 climate=cloudWeather(local);
        float bank=bankCoverage(local,climate,pixel*li.x);
        float gaps=mix(1.,mix(.045,1.,bank),upperAir);
        low=cloudColumn(low,gaps);
        lf=cloudColumn(lf,gaps);
        middle=cloudColumn(middle,mix(1.,gaps,.85));
        mf=cloudColumn(mf,mix(1.,gaps,.85));
      }
      vec2 mi=cloudInterval(B,2720.,6020.,finish);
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
      clouds=mix(clouds,foreground,storm.a)+(1.-foreground.a)*storm;
      // Preserve opaque heads seen from above, without whitening the
      // broken veil between them or thickening the 6–12 km corridor.
      float core=smoothstep(.43,.90,clouds.a)*smoothstep(16000.,42000.,h);
      float resolved=mix(1.,.30,smoothstep(22500.,65000.,h));
      // Unresolved small cells should not appear as opaque white dots.
      // Visibility depends on the output image, never the adaptive internal
      // render size. Mip selection still uses the real sample footprint.
      float angular=1.-smoothstep(48.,275.,cloudAngle*max(0.,li.x));
      float mass=max(storm.a,max(.72*core,.88*resolved)*mix(.13,1.,angular));
      clouds=cloudColumn(clouds,detailWeight*mass*mix(.92,1.14,smoothstep(6800.,20500.,h)));
      // A saturated column may still cover only a fraction of a pixel.
      // Fade area separately from optical depth, leaving resolved towers.
      clouds*=mix(.18,1.,max(angular,storm.a));
    }
    #endif
    #if !defined(EARTH_BANKS)
    #ifdef EARTH_ORBIT
    float orbitalWeight=1.;
    #else
    float orbitalWeight=smoothstep(9200.,29400.,h);
    #endif
    if(orbitalWeight>.001) {
      vec4 deck=vec4(0.);
      for(int layer=0;layer<2;layer++){
        deck=cloudOver(deck,orbitalDeck(v,B,finish,day,dawn,(h>9650.)==(layer==0)));
      }
      clouds=cloudOver(clouds,cloudColumn(deck,orbitalWeight*1.16));
    }
    #endif
    #if !defined(EARTH_BANKS)
    // Ice sheets are composed only once, behind denser lower clouds.
    if(uEarthObservation==0 && (abs(polarSite)>.4 || h>40000.)) {
      vec4 polar=cloudOver(twilightIce(v,B,finish,true),twilightIce(v,B,finish,false));
      clouds=cloudOver(clouds,cloudColumn(polar,cloudMix.z));
    }
    #endif
    return clouds;
}
`;
