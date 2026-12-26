// Synthetic lunar relief and crater-wall illumination in a local tangent basis.
// Caller supplies rock, pixel (radians), h (metres), sun (local direction),
// and shared R/sat/sq/hash/rot helpers.
export const moonGroundGLSL = /* glsl */ `
float lgPit(vec2 p,float depth,float rim){
  vec2 id=floor(p),q=fract(p)-.5;
  vec2 off=vec2(hash(id+17.3),hash(id+61.7))-.5;
  float r=length(q-off*.40)/(.087+.177*hash(id+104.1));
  float alive=smoothstep(.34,.78,hash(id+211.7));
  float bowl=-depth*(1.-smoothstep(.18,1.02,r));
  float lip=rim*exp(-sq((r-1.)*5.2));
  float inner=.12*depth*exp(-sq(r*8.));
  return alive*(bowl+lip+inner);
}
float lgImpact(vec2 p,float lod){
  float z=lgPit(p/98000.+.23,1.,.24)*3000.;
  z+=lgPit(rot*p/48600.+.72,1.,.16)*1140.;
  z+=lgPit(rot*p/18600.+vec2(.31,.67),1.,.22)*560.*(1.-smoothstep(160.,650.,lod));
  z+=lgPit(rot*rot*p/7900.+.47,1.,.20)*285.*(1.-smoothstep(65.,190.,lod));
  z+=lgPit(p/2450.+vec2(.47,.12),1.,.18)*92.*(1.-smoothstep(18.,74.,lod));
  z+=lgPit(rot*p/310.+vec2(.16,.39),1.,.13)*12.*(1.-smoothstep(2.5,10.,lod));
  return z;
}
float lgHeight(vec2 p,float lod){
  vec2 w=vec2(texture2D(rock,p/430000.).r,texture2D(rock,rot*p/270000.+.28).r)-.5;
  float a=texture2D(rock,p/175000.+w*.13).r-.5;
  float b=texture2D(rock,rot*p/34000.+w*.48+vec2(.19,.53)).r-.5;
  float c=texture2D(rock,p/4300.+w*1.4+vec2(a,b)*.7).r-.5;
  float fine=texture2D(rock,rot*p/440.+vec2(b,c)*1.1).r-.5;
  float sea=smoothstep(290.,2200.,length(p));
  float talus=lgPit(p/126.+vec2(.33,.43),1.,.18)*6.8+lgPit(rot*p/58.+.19,1.,.15)*3.1;
  return 7.5*a+36.*b*sea+10.*c*(1.-smoothstep(9.,42.,lod))+1.8*fine*(1.-smoothstep(1.2,7.,lod))
       +lgImpact(p,lod)*sea+talus*(1.-smoothstep(430.,2800.,length(p)))*(1.-smoothstep(1.4,6.,lod));
}
vec3 flightGround(vec3 n,vec3 v,float t,vec2 p){
  float lod=clamp(t*pixel,.35,7800.);
  float stepm=clamp(lod*.72,1.5,1900.);
  float hx=lgHeight(p+vec2(stepm,0.),lod)-lgHeight(p-vec2(stepm,0.),lod);
  float hy=lgHeight(p+vec2(0.,stepm),lod)-lgHeight(p-vec2(0.,stepm),lod);
  vec3 right=normalize(vec3(n.y,-n.x,0.));
  vec3 forward=normalize(cross(n,right));
  vec3 normal=normalize(n-right*(hx/(2.*stepm))-forward*(hy/(2.*stepm)));
  float incidence=max(0.,dot(normal,sun));
  float horizon=smoothstep(-.035,.12,dot(n,sun));
  float shade=.17+.83*sqrt(incidence);
  // Low sun cuts crisp crater-wall shadows while retaining reflected lunar fill.
  float shadow=smoothstep(-.16,.045,dot(normal,sun));
  shade*=mix(.19,1.,shadow);
  vec2 shear=vec2(texture2D(rock,rot*p/927000.).r,texture2D(rock,p/731000.+.67).r)-.5;
  vec2 band=p+shear*183000.;
  vec2 rockField=vec2(texture2D(rock,band/91600.).r,texture2D(rock,rot*band/58000.+.23).r);
  float regolith=texture2D(rock,p/8700.+rockField*2.1).r;
  float grain=texture2D(rock,rot*p/287.+regolith*1.4+rockField).r;
  float highland=smoothstep(.36,.68,texture2D(rock,band/1650000.+.36).r)*smoothstep(5000.,43000.,length(p));
  vec3 seaCol=vec3(.415,.41,.398);
  vec3 highCol=mix(vec3(.5,.49,.475),vec3(.57,.56,.54),smoothstep(.34,.72,regolith));
  vec3 col=mix(seaCol,highCol,highland);
  col*=1.22+.27*(regolith-.5)+.13*(grain-.5)+.55*(rockField.x-.5);
  if (uIceMode!=0) return iceObservation(col,col,n,normal,max(0.,dot(n,-v)));
  col*=mix(.27+.055*dot(normal,sun),shade,horizon);
  col+=vec3(.035,.033,.030)*(1.-shadow)*(.5+.5*horizon);
  // Sparse ejecta and block highlights follow the same non-repeating relief field.
  float block=smoothstep(.76,.96,grain)*smoothstep(3.,24.,lod);
  col+=vec3(.095,.090,.081)*block*incidence;
  return clamp(col,vec3(.035),vec3(.72));
}
`;
