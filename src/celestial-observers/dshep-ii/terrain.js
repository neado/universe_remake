// All relief, slope deposits, and colours below are synthetic. An exaggerated
// rough-surface body is used so the same geology is recognizable in flight.
export const HELIOS_M2_TERRAIN=/* glsl */ `
float hmHash(vec3 x) {
  x=fract(x*.1031); x+=dot(x,x.yzx+33.33); return fract((x.x+x.y)*x.z);
}
float hmNoise(vec3 x) {
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hmHash(i),hmHash(i+vec3(1,0,0)),f.x),mix(hmHash(i+vec3(0,1,0)),hmHash(i+vec3(1,1,0)),f.x),f.y),
   mix(mix(hmHash(i+vec3(0,0,1)),hmHash(i+vec3(1,0,1)),f.x),mix(hmHash(i+vec3(0,1,1)),hmHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float hmFract(vec3 p){return .64*hmNoise(p)+.25*hmNoise(p*2.08+4.2)+.11*hmNoise(p*5.02-11.);}
float hmBand(float q,float center,float width){
  return 1.-smoothstep(width*.24,width,abs(q-center));
}
vec3 hmBasin(){return normalize(vec3(.20,.04,.979));}
vec3 hmBase(vec3 p){
  vec3 a=hmBasin();
  return vec3(dot(p,vec3(a.z,0.,-a.x)),dot(p,vec3(-a.x*a.y,1.-a.y*a.y,-a.z*a.y)),dot(p,a));
}
float hmSmall(vec3 p,vec3 axis,float rr,float w){
  float d=length(p-normalize(axis))/rr;
  return w*(.018*hmBand(d,1.,.19)-.027*(1.-smoothstep(.24,1.,d)));
}
vec4 hmLand(vec3 p){
  vec3 c=hmBase(p);
  // Offset nested basin with a broken top rim, benches, an old floor and a
  // broad fan from one wall. The fan is deposited material, not a second bowl.
  vec2 q=vec2(c.x*.97+c.y*.22,c.y*1.21-c.x*.11);
  float u=atan(q.y+.00001,q.x);
  float rip=hmNoise(p*21.+.3);
  float rimwear=hmNoise(vec3(q*32.,8.)*.73);
  float edge=.493+.031*sin(5.*u)+.018*cos(8.*u-1.)+.022*(rip-.5);
  float d=length(q)/edge, nativeSide=smoothstep(.55,.73,c.z);
  float broken=1.-.82*smoothstep(.89,1.,cos(u-2.39));
  broken*=1.-.77*smoothstep(.97,1.,cos(u+.84));
  broken*=1.-.53*smoothstep(.973,1.,cos(u-1.05));
  broken*=.52+.48*smoothstep(.24,.78,rimwear+.20*sin(11.*u));
  float floor=(1.-smoothstep(.43,1.03,d))*nativeSide;
  float bands=hmBand(d,.954+.039*(rip-.5),.078+.052*rimwear)*broken;
  float terrace=.57*hmBand(d,.76+.021*sin(7.*u),.090)*(.47+.53*broken)
    +.32*hmBand(d,.57,.105)*(.45+.55*rimwear);
  float h=nativeSide*(.049*bands+.025*terrace-.073*floor+.020*(1.-smoothstep(.07,.29,d)));
  float l=hmFract(p*5.1+2.);
  h+=(l-.5)*.049+(rip-.5)*.009;
  h+=hmSmall(p,vec3(-.55,.39,.70),.209,.99)+hmSmall(p,vec3(.67,.46,.59),.180,.83)
    +hmSmall(p,vec3(.61,-.57,.56),.184,.87)+hmSmall(p,vec3(-.62,-.49,.61),.137,.80)
    +hmSmall(p,vec3(.30,.70,.61),.101,.65)+hmSmall(p,vec3(-.22,-.54,.81),.124,.72)
    +hmSmall(p,vec3(.04,-.30,.952),.085,.50)+hmSmall(p,vec3(-.25,.71,.71),.072,.55)
    +hmSmall(p,vec3(-.75,.19,-.61),.203,.87)+hmSmall(p,vec3(-.84,.29,.43),.132,.74)
    +hmSmall(p,vec3(.79,-.56,-.28),.261,.92)+hmSmall(p,vec3(.52,.80,-.31),.18,.88)
    +hmSmall(p,vec3(.06,-.63,-.79),.18,.80)+hmSmall(p,vec3(-.76,-.59,-.25),.089,.81);
  // Branching material routes from one narrow source. Overlapping lobes
  // share the same head, then split around exposed ice as they reach the toe.
  float v=(.38-q.y)/.57;
  float line=-.28+.28*v+.025*sin(v*7.1)+.043*v*v;
  float spread=clamp(v,0.,1.);
  float clasts=hmNoise(vec3(q.x*80.,q.y*26.,3.));
  float boundary=(rip-.5)*.033+(clasts-.5)*.022;
  float branch=smoothstep(.20,.83,v);
  float aWidth=.022+.043*spread+boundary;
  float bWidth=.012+.035*spread+boundary;
  float lobeA=(1.-smoothstep(aWidth*.69,aWidth+.029,abs(q.x-line+branch*.067)))
    *(1.-smoothstep(.92,1.033+.06*clasts,v));
  float lobeB=(1.-smoothstep(bWidth*.70,bWidth+.028,abs(q.x-line-branch*.10)))
    *smoothstep(.18,.42,v)*(1.-smoothstep(.75,.895+.068*cos(48.*q.x),v));
  float lobeC=(1.-smoothstep(.026,.064,abs(q.x-line+branch*.147+.017*cos(v*16.))))
    *smoothstep(.47,.79,v)*(1.-smoothstep(.88,1.08+.079*clasts,v));
  float drape=(1.-smoothstep(.055+.092*spread,.075+.124*spread,abs(q.x-line)))
    *(1.-smoothstep(.80,1.00,v));
  float apron=smoothstep(.005,.127,v)*nativeSide*(.23*drape+.70*max(lobeA,max(lobeB,lobeC*.85)));
  float ghosts=hmNoise(vec3((q.x-line)*122.,q.y*15.,8.))*smoothstep(.33,.80,v);
  apron*=.84+.18*clasts-.19*ghosts;
  h-=.007*apron;
  h+=.004*max(lobeA,lobeB)*apron;
  return vec4(h,apron,clamp((bands+.26*terrace)*nativeSide,0.,1.),l);
}
float hmRelief(vec3 unitP){return hmLand(unitP).x;}
vec3 hmShade(vec3 p,vec3 L,vec3 toEye,int mode) {
  vec4 land=hmLand(p);
  float rockNoise=hmNoise(p*47.+20.), grit=hmNoise(p*126.+6.);
  float micro=hmNoise(p*83.)*(grit-.38)*.003;
  float height=land.x+micro;
  vec3 a=dFdx(p),b=dFdy(p),su=cross(b,p),sv=cross(p,a);
  float det=dot(su,a);
  vec3 gradient=(dFdx(height)*su+dFdy(height)*sv)*sign(det)/max(abs(det),1e-9);
  vec3 N=normalize(p-.72*gradient/(1.+.32*length(gradient)));
  float mult=smoothstep(.16,.84,land.w*.63+rockNoise*.28+.09*grit);
  vec3 ice=mix(vec3(.115,.216,.289),vec3(.47,.63,.665),mult);
  vec3 frost=mix(vec3(.33,.51,.64),vec3(.80,.88,.85),.65+.35*grit);
  ice=mix(ice,frost,(.12+.40*land.z)*smoothstep(.24,.90,rockNoise+.31*land.z));
  vec3 cover=mix(vec3(.055,.042,.036),vec3(.128,.082,.056),rockNoise*.76+grit*.24);
  vec3 ground=mix(ice,cover,mode==3?0.:land.y*.985);
  float glow=pow(max(0.,dot(p,toEye)),.38);
  if(mode==4) return ground*(.61+.29*glow); // artificial diffuse field; not a measurement
  float geo=dot(p,L), nL=max(0.,dot(N,L));
  float direct=smoothstep(-.092,.09,geo)*(.073+1.00*pow(nL,.89));
  float fill=(.034+.125*smoothstep(-.17,.63,geo));
  vec3 color=ground*(direct*vec3(1.16,1.04,.88)+fill*vec3(.67,.87,1.16));
  color*=1.-.18*smoothstep(.18,.70,-land.x*8.)*(1.-.74*nL);
  return color;
}
`;
