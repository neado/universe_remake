// Middle-level water cloud. Altocumulus cells and altostratus sheets share
// synoptic moisture but occupy different parts of the vertical profile.
export const earthMiddleCloudGLSL = /* glsl */ `
float middleDensity(vec2 p,float z,vec2 weather,float footprint) {
  if(z<=2720. || z>=6020.) return 0.;
  vec2 q=rot*p;
  float front=cloudNoise(q/740000.+.37,footprint,740000.);
  float sheet=smoothstep(.54,.70,.58*weather.x+.42*front);
  float bend=cloudNoise(rot*q/113000.+.18,footprint,113000.)-.5;
  vec2 flow=q+vec2(bend*3100.,bend*6700.);
  float patches=cloudNoise(flow/vec2(91000.,57000.)+.61,footprint,57000.);
  float banks=cloudNoise(rot*flow/690000.+.29,footprint,690000.);
  vec2 fronts=cloudCells(vec3(q/vec2(112000.,67000.),.64)).rg;
  // Lift and tilt each bank as a whole, keeping the smaller rolls together.
  float lift=1020.*(fronts.g-.47)+590.*(banks-.5);
  float gaps=cloudNoise(flow/vec2(226000.,154000.)+.73,footprint,154000.);
  vec3 coord=vec3(flow,z-4090.);
  vec4 cells=cloudCells(coord/vec3(9700.,7300.,3900.)+.61,cellLod(footprint,3900.));
  float puffs=dot(cells,vec4(.54,.28,.13,.05));
  float roll=cloudCells(vec3(flow/vec2(28500.,6200.),z/8900.)+.12).g;
  float fine=cloudCells(coord/vec3(3100.,2600.,1900.)+.22,cellLod(footprint,1900.)).g;
  float cloudGroup=smoothstep(.38,.65,.64*banks+.36*weather.x);
  float openGap=smoothstep(.32,.68,gaps);
  float base=3120.+(patches-.5)*880.+(front-.5)*470.+lift;
  float height=(z-base)/1550.;
  // Lee-side gravity waves organize separate rows of altocumulus.
  float waves=sin(flow.y*.0041+flow.x*.00047+bend*7.);
  float lee=(1.-smoothstep(7000.,31000.,length(p-vec2(1900.,14300.))))*waves;
  float cellBody=.52*(puffs-.45)+.22*(roll-.43)+.20*(patches-.5)+.062*lee
                 +.05*(fine-.45)*(1.-smoothstep(22.,112.,footprint));
  float cap=.52+1.35*(puffs-.43)+.55*(banks-.5);
  float cellsProfile=smoothstep(-.04,.17,height)*(1.-smoothstep(cap-.16,cap+.11,height));
  float ac=cellsProfile*smoothstep(-.018,.052,cellBody)*cloudGroup*(1.-.66*openGap);
  float sheetBase=3940.+(front-.5)*1020.+lift+(patches-.5)*280.;
  float sh=(z-sheetBase)/(730.+850.*front);
  float striation=cloudNoise(flow/vec2(174000.,18000.)+.42,footprint,18000.);
  float asBody=smoothstep(-.12,.22,sh)*(1.-smoothstep(.52,1.12,sh));
  float veilMask=smoothstep(.44,.63,.48*front+.30*striation+.22*banks);
  asBody*=veilMask*(.28+.72*openGap);
  // A dry slot separates banks, including vertically above the home valley.
  float coverage=smoothstep(.516,.732,fronts.r*.66+front*.34);
  return coverage*max(ac*(1.-.84*sheet),asBody*sheet*.29)
    *smoothstep(2720.,3020.,z)*(1.-smoothstep(5630.,6020.,z));
}

vec4 middleCloud(vec3 v,float B,float finish,vec3 air,float towerT,out vec4 front) {
  front=vec4(0.);
  vec2 segment=cloudInterval(B,2720.,6020.,finish);
  if(segment.y<=segment.x) return vec4(0.);
  float start=segment.x;
  float toward=dot(v,sun);
  vec2 wind=middleWind();
  // Follow the entire spherical shell chord to the horizon instead of
  // ending this layer at a fixed range. That cap read as a flat ceiling.
  float span=segment.y-start;
  vec2 p0=mapPoint(normalize(cloudPoint(v,start)))+wind;
  vec2 p1=mapPoint(normalize(cloudPoint(v,start+span)))+wind;
  vec4 cloud=vec4(0.);
  float focus=3800.;
  float resolved=1.-smoothstep(36000.,160000.,start);
  // At eye level, neighbouring rays can have vastly different exit
  // distances. Use the longest chord tangent to the inner shell for the
  // grid, but integrate only up to the actual terrain / shell intersection.
  float longest=2.*sqrt((6020.-2720.)*(2.*R+6020.+2720.));
  vec4 grid=radialGrid(vec2(start,start+longest),focus,.041,mix(36.,88.,resolved));
  float lo=start;
  for(int i=0;i<88;i++) {
    if(lo>=segment.y) break;
    float hi=min(segment.y,radialBoundary(grid,focus,i));
    float ds=hi-lo;
    if(ds<=0.) continue;
    float t=.5*(lo+hi);
    float visibility=deckVisibility(t,h);
    if(visibility<=.05) break;
    float z=(h*(2.*R+h)+t*(2.*B+t))/(length(cloudPoint(v,t))+R);
    vec2 p=mix(p0,p1,(t-start)/span);
    lo=hi;
    vec2 weather=cloudWeather(p);
    float footprint=max(pixel*t,.16*ds);
    float density=middleDensity(p,z,weather,footprint);
    if(density<.003) continue;
    // At grazing angles a single distant cell can span tens of kilometres.
    // Gradually lose its contrast to haze instead of painting a hard stripe.
    float path=ds*inversesqrt(1.+sq(ds/1950.));
    float a=(1.-cloud.a)*(1.-exp(-density*path*.00104*cloudMix.y*smoothstep(.05,.32,visibility)));
    float shade=middleDensity(p+vec2(sun.x,-sun.z)*650.,z+sun.y*650.,weather,footprint);
    vec3 light=cloudLight(sun.y,toward,.10+.98*shade,smoothstep(2720.,5760.,z));
    vec4 layer=vec4(mix(air,light,visibility*smoothstep(.03,.42,visibility)),1.)*a;
    cloud+=layer;
    front+=layer*sat(.5+(towerT-t)/ds);
    if(cloud.a>.985) break;
  }
  return cloud;
}
`;
