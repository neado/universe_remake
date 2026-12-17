// Adapted from our bin-icegiant component weather model. GLSL snippets only:
// no second canvas, context, cameras, billboard, or full-screen background.
export const weather = `
const float PI = 3.14159265359;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float n(vec2 p){ return texture2D(lattice,(p+.5)/256.).r-.5; }
float fractal(vec2 p){
  mat2 m=mat2(1.61,1.29,-1.29,1.61);
  float f=n(p);
  p=m*p+19.; f+=.55*n(p);
  p=m*p+3.;  f+=.30*n(p);
  p=m*p-7.;  f+=.16*n(p);
  p=m*p+27.; f+=.09*n(p);
  return f;
}
// A local elliptic deflection. Stir one bright flank into a darker core;
// the wrapped longitude ensures dragging through +/- pi has no label seam.
float wrap(float a){return mod(a+PI,2.*PI)-PI;}
vec3 spiral(inout vec2 p,vec2 origin,vec2 width,float spin) {
  float slant=origin.y>.45?.28:origin.x>.35?-.36:.09;
  vec2 d=rot(slant)*vec2(wrap(p.x-origin.x),p.y-origin.y)/width;
  float r=length(d);
  float angle=spin*exp(-.78*sq(r));
  vec2 v=rot(angle)*d;
  p+=rot(-slant)*((v-d)*width);
  return vec3(r,v);
}
vec3 weather(vec2 st) {
  float y=st.y;
  float blink=phase*.016;
  // Entrainment along the vortex wall, resolved independently from the
  // elongated wind streaks. The extra eddies prevent a smooth vector swirl.
  vec2 edge=vec2(cos(st.x),sin(st.x))*cos(y)+vec2(y*.17,y*.94);
  float eddy=fractal(edge*41.+blink)+.48*fractal(edge*126.);
  float wall=wave(length(rot(.28)*vec2(wrap(st.x+.54),y-.54)/vec2(.279,.139))-.93,.42);
  st+=vec2(.009,.006)*eddy*(.36+wall);
  vec3 eye=spiral(st,vec2(-.54,.54),vec2(.279,.139),5.05+.07*sin(blink));
  vec3 twin=spiral(st,vec2(.335,.256),vec2(.224,.114),-4.35);
  vec3 back=spiral(st,vec2(2.62,-.22),vec2(.31,.162),-4.3);
  spiral(st,vec2(.64,-.36),vec2(.23,.108),-3.5);
  spiral(st,vec2(-1.36,.08),vec2(.17,.097),3.4);
  spiral(st,vec2(-.86,-.65),vec2(.29,.13),4.1);
  // Periodic domains: fine bands shear around the axis with latitude.
  float lat=st.y;
  float a=st.x+blink*sin(7.*lat);
  vec2 belt=vec2(cos(a),sin(a))*cos(lat);
  vec2 u=belt*vec2(4.,2.1)+vec2(lat*3.,lat*17.);
  float curl=fractal(u+9.);
  float wind=fractal(u*1.7+vec2(curl,.71*curl)+blink);
  float ridge=lat+.054*curl+.023*wind;
  vec2 w=vec2(6.6*sin(a-1.)+1.93*wind,93.*ridge);
  float silk=fractal(w);
  float high=fractal(w*2.8+vec2(6.*curl,silk*1.21));
  float cap=smoothstep(.87,1.47,abs(lat));
  float strata=.52+.13*sin(15.*ridge)+.093*sin(37.*ridge+1.2)
    +.053*sin(85.*ridge+1.4*silk)+.146*silk+.23*curl;
  float dark=max(wave(eye.x+.125*wind,.76),wave(back.x+.13*wind,.71));
  dark=max(dark,wave(twin.x+.09*wind,.66));
  float vane=.74*wave(twin.x-.92+.17*wind,.34)*sat(.64+twin.y)+wave(eye.x-.98+.21*wind,.28)*sat(.5+eye.z*.55)
    +wave(back.x-1.+.13*wind,.24)*sat(.62+back.y);
  float clouds=wind*.23+.27*silk+.22*high+.22*curl+vane*.57
    +.37*wave(ridge+.31,.037)+.19*wave(ridge-.74,.055)
    +.22*wave(ridge+.64,.013);
  float white=smoothstep(.195,.52,clouds+eddy*.12*wall)*(1.-dark);
  white+=wall*.27*sat(.36+eddy)*smoothstep(.1,.38,clouds);
  float veil=smoothstep(.19,.69,silk+high*.28)*(.035+.16*strata);
  float body=sat(strata-.93*dark+.19*cap);
  vec3 sea=mix(vec3(.002,.009,.053),vec3(.014,.088,.37),sat(2.*body));
  sea=mix(sea,vec3(.083,.44,.68),sat(2.15*body-1.));
  sea=mix(sea,vec3(.011,.053,.17),cap*.73);
  sea=sea*(1.-.16*white)+vec3(.64,.81,.95)*veil;
  vec3 frost=vec3(.81,.93,1.02)*(.95+.26*high+.25*eddy);
  return mix(sea,frost,sat(white));
}

`;

