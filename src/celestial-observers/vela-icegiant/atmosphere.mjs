// Static roll-up of a modeled baroclinic front, sampled on the spherical normal.
// Textures are deterministic scalar noise; neither photographs nor rendered frames are inputs.
export const globeVertex=`
varying vec3 wp;
void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
export const globeFragment=`
uniform sampler2D grain;uniform vec3 center,bx,by,bz,sun;uniform float strength;
varying vec3 wp;
float n(vec2 uv){return texture2D(grain,uv/256.).r;}
float fb(vec2 a){return n(a)*.53+n(a*2.13+5.)*.26+n(a*4.33+31.)*.15+n(a*8.81-9.)*.06;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){vec3 N=normalize(wp-center);float a=atan(dot(N,bx),dot(N,bz)),b=asin(clamp(dot(N,by),-1.,1.));
 vec2 p=vec2(a-.15,b-.285),e=p/vec2(.35,.113);
 float rad=length(e),phase=atan(e.y,e.x);
 float twist=2.9*exp(-rad*rad*.68);vec2 w=rot(twist)*e*vec2(.35,.113);
 vec2 uv=w+vec2(.15,.285);
 // Outside the weather system, fuse the longitude seam by blending to 3D normal noise.
 float seam=smoothstep(2.23,2.96,abs(a));
 float ed=fb(uv*vec2(9.,17.)+vec2(44.,21.));
 float lat=uv.y+.022*sin(4.*a+ed*3.)+.014*sin(11.*uv.x+uv.y*3.+ed*6.)+.019*(ed-.5);
 float band=.48+.23*sin(lat*20.+2.*sin(lat*8.))+.15*sin(lat*50.+ed*2.)+.08*sin(lat*101.+ed*3.5);
 float fib=fb(vec2(uv.x*21.+ed*5.,lat*178.+ed*7.));
 vec3 ink=vec3(.013,.072,.16), teal=vec3(.018,.38,.465), haze=vec3(.24,.56,.64);
 vec3 c=mix(ink,teal,smoothstep(.02,.9,band));c=mix(c,haze,.46*smoothstep(.49,.79,fib)*(.37+.63*band));
 float collar=exp(-pow((rad-1.05-.10*sin(phase*3.+.7))/.20,2.));
 float core=1.-smoothstep(.53,1.07,rad+.13*sin(phase*2.-.5)+.10*(ed-.5));
 c=mix(c,vec3(.006,.035,.106)+vec3(.011,.053,.087)*fib,core*.92);
 float curls=.4+.6*fb(vec2(phase*3.+6.,rad*28.-phase*4.));
 c+=vec3(.068,.28,.26)*collar*curls;
 float wake=exp(-pow((p.y+.047-.050*sin(p.x*7.+.5))/.063,2.))*smoothstep(.13,.50,p.x)*exp(-p.x*p.x*1.5);
 c+=wake*vec3(.04,.16,.16)*smoothstep(.38,.69,fib);
 c=mix(c,vec3(.02,.20,.31)+vec3(.07,.15,.15)*(.65+.35*sin(b*31.))*fb(N.xy*36.+N.z*7.),seam);
 float lit=dot(N,sun),day=smoothstep(-.23,.8,lit),limb=pow(1.-max(0.,dot(N,normalize(cameraPosition-wp))),3.3);
 // A local dim band under the sunlit northern cap; not a global exposure change.
 float flank=p.y-.088+.045*pow((p.x-.04)/.43,2.)-.009*sin(20.*p.x);
 float shade=exp(-pow((flank+.027)/.043,2.)-pow((p.x-.045)/.44,6.));
 c*=1.-.33*strength*shade;
 c*=.58*(.32+.88*day)*(1.-.16*core);c+=vec3(.045,.19,.28)*limb*(.21+.79*day);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export const cloudVertex=`
attribute float cap;attribute vec3 dye;uniform float strength;varying vec3 color;varying vec3 wp;varying float dep;
void main(){vec3 p=position*(1.+.003+cap*strength);vec4 W=modelMatrix*vec4(p,1.);wp=W.xyz;color=dye;dep=cap;gl_Position=projectionMatrix*viewMatrix*W;}`;
export const cloudFragment=`
uniform sampler2D grain;uniform vec3 center,bx,by,bz,sun;uniform float strength;
varying vec3 color;varying vec3 wp;varying float dep;
void main(){vec3 N=normalize(wp-center);vec2 u=vec2(atan(dot(N,bx),dot(N,bz)),asin(clamp(dot(N,by),-1.,1.)));
// Density and optical thickness vary independently of the real raised cloud surface.
vec2 q=vec2(u.x*62.,u.y*106.);float a=texture2D(grain,(q+vec2(9.,31.))/256.).r;
q+=vec2(1.8*a,2.3*a);float f=.50*texture2D(grain,q/256.).r + .30*texture2D(grain,(q*2.15+16.)/256.).r + .20*texture2D(grain,(q*4.5-7.)/256.).r;
float fil=texture2D(grain,(vec2(q.x*.9,q.y*4.8)+f*4.)/256.).r;
float density=color.b*(.35+.65*color.g)*(.24+.97*f+.28*fil);
float alpha=(.17+.79*strength)*smoothstep(.035,.70,density)*(.32+.68*smoothstep(.24,.62,f+.2*fil));
if(alpha<.012)discard;
vec3 normal=normalize(cross(dFdx(wp),dFdy(wp)));float illum=.67+.33*max(0.,dot(normal,sun));
vec3 slate=vec3(.046,.125,.171),silver=vec3(.54,.64,.68);
float crest=clamp(.11+color.r*.49+f*.38+fil*.12,0.,1.);
vec3 c=mix(slate,silver,crest*(.67+.33*strength))*illum*(.72+.32*f);
gl_FragColor=vec4(c,alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
