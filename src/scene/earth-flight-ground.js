import { planetReliefGLSL } from './planet-relief.js';

// Synthetic alpine basin with a protected inland footprint around the pad.
export const earthGroundGLSL = /* glsl */ `
${planetReliefGLSL}
vec3 flightGround(vec3 n, vec3 v, float t, vec2 p) {
  float egFootprint = clamp(t * pixel, 0.7, 24000.0);
  vec2 climate=p/12600000.;
  vec2 sector=vec2(texture2D(rock,climate).r,texture2D(rock,rot*climate+.39).r)-.5;
  vec2 broad=p*.00000067+sector*.53;
  vec2 egWarpA=vec2(texture2D(rock,broad+.13).r,texture2D(rock,rot*broad+.41).r)-.5;
  vec2 egWarpB=vec2(texture2D(rock,p/470000.+.14).r,texture2D(rock,rot*p/580000.+.75).r)-.5;
  vec2 egWarp=egWarpA*317000.+egWarpB*101000.;
  vec2 egContinentP=(p+egWarp)/8020000.+sector*.2;
  float egMacro = texture2D(rock, egContinentP).r;
  float egBasin = texture2D(rock, rot * egContinentP * 2.39 + vec2(0.29, 0.66)).r;
  // Narrow the green coastal wash into shelves and headlands. Keep these
  // landforms fixed to the chart as the camera crosses the atmosphere.
  float shore=.64*egMacro+.36*egBasin+.035*egWarpB.x+.021*egWarpB.y;
  float egLand = smoothstep(.509,.529,shore);
  float egCoast = smoothstep(.501,.516,shore)*(1.-egLand);

  vec2 landform=p+egWarp*.34;
  vec2 climateZone=landform/334000.;
  float high=.54*province(climateZone)+.27*province(rot*landform/106000.)+.19*province(landform/38000.);
  vec2 fault=rot*p/22000.+egWarpA*2.3+egWarpB*1.6;
  float foldSide=2.*province(fault)-1.;
  float ridge=1.-abs(foldSide);
  float warm=province(landform/970000.+.24);
  // Stable macro climate fields keep distant continents varied instead of
  // collapsing into one woodland/upland tint. The same world coordinates are
  // used at every flight scale, so biome boundaries remain coherent.
  float humidity=province(landform/1380000.+vec2(.17,-.31));
  float dryness=province(rot*landform/1760000.+vec2(.43,.08));
  float wetBiome=smoothstep(.48,.76,humidity)*(1.-smoothstep(.56,.82,high));
  float forestBiome=smoothstep(.46,.74,humidity)*(1.-smoothstep(.48,.78,high));
  float aridBiome=smoothstep(.59,.79,dryness)*(1.-smoothstep(.42,.68,humidity));
  float fieldBiome=smoothstep(.36,.72,province(landform/420000.+vec2(.61,.23)))
                  *(1.-wetBiome*.72)*(1.-aridBiome*.78)*(1.-smoothstep(.58,.82,high));
  float mountainBiome=smoothstep(.54,.80,high);
  vec3 woodland=mix(vec3(.062,.303,.216),vec3(.52,.54,.189),warm);
  vec3 upland=mix(vec3(.30,.42,.23),vec3(.65,.527,.32),warm);
  vec3 forestMacro=mix(vec3(.035,.19,.12),vec3(.12,.34,.16),humidity);
  vec3 wetland=mix(vec3(.10,.30,.22),vec3(.25,.48,.30),humidity);
  vec3 grassland=mix(vec3(.29,.43,.16),vec3(.63,.56,.22),warm);
  vec3 desert=mix(vec3(.47,.30,.13),vec3(.79,.57,.28),dryness);
  vec3 regional=mix(woodland,forestMacro,forestBiome*.78);
  regional=mix(regional,grassland,fieldBiome*.82);
  regional=mix(regional,wetland,wetBiome*.88);
  regional=mix(regional,desert,aridBiome*.88);
  regional=mix(regional,upland,mountainBiome*.72);
  float slope=.41*high+.38*ridge+.21*province(rot*fault*2.9);
  float crags=province(landform/7100.);
  float resolveRange=1.-smoothstep(2100.,10600.,egFootprint);
  regional*=.73+.41*slope+.19*mix(.5,crags,resolveRange);
  float ranges=planetMountainValleyMeters(p,38017.);
  float shoulder=smoothstep(880.,2860.,ranges);
  regional=mix(regional,vec3(.39,.36,.317),shoulder*.48);
  float summit=ranges+1100.*(crags-.5)+1180.*(slope-.56)-670.*(warm-.5);
  float ice=smoothstep(2980.,4490.,summit)*(.45+.39*humidity)*resolveRange;
  regional=mix(regional,vec3(.81,.845,.86),ice);
  regional*=.93+.12*shoulder+.07*smoothstep(-550.,0.,ranges);
  vec3 egMidA = texture2D(rock, p / 188000.0 + egWarp / 420000.0).rgb;
  vec3 egMidB = texture2D(rock, rot * p / 67000.0 + egWarp / 260000.0 + vec2(0.31, 0.15)).rgb;
  vec2 folds=vec2(egMidA.r,egMidB.r)+egWarpB*2.7;
  vec3 egRange = texture2D(rock, p / 21400.0 + egWarp / 175000.0 + folds*.93).rgb;
  vec3 egValley = texture2D(rock, rot * p / 8400.0 + vec2(egMidB.r, egRange.r) * 1.36 + folds*1.47).rgb;
  vec3 egFine = texture2D(rock, p / 780.0 + vec2(egRange.r, egValley.r) * 1.4).rgb;
  vec3 egGrain = texture2D(rock, rot * p / 118.0 + vec2(egValley.r, egFine.r) * 1.2).rgb;

  float egMountain = smoothstep(0.57, 0.79, 0.53 * egMidA.r + 0.47 * egMidB.r);
  float egHeight = 0.55 * egMidA.r + 0.27 * egMidB.r + 0.18 * egRange.r;
  float egRidge = abs(egRange.r - 0.5) * 2.0;
  float egSnowLine = smoothstep(0.70, 0.88, egHeight + 0.16 * egMountain + 0.12 * egRidge);
  float egValleyGreen = smoothstep(0.43, 0.62, egValley.r) * (1.0 - 0.55 * egMountain);
  float egField = smoothstep(0.46, 0.61, egFine.r + 0.16 * (egValley.r - 0.5));
  float egPatch = smoothstep(0.34, 0.66, egGrain.r);
  float egNear = 1.0 - smoothstep(170.0, 1600.0, egFootprint);
  // A branching coastal shelf continues the valley behind the local peaks.
  // The catchment stays on land as the high-resolution basin fades away.
  float shelf=length(p*vec2(1.05,.77))+23500.*(egMidB.r-.5)+13400.*(egRange.r-.5)+27000.*(high-.5);
  float egLocalLand=1.-smoothstep(28600.,47500.,shelf);
  egLand = max(egLand, egLocalLand);
  egMountain *= smoothstep(5200., 16500., length(p));
  egCoast *= 1.0 - egLocalLand;

  // A sheltered coastal shelf east of the basin. The coastline and the
  // ocean remain fixed in map coordinates when the flight turns or climbs.
  float gulf = length((p-vec2(65500.,34300.))/vec2(51400.,75000.));
  gulf += .08*(egMidB.g-.5)+.045*(egRange.r-.5);
  float sea = (1.-smoothstep(.82,1.,gulf))*smoothstep(15600.,21200.,p.x);
  egLand *= 1.-sea;
  egMountain *= 1.-sea;
  egCoast = max(egCoast*(1.-sea),sea*(1.-sea)*.48);
  vec3 egOcean = mix(vec3(.018,.153,.382), vec3(.032,.358,.641), smoothstep(.23,.79,egMacro+.15*(egMidA.r-.5)));
  egOcean += vec3(.006,.026,.043)*(egMidB.b-.5);
  vec3 egShallow = vec3(0.10, 0.39, 0.43);
  vec3 egCoastColor = mix(egShallow, vec3(0.63, 0.58, 0.39), smoothstep(0.06, 0.94, egBasin));
  vec3 egForest = mix(vec3(0.10, 0.25, 0.12), vec3(0.24, 0.36, 0.16), egValleyGreen);
  vec3 egMeadow = mix(vec3(0.26, 0.34, 0.16), vec3(0.48, 0.47, 0.25), egField * 0.68 + egPatch * 0.32);
  vec3 egRock = mix(vec3(0.34, 0.29, 0.22), vec3(0.58, 0.49, 0.36), smoothstep(0.22, 0.86, egRange.r));
  vec3 egSnow = mix(vec3(0.70, 0.74, 0.74), vec3(0.91, 0.93, 0.92), egRidge);
  vec3 egLandColor = mix(egForest, egMeadow, egValleyGreen * 0.72 + 0.16);
  float gullies=abs(egRange.r-.48)*2.1;
  regional*=1.+(.36*(egMidA.r-.47)+.48*(egMidB.r-.49)+.22*(gullies-.22))
             *(1.-smoothstep(530.,3600.,egFootprint));
  egLandColor = mix(egLandColor, egRock, egMountain * 0.72);
  egLandColor = mix(egLandColor, egSnow, egSnowLine * egMountain);
  float egMicroStrength = (0.07 * egFine.r + 0.04 * egGrain.r) * egNear;
  egLandColor *= 0.96 + egMicroStrength;
  egLandColor=mix(egLandColor,regional,smoothstep(5200.,24400.,t));
  vec3 egColor = mix(egOcean, egCoastColor, egCoast);
  egColor = mix(egColor, egLandColor, egLand);
  // Read the very same elevation and water channels used by the close
  // terrain ray and the playable basin instead of inventing a new shore
  // when the lower-altitude material becomes active.
  float site=(1.-smoothstep(13600.,18200.,max(abs(p.x),abs(p.y))))
    *(1.-smoothstep(410.,1650.,egFootprint));
  if(site>.001) {
    vec4 dem=basinMap(p);
    float heightM=dot(dem.rg,vec2(4080.,15.9375));
    vec3 basin=mix(vec3(.19,.335,.164),vec3(.405,.373,.327),smoothstep(280.,1050.,heightM));
    basin=mix(basin,vec3(.85,.87,.875),smoothstep(1160.,1530.,heightM));
    basin=mix(basin,vec3(.04,.267,.37),smoothstep(.043,.155,dem.b));
    egColor=mix(egColor,basin,site);
  }

  vec3 egEast = normalize(vec3(1.0, 0.0, 0.0) - n * n.x);
  vec3 egNorth = normalize(cross(n, egEast));
  vec2 egSlope = (egMidA.gb - 0.5) * 0.42 + (egMidB.gb - 0.5) * 0.31
               + (egRange.gb - 0.5) * 0.46 * (1.-smoothstep(800.0, 10000.0, egFootprint))
               + (egValley.gb - 0.5) * 0.37 * (1.-smoothstep(60.0, 800.0, egFootprint));
  egSlope*=1.-smoothstep(18000.,82000.,t);
  // Keep the lit and shadowed sides of whole ranges when the smaller
  // slopes disappear. Sample the same fault field across a 1.8 km baseline.
  vec2 alongX=rot*vec2(.081,0.),alongN=rot*vec2(0.,.081);
  vec2 grade=vec2(province(fault+alongX)-province(fault-alongX),
                  province(fault+alongN)-province(fault-alongN));
  float belt=smoothstep(.29,.69,high)*smoothstep(.19,.84,ridge)*egLand
    *smoothstep(11000.,34000.,t)*(1.-smoothstep(900.,5300.,egFootprint));
  egSlope-=grade*(4.6*clamp(foldSide*12.,-1.,1.)*belt);
  egColor*=1.+belt*(.15*(egMidB.r-.5)+.22*(ridge-.62));
  vec3 egNormal = normalize(n - egEast * egSlope.x - egNorth * egSlope.y);
  float egDiffuse = max(0.0, dot(egNormal, normalize(sun)));
  float egDay = smoothstep(-0.10, 0.10, dot(n, normalize(sun)));
  float egShade = 0.20 + 0.9 * sqrt(egDiffuse);
  egColor *= mix(0.30, 1.0, egDay) * egShade;
  egColor += vec3(0.018, 0.024, 0.029) * (1.0 - egDay);
  egColor=mix(egColor,streets(p,egColor,egDay,egFootprint),1.-sea);
  float egGlint=pow(max(0.,dot(reflect(v,n),sun)),88.);
  egColor+=vec3(.49,.45,.39)*egGlint*(1.-egLand)*egDay;
  // Sparse artificial light: coarse city clusters gate a broken road grid.
  // It is land-only and cloud/atmosphere attenuated, so oceans and rural
  // regions remain dark on the night hemisphere.
  vec2 cityP=(p+egWarpA*90000.)/620000.;
  float cityCluster=province(cityP+vec2(.37,.19));
  cityCluster=smoothstep(.70,.86,cityCluster)*smoothstep(.28,.62,province(cityP*.43+vec2(.11,.73)));
  vec2 roadCell=fract((p+egWarpB*18000.)/118000.)-.5;
  float roadLine=1.-smoothstep(.025,.075,min(abs(roadCell.x),abs(roadCell.y)));
  float arterial=1.-smoothstep(.055,.14,abs(abs(roadCell.x)-abs(roadCell.y)));
  float cityRoad=roadLine*(.58+.42*arterial)*cityCluster;
  float cityDots=smoothstep(.72,.91,province(p/36000.+vec2(.22,.57)))*cityCluster;
  float cloudVeil=.48+.52*smoothstep(.24,.78,.5*(egMidA.g+egMidB.b));
  float atmosVeil=mix(1.0,.48,smoothstep(9000.,28000.,t));
  float nightGate=(1.-smoothstep(-.16,.16,dot(n,normalize(sun))))*egLand;
  float cityLight=(cityRoad*.62+cityDots*.9)*nightGate*cloudVeil*atmosVeil;
  egColor+=vec3(1.0,.40,.10)*cityLight;
  return pow(max(egColor,vec3(0.)),vec3(.89));
}
`;
