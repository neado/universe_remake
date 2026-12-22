import {wakeUniformsGLSL,wakeFunctionsGLSL,wakeShadeGLSL} from './wake.mjs';
export const vertexShader=`
varying vec3 p,w,nWorld;
void main(){p=position;w=(modelMatrix*vec4(position,1.)).xyz;nWorld=normalize(mat3(modelMatrix)*normal);
gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
export const fragmentShader=`
varying vec3 p,w,nWorld;uniform float epoch,origin,ready;uniform vec3 flow,star,eyeLocal;uniform sampler2D deck;
const float PI=3.14159265;
${wakeUniformsGLSL}
${wakeFunctionsGLSL}
void main(){
 vec3 n=normalize(p),L=normalize(star);float lat=asin(clamp(n.y,-1.,1.)),lon=atan(n.z,n.x)-origin;
 float shift=radians(epoch*flow.x*cos(PI*(degrees(lat)-flow.y)/flow.z)*cos(lat));
 // The background jets still obey the reported latitude law. Only this one
 // broad coherent storm locally resists their differential stretch; its
 // centre travels with the northern jet, not in a screen-fixed mask.
 if(epoch>0.){
  float centreLat=radians(flow.y),centreShift=radians(epoch*flow.x*cos(centreLat));
  float dx=mod(lon-centreShift+PI,2.*PI)-PI;
  float rr=length(vec2(dx/.61,(lat-centreLat)/.26));
  float core=1.-smoothstep(.48,1.32,rr);
  // Bounded smooth correction avoids a sharp fold across the oval boundary.
  float d=shift-centreShift;
  shift-=core*.82*d*inversesqrt(1.+d*d/(.18*.18));
 }
 vec2 uv=vec2((lon-shift)/(2.*PI)+.5,lat/PI+.5);
 vec3 f=texture2D(deck,uv).rgb;
 // Sample the high layer at the displaced sightline: slight off-nadir parallax, not a cross-faded picture.
 vec3 E=normalize(eyeLocal-p),east=normalize(vec3(-n.z,0.,n.x)+vec3(1e-7)),north=cross(east,n);
 vec2 parallax=.009*vec2(dot(E,east),dot(E,north))/(.36+.64*max(dot(E,n),0.));
 float veil=texture2D(deck,uv+parallax).b;
 float low=ready>.5?f.r:.30+.1*sin(44.*lat+3.*sin(4.*lon)),h=f.g;
 vec3 col=mix(vec3(.011,.023,.055),vec3(.03,.135,.20),smoothstep(.055,.30,low));
 col=mix(col,vec3(.19,.39,.46),smoothstep(.28,.52,low));
 col=mix(col,vec3(.62,.57,.46),smoothstep(.49,.76,low));
 col*=.61+.80*h;col=mix(col,vec3(.74,.82,.80),.69*veil);
 ${wakeShadeGLSL}
 float mu=dot(n,L),day=smoothstep(-.08,.23,mu),t=-n.y/(abs(L.y)>.0001?L.y:.0001),r=length((n+t*L).xz);
 float shadow=step(.0001,t)*smoothstep(1.32,1.37,r)*(1.-smoothstep(2.36,2.42,r))*.46*(1.-.52*exp(-700.*(r-1.91)*(r-1.91)));
 float fres=pow(1.-max(0.,dot(normalize(nWorld),normalize(cameraPosition-w))),3.8);
 vec3 lit=col*(.066+day*(.23+.78*max(mu,0.))*(1.-shadow))+vec3(.13,.29,.44)*fres*(.13+.87*day);
 gl_FragColor=vec4(lit,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
