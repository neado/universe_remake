// Local-space spherical relief and matte radiance shared by the flight stage
// and the observation camera. Entirely procedural; no measured map is implied.
export const NOTUS_TERRAIN = /* glsl */ `
float nh(vec3 p){
 p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z);
}
float nn(vec3 p){
 vec3 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(nh(a),nh(a+vec3(1,0,0)),f.x),mix(nh(a+vec3(0,1,0)),nh(a+vec3(1,1,0)),f.x),f.y),
  mix(mix(nh(a+vec3(0,0,1)),nh(a+vec3(1,0,1)),f.x),mix(nh(a+vec3(0,1,1)),nh(a+vec3(1,1,1)),f.x),f.y),f.z);
}
float nf(vec3 p){return .60*nn(p)+.27*nn(p*2.03+5.)+.13*nn(p*4.13-8.);}
float nrim(float d,float c,float s){return 1.-smoothstep(s*.21,s,abs(d-c));}
vec3 naxis(){return normalize(vec3(.56,-.32,.75));}
float ncrater(vec3 p,vec3 c,float r){
 float d=length(p-normalize(c))/r;
 return -.011*(1.-smoothstep(.28,.95,d))+.010*nrim(d,1.,.15);
}
vec4 nland(vec3 p){
 // Warped, locally folded escarpments. The lens sees the bright cliff face
 // and darker trough of the same height profile, not drawn glow.
 float x=dot(p,vec3(.818,.48,.31));
 float y=dot(p,vec3(-.533,.85,.01));
 float warp=nn(p*13.2+9.);
 float w=y+.125*sin(3.6*x-.1)+.053*sin(7.3*x+3.2*y)+.040*warp;
 float discontinuity=.015*(2.*smoothstep(-.04,.04,x+.18*y+.09*nn(p*20.))-1.);
 float region=smoothstep(-.48,-.18,p.z+.40*p.x)*(1.-.35*smoothstep(.24,.76,-p.x));
 float s0=smoothstep(-.548,-.526,w)-smoothstep(-.482,-.346,w);
 w+=discontinuity*smoothstep(-.43,.1,w);
 float s1=smoothstep(-.277,-.256,w)-smoothstep(-.206,-.110,w);
 float s2=smoothstep(-.032,-.011,w)-smoothstep(.025,.126,w);
 float s3=smoothstep(.238,.263,w)-smoothstep(.307,.472,w);
 float bedding=nn(vec3(x*46.,w*4.,p.z*18.))*nn(vec3(x*20.,w*9.,p.z*12.));
 float layers=(.81*s0+1.05*s1+.74*s2+.87*s3)*region*(.66+.55*warp+.21*bedding);
 float shelf=(
   nrim(w,-.548,.026)+nrim(w,-.275,.024)+nrim(w,-.031,.019)+nrim(w,.239,.022)
   +.38*(nrim(w,-.461,.011)+nrim(w,-.168,.014)+nrim(w,.067,.012)+nrim(w,.351,.011))
 )*region*(.56+.55*warp+.52*bedding);
 float g=sin(21.*(w+.035*sin(7.*x)))*(.4+.6*nn(p*35.));
 float microfract=(1.-smoothstep(.02,.23,abs(sin(13.*p.x+9.*p.y+2.*nf(p*5.)))))*.55;
 float broad=nf(p*5.+8.);
 float shellLamina=sin(155.*w+2.1*nn(vec3(x*25.,p.y*12.,p.z*10.)));
 float sheets=(.0043*g+.0028*shellLamina)*layers*(.42+.58*warp);
 float h=.028*(broad-.5)+.061*layers+sheets-.0035*microfract;
 vec3 a=naxis();
 float d=length(p-a);
 float u=atan(dot(p,vec3(-.30,.92,.30)),dot(p,vec3(.81,.23,-.51)));
 float r=d/(.323+.014*sin(6.*u)+.019*sin(3.*u)+.014*(nn(p*30.)-.5));
 float overlap=1.-.83*(1.-smoothstep(.81,1.19,r));
 h*=overlap;
 h-=.042*(1.-smoothstep(.20,.99,r));
 float broken=.48+.52*smoothstep(.25,.80,.5+.5*sin(5.*u+.8)+.14*nn(p*24.));
 h+=.045*nrim(r,1.,.152)*broken+.019*nrim(r,.72,.105)*broken+.023*(1.-smoothstep(.03,.28,r));
 h+=ncrater(p,vec3(-.45,.37,.82),.125)+ncrater(p,vec3(-.24,-.52,.81),.119)
  +ncrater(p,vec3(.58,.51,.54),.103)+ncrater(p,vec3(-.78,-.06,.62),.087)
  +ncrater(p,vec3(-.12,.48,-.87),.16)+ncrater(p,vec3(.54,-.46,-.72),.14)
  +.70*ncrater(p,vec3(-.60,-.49,.62),.077)+.52*ncrater(p,vec3(.05,.17,.98),.068);
 h+=.0042*nn(p*33.+1.)+.0016*nn(p*87.+11.);
 float rays=max(0.,.56*sin(u*15.+1.2*sin(u*5.))+.44*sin(u*31.+2.*sin(u*9.)))*
  smoothstep(.98,1.17,r)*(1.-smoothstep(1.18,2.02,r))*(.42+.58*nn(p*27.));
 return vec4(h,shelf*overlap,rays,broad);
}
vec3 notusShade(vec3 p,vec3 L,float macro){
 vec3 t=normalize(cross(abs(p.y)>.95?vec3(1,0,0):vec3(0,1,0),p));
 vec3 b=cross(p,t);
 vec4 m=nland(p);
 float e=.0056;
 float h1=nland(normalize(p+t*e)).x,h2=nland(normalize(p+b*e)).x;
 vec2 grad=clamp((vec2(h1,h2)-m.x)/e,vec2(-2.7),vec2(2.7));
 vec3 N=normalize(p-(t*grad.x+b*grad.y)*mix(.54,.81,macro));
 float grit=nn(p*112.+13.)*.54+nn(p*48.+4.)*.46;
 float pack=smoothstep(.13,.84,.68*m.w+.32*grit);
 vec3 cold=mix(vec3(.091,.139,.162),vec3(.46,.58,.60),pack);
 vec3 ice=mix(vec3(.46,.63,.65),vec3(.79,.86,.81),grit);
 float frost=clamp(m.y*.82+smoothstep(.45,.82,pack)*.15,0.,.91);
 vec3 rock=mix(cold,ice,frost);
 rock=mix(rock,vec3(.51,.30,.18),m.z*.66);
 float rad=length(p-naxis());
 rock*=.84+.16*smoothstep(.10,.28,rad);
 float geo=dot(p,L), incidence=max(dot(N,L),0.);
 float sun=smoothstep(-.055,.095,geo);
 // Wide-pupil matte ice, no specular spot/rim emissivity.
 float day=(.135+.96*pow(incidence,.88))*sun;
 float fill=.033+.075*smoothstep(-.20,.32,geo)+.023*max(0.,p.y);
 vec3 c=rock*(day*vec3(1.12,1.05,.89)+fill*vec3(.61,.89,1.16));
 c*=1.0-.24*smoothstep(.40,1.5,length(grad))*(1.-incidence);
 return c;
}
`;
