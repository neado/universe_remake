// A line of growing cumulus congestus. Height and displacement vary along
// the convergence front. The tallest cell starts to shed ice downwind.
export const earthConvectiveCloudGLSL = /* glsl */ `
float tower(vec2 p,float z,vec2 offset,float width,float top) {
  float f=(z-1250.)/(top-1250.);
  vec2 d=(p-offset-vec2(870.,430.)*f*f)/width;
  d.y*=1.18;
  return 1.-length(vec3(d*(.82+.33*f),1.52*f-.47));
}
float convectiveDensity(vec2 p,float z) {
  // Keep the tower in the lower troposphere. The upper cloud deck and cirrus
  // must remain separate silhouettes when the camera crosses the atmosphere.
  if(z<1550. || z>12800.) return 0.;
  vec4 lobes=cloudCells(vec3(p,z)/vec3(13400.,14700.,15200.)+.315);
  vec3 q=vec3(p,z)+(lobes.rgb-.48)*vec3(1450.,1340.,1120.);
  vec4 billow=cloudCells(q/5100.+.31);
  float erosion=dot(lobes-.48,vec4(.61,.29,.18,.08))+
    dot(billow-.48,vec4(.31,.14,.08,.05));
  vec2 b=q.xy-vec2(.155,.09)*z;
  float body=tower(b,q.z,vec2(400.,400.),4050.,12900.);
  body=max(body,tower(b,q.z,vec2(-3250.,-700.),2900.,9650.));
  body=max(body,tower(b,q.z,vec2(-6100.,370.),2470.,6450.));
  body=max(body,tower(b,q.z,vec2(3910.,730.),3500.,8300.));
  body=max(body,tower(b,q.z,vec2(7110.,-1800.),2140.,6450.));
  body=max(body,tower(b,q.z,vec2(-9700.,800.),2050.,4780.));
  body=max(body,tower(b,q.z,vec2(-1860.,-2350.),1710.,7820.));
  float edge=body+erosion;
  if(abs(edge)<.24) edge+=.12*(cloudCells(q/1470.).g-.46)*(1.-smoothstep(.15,.24,abs(edge)));
  float ice=1.-length(vec3((q.xy-vec2(4800.,1830.))/vec2(3950.,2280.),(q.z-10900.)/1260.));
  float veil=.29*smoothstep(-.14,.37,ice+erosion*.78);
  // End the density inside the guard interval, with a separate crown for
  // each updraft. A hard altitude clip left a flat line across the summit.
  float crown=11950.+850.*(lobes.r-.5)+410.*(billow.r-.5);
  return smoothstep(1550.,2040.,z)*(1.-smoothstep(crown-550.,crown+200.,z))
         *max(smoothstep(-.076,.20,edge),veil);
}

float convectiveShadow(vec2 ground) {
  if(sun.y<=.08) return 0.;
  vec2 center=vec2(14400.,32800.)-lowWind();
  vec2 slope=vec2(sun.x,-sun.z)/max(.14,sun.y);
  vec2 p=ground-center;
  if(length(p)>16000.+15300.*length(slope)) return 0.;
  float depth=0.;
  for(int j=0;j<=lightSamples;j++){
    float z=j==0?2600.:j==1?7000.:11800.;
    depth+=convectiveDensity(p+slope*z,z);
  }
  return (1.-exp(-2.2*depth))*smoothstep(.08,.22,sun.y);
}

vec4 convectiveCloud(vec3 v,float B,float finish,vec3 air,out float towerT) {
  towerT=1.e9;
  // Fixed geographic location, with slow advection in the same map as the low deck.
  vec2 centerMap=vec2(14400.,32800.)-lowWind();
  float lat=(centerMap.x-crossTrack)/R;
  float lon=(centerMap.y-longitude)/R;
  vec3 up=vec3(sin(lat),cos(lat)*cos(lon),-cos(lat)*sin(lon));
  vec3 ex=vec3(cos(lat),-sin(lat)*cos(lon),sin(lat)*sin(lon));
  vec3 ey=vec3(0.,-sin(lon),-cos(lon));
  vec3 center=up*(R+8000.);
  vec3 origin=vec3(0.,R+h,0.)-center;
  // Conservative oriented box in the local tangent frame. The vertical padding
  // includes Earth curvature across the anvil footprint.
  vec3 o=vec3(dot(origin,ex),dot(origin,ey),dot(origin,up));
  vec3 d=vec3(dot(v,ex),dot(v,ey),dot(v,up));
  vec3 extent=vec3(15100.,9900.,8000.);
  vec3 invD=sign(d+vec3(1.e-12))/max(abs(d),vec3(1.e-8));
  vec3 a=(-extent-o)*invD, b=(extent-o)*invD;
  vec3 nearBox=min(a,b), farBox=max(a,b);
  float start=max(0.,max(nearBox.x,max(nearBox.y,nearBox.z)));
  float end=min(finish,min(farBox.x,min(farBox.y,farBox.z)));
  if(end<=start) return vec4(0.);

  // Keep samples stationary when the far side is clipped by terrain.
  // The opacity-weighted depth also varies smoothly as a wisp crosses a ray.
  vec4 cloud=vec4(0.);
  float moment=0.;
  // Even the box diagonal fits within 160 cells at this spacing.
  const float stepSize=260.;
  float boundary=(floor(start/stepSize)+1.)*stepSize;
  float lo=start;
  for(int i=0;i<160;i++) {
    if(lo>=end) break;
    float hi=min(end,boundary+float(i)*stepSize);
    float ds=hi-lo;
    if(ds<=0.) continue;
    float t=.5*(lo+hi);
    lo=hi;
    vec3 point=cloudPoint(v,t);
    float z=length(point)-R;
    vec3 local=point-center;
    vec2 p=vec2(dot(local,ex),dot(local,ey));
    float density=convectiveDensity(p,z);
    if(density<.004) continue;
    vec2 sunLocal=vec2(dot(sun,ex),dot(sun,ey));
    float sunUp=dot(sun,normalize(point));
    float depth=0.;
    for(int j=0;j<lightSamples;j++){
      float reach=j==0?650.:1800.;
      depth+=convectiveDensity(p+sunLocal*reach,z+sunUp*reach)*(j==0?.95:1.35);
    }
    vec3 light=cloudLight(sunUp,dot(v,sun),depth,smoothstep(1600.,13000.,z));
    float vis=deckVisibility(t*.66,h);
    float opacity=(1.-cloud.a)*(1.-exp(-density*ds*.00115));
    moment+=t*opacity;
    cloud+=vec4(mix(air,light,vis),1.)*opacity;
    if(cloud.a>.988) break;
  }
  if(cloud.a>0.) towerT=moment/cloud.a;
  return cloud;
}
`;
