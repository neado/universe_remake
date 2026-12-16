// Synthetic warm rocky terrain; dimensions and colours are not lunar data.
export const SANCTUM_TERRAIN=/* glsl */ `
float scHash(vec3 p) {
  p=fract(p*.1031);
  p+=dot(p,p.zxy+31.32);
  return fract((p.x+p.z)*p.y);
}
float scNoise(vec3 p) {
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(scHash(i),scHash(i+vec3(1,0,0)),f.x),mix(scHash(i+vec3(0,1,0)),scHash(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(scHash(i+vec3(0,0,1)),scHash(i+vec3(1,0,1)),f.x),mix(scHash(i+vec3(0,1,1)),scHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float scFract(vec3 p) {return .58*scNoise(p)+.28*scNoise(p*2.11+4.2)+.14*scNoise(p*4.26-2.7);}
float scRim(float d,float c,float w){return 1.-smoothstep(w*.22,w,abs(d-c));}
float scApp(vec2 d,vec2 axis,float w){
  return exp(-pow(length((d-axis)/w),2.));
}
float scCrat(vec3 p,vec3 a,float r,float w){
  float d=length(p-normalize(a))/r;
  return w*(.019*scRim(d,1.,.16)-.020*(1.-smoothstep(.18,.96,d)));
}
float scChain(vec2 q,vec2 a,float r,float depth){
  float d=length((q-a)*vec2(.92,1.12))/r;
  return depth*(.34*scRim(d,.94,.22)-(1.-smoothstep(.18,1.,d)));
}
vec4 scTerrain(vec3 p,float after) {
  float front=smoothstep(.49,.68,p.z);
  vec2 q=vec2(p.x,p.y);
  float macro=scFract(p*5.4+2.1), wear=scNoise(p*29.+12.);
  vec2 o=(q-vec2(-.36,.18))*mat2(.95,-.31,.31,.95);
  float ua=atan(o.y+.00001,o.x);
  float ancient=length(o*vec2(.87,1.09))/(.431+.024*sin(4.*ua)+.027*(wear-.5));
  float ancientContinuity=.54+.46*smoothstep(.22,.77,wear+.20*sin(5.*ua));
  ancientContinuity*=1.-.41*smoothstep(.944,1.,cos(ua+.89));
  float ageRim=scRim(ancient,.99,.14)*front*ancientContinuity;
  float ageFloor=(1.-smoothstep(.55,.99,ancient))*front;
  float oldRamp=front*scRim(ancient,.85+.019*sin(7.*ua),.124)*ancientContinuity;
  float ageH=.045*ageRim+.014*oldRamp-.042*ageFloor;
  float high=(macro-.5)*.074+.0045*(wear-.5)+.0018*scNoise(p*78.);
  high+=scCrat(p,vec3(.49,.57,.66),.157,.77)+scCrat(p,vec3(.62,-.48,.63),.171,.83)
      +scCrat(p,vec3(-.58,-.44,.66),.134,.85)+scCrat(p,vec3(-.66,.54,.53),.095,.61)
      +scCrat(p,vec3(.05,.77,.64),.095,.77)+scCrat(p,vec3(.74,.36,.57),.103,.76)
      +scCrat(p,vec3(-.15,-.68,.73),.111,.90)+scCrat(p,vec3(.46,-.70,-.55),.189,.84)
      +scCrat(p,vec3(-.44,.72,-.54),.184,.85)+scCrat(p,vec3(-.67,-.49,-.56),.172,.85)
      +scCrat(p,vec3(.62,.60,-.68),.218,.72);
  vec2 y=(q-vec2(.077,-.056))*mat2(.97,.24,-.24,.97);
  float az=atan(y.y+.0001,y.x);
  float d=length(y*vec2(1.,1.11))/(.355+.021*sin(5.*az)+.015*sin(9.*az+.8)+.019*(wear-.5));
  float young=front*after;
  float freshWear=(.69+.31*smoothstep(.30,.80,wear+.17*cos(7.*az)));
  float breakRim=1.-.72*smoothstep(.93,1.,cos(az+2.1))-.37*smoothstep(.97,1.,cos(az-.65));
  float crest=scRim(d,.996+.019*(wear-.5),.114+.020*wear)*freshWear*breakRim;
  float bench=.62*scRim(d,.83+.031*sin(6.*az),.092)*(.53+.47*wear)
    +.34*scRim(d,.70+.021*cos(4.*az),.107)*(.49+.51*breakRim);
  float floor=1.-smoothstep(.46,.98,d);
  // Clustered central uplift, not one stylized cone. Peaks survive both the
  // optical ray toggle and the native low-light camera.
  float massif=.123*scApp(y,vec2(-.028,.015),.081)+.085*scApp(y,vec2(.055,.051),.064)
    +.064*scApp(y,vec2(.026,-.055),.054);
  massif*=.78+.22*wear+.11*scNoise(p*77.);
  float replaces=young*(1.-smoothstep(1.03,1.16,d));
  float h=mix(high+ageH,high*.41, replaces)+young*(.036*crest+.027*bench-.055*floor+massif);
  // A series of bowls cuts the old plains; it is not a single straight scar.
  float chains=scChain(q,vec2(.40,-.005),.049,.020)+scChain(q,vec2(.49,.085),.039,.017)
    +scChain(q,vec2(.57,.161),.037,.016)+scChain(q,vec2(.655,.245),.030,.013)
    +scChain(q,vec2(.724,.305),.031,.014)+scChain(q,vec2(-.34,-.303),.049,.018)
    +scChain(q,vec2(-.434,-.376),.038,.016)+scChain(q,vec2(-.50,-.435),.030,.014)
    +scChain(q,vec2(-.133,.197),.039,.029)+scChain(q,vec2(-.237,.301),.041,.024)
    +scChain(q,vec2(-.318,.378),.030,.021)+scChain(q,vec2(-.382,.456),.035,.019)
    +scChain(q,vec2(-.455,.528),.034,.018);
  h+=young*chains;
  float narrow=.28+.20*wear;
  float rays=pow(max(0.,cos(az-.48+.23*sin(3.8*d))),26.)*(.57+.43*wear)
    +.64*pow(max(0.,cos(az+2.68-.11*sin(8.*d))),22.)
    +.25*pow(max(0.,cos(az-1.64)),31.)
    +.86*pow(max(0.,cos(az-2.23-.12*sin(5.*d))),16.)*(.41+.59*wear);
  rays+=.29*pow(.5+.5*sin(13.*az+2.4*wear),9.);
  rays*=smoothstep(.97,1.06,d)*(1.-smoothstep(1.67+.32*wear,2.61,d));
  rays*=smoothstep(.02,.73,wear*.76+.24*scNoise(vec3(q*45.,19.)));
  float sheet=.23*smoothstep(.94,1.01,d)*(1.-smoothstep(1.08,1.42+narrow*.26,d))*wear;
  return vec4(h,young*(rays+sheet),clamp(.85*ageRim+.40*oldRamp,0.,1.)*(1.-replaces),young*clamp(.5*bench+.8*crest+massif,0.,1.));
}
float scRelief(vec3 p,float after) {return scTerrain(p,after).x;}
`;
export const SANCTUM_LIGHTING=/* glsl */ `
vec3 scShade(vec3 p,vec3 L,vec3 eye,float after,float rayGain) {
  vec4 lay=scTerrain(p,after);
  float grain=scNoise(p*114.+2.),fine=scNoise(p*181.+7.);
  float stone=scFract(p*12.9-7.1);
  float bump=lay.x+(grain-.5)*.0021+(fine-.5)*.0008;
  vec3 dx=dFdx(p),dy=dFdy(p),axisX=cross(dy,p),axisY=cross(p,dx);
  float scale=dot(dx,axisX);
  vec3 grad=(dFdx(bump)*axisX+dFdy(bump)*axisY)*sign(scale)/max(abs(scale),1e-8);
  vec3 N=normalize(p-.72*grad/(1.+.29*length(grad)));
  float strata=smoothstep(.20,.81,stone*.61+.27*grain+.12*fine);
  vec3 dusty=mix(vec3(.192,.115,.084),vec3(.515,.363,.245),strata);
  dusty=mix(dusty,vec3(.426,.336,.246),lay.z*.55);
  vec3 boulders=mix(vec3(.42,.32,.23),vec3(.66,.56,.412),grain);
  dusty=mix(dusty,boulders,.64*lay.w*smoothstep(.19,.77,grain));
  // The ray switch changes albedo alone, keeping height, light and view.
  dusty=mix(dusty,vec3(.79,.692,.529),clamp(lay.y*rayGain*.91,0.,.81));
  float mu=dot(p,L);
  float lambert=max(0.,dot(N,L));
  float direct=(.066+.97*pow(lambert,.84))*smoothstep(-.095,.087,mu);
  float fill=.058+.089*smoothstep(-.25,.58,mu);
  float nook=1.-.19*smoothstep(.03,.065,-lay.x)*(1.-lambert);
  vec3 color=dusty*(direct*vec3(1.12,1.01,.91)+fill*vec3(.73,.78,.93))*nook;
  return color*(.92+.08*max(dot(eye,p),0.));
}
`;
