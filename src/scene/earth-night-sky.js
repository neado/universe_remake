// The celestial sphere rotates with the tangent frame, independent of camera yaw.
// Use two different angular scales for the bright neighbours and distant field.
export const nightSkyGLSL = /* glsl */ `
vec3 nightStars(vec3 dir,float scale,float population) {
  vec3 axis=abs(dir);
  vec2 uv=axis.x>max(axis.y,axis.z) ? dir.yz/axis.x+vec2(3.4*sign(dir.x),0.)
    : (axis.y>axis.z ? dir.zx/axis.y+vec2(0.,4.2*sign(dir.y)) : dir.xy/axis.z+sign(dir.z)*.7);
  vec2 grid=uv*scale;
  vec2 cell=floor(grid);
  float power=hash(cell+61.);
  float gate=smoothstep(1.-population,1.,power);
  vec2 delta=fract(grid)-.17-.66*vec2(hash(cell+.7),hash(cell-37.));
  float rarity=pow(gate,9.);
  float radius=mix(.44,.91,rarity)*max(.00072,pixel)*scale;
  float r2=dot(delta,delta)/sq(radius);
  float point=exp(-r2)+rarity*.105*exp(-.076*r2);
  float temp=hash(cell+11.);
  vec3 spectral=mix(vec3(.46,.68,1.02),vec3(1.,.82,.56),smoothstep(.56,.97,temp));
  spectral=mix(spectral,vec3(.72,.86,1.0),smoothstep(.72,.96,hash(cell-19.))*smoothstep(.35,.8,rarity));
  float shimmer=.92+.08*sin(dot(cell,vec2(12.7,7.9))+fas*0.17);
  return spectral*point*gate*(.40+.9*rarity)*shimmer;
}
vec3 earthNight(vec3 v){
  float night=1.-smoothstep(-.235,.028,sun.y);
  float space=smoothstep(22000.,104000.,h);
  vec3 bg=vec3(.002,.003,.008);
  if(space+night<.001)return bg;
  vec3 d=vec3(v.x,cos(fas)*v.y+sin(fas)*v.z,cos(fas)*v.z-sin(fas)*v.y);
  vec3 pole=normalize(vec3(.58,.77,.28));
  vec3 along=normalize(cross(pole,vec3(0.,0.,1.)));
  vec3 core=cross(pole,along);
  float u=atan(dot(d,along),dot(d,core));
  float lat=dot(d,pole);
  vec2 uv=vec2(u/6.2831853,lat*.61);
  vec2 field=vec2(texture2D(rock,uv*3.+.31).r,texture2D(rock,uv*5.+.68).r)-.5;
  vec2 q=uv+field*vec2(.043,.064);
  float gas=texture2D(rock,q*vec2(8.,3.)+.73).r;
  float filigree=texture2D(rock,q*vec2(25.,10.)+.53).r;
  float dust=texture2D(rock,q*vec2(11.,6.)+.22).r;
  float hub=pow(sat(dot(d,normalize(core-.38*along))),7.);
  float b=lat+.15*field.x+.07*(gas-.5);
  float arm=exp(-sq(b*5.2))*(.62+.72*hub);
  float knots=smoothstep(.28,.79,.55*gas+.31*filigree+.14*field.y+.07);
  float rift=exp(-sq((b+.12*(dust-.5)+.05*(filigree-.5))*27.));
  float depth=arm*(.18+.84*knots)*(1.-.76*rift);
  float secondary=exp(-sq((b-.19*(field.x-.2))*8.5))*(.12+.18*knots);
  vec3 galaxy=mix(vec3(.11,.23,.47),vec3(.62,.39,.48),sat(hub*.75+.7*field.x));
  galaxy=(depth+secondary)*galaxy+arm*vec3(.055,.038,.12)+vec3(.66,.48,.28)*hub*knots*depth;
  galaxy+=vec3(.12,.18,.34)*secondary*(.35+.65*filigree);
  vec3 stars=nightStars(d,31.,.11)+nightStars(d,67.,.105+.32*depth)*.58+nightStars(d,154.,.052+.23*depth)*.34;
  float starDust=(1.-.55*rift)*smoothstep(.22,.86,gas);
  stars*=.82+.18*starDust;
  float veil=1.-.79*exp(-18.*length(v-companion));
  float clear=mix(smoothstep(-.04,.16,v.y),1.,space);
  bg+=(galaxy*night*.84+stars*mix(.39,1.,night))*veil*clear*max(night,space);
  bg+=night*(1.-space)*mix(vec3(.085,.17,.29),vec3(.018,.032,.113),smoothstep(0.,.63,v.y));
  return bg;
}

// A scenic enlargement at night leaves the physical angular radius in
// discRadius intact for daylight, orbit measurements and the lunar observer.
vec3 visibleMoonDir(){
  return normalize(mix(companion,vec3(.18,.26,-.95),1.-smoothstep(12000.,65000.,h)));
}
float moonScale(){
  return 1.+4.65*(1.-smoothstep(-.22,.03,sun.y))*(1.-smoothstep(15000.,86000.,h));
}
vec3 moonGlow(vec3 v){
  float night=1.-smoothstep(-.16,.02,sun.y);
  float angle=length(v-visibleMoonDir());
  float aureole=exp(-38.*angle)+.42*exp(-12.*angle)+.12*exp(-2.8*angle);
  float rim=smoothstep(.012,.075,angle)*(1.-smoothstep(.16,.42,angle));
  vec3 moonTint=mix(vec3(.58,.72,1.),vec3(1.,.84,.63),smoothstep(-.12,.18,sun.y));
  return night*moonTint*(.38*exp(-42.*angle)+.18*aureole+.035*rim);
}
`;
