export const vertexShader=`
varying vec3 p,w,nWorld;
void main(){p=position;w=(modelMatrix*vec4(position,1.)).xyz;nWorld=normalize(mat3(modelMatrix)*normal);
gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
export const fragmentShader=`
varying vec3 p,w,nWorld;
uniform float epoch;uniform vec3 flow,star;uniform sampler2D noiseMap;
const float PI=3.14159265;
float turb(vec2 q){
 float a=texture2D(noiseMap,q/128.).r;
 q=mat2(.8,-.6,.6,.8)*q*2.06+13.5;a+=.49*texture2D(noiseMap,q/128.).g;
 q=mat2(.8,-.6,.6,.8)*q*2.03+19.1;a+=.24*texture2D(noiseMap,q/128.).b;
 return a/1.73-.5;
}
void main(){
 vec3 n=normalize(p);float lat=asin(clamp(n.y,-1.,1.)),dlat=degrees(lat);
 float omega=flow.x*cos(PI*(dlat-flow.y)/flow.z)*cos(lat);
 float lon=atan(n.z,n.x)-radians(omega*epoch);vec2 circ=vec2(cos(lon),sin(lon));
 float w1=turb(circ*11.+vec2(3.,13.)*lat),w2=turb(circ*28.+vec2(16.,43.)*lat+3.*w1);
 float y=lat+cos(lat)*(.075*sin(3.*lon+9.*lat)+.037*sin(7.*lon-12.*lat)+.12*w1+.032*w2);
 float band=.54+.27*sin(18.*y+.8*sin(27.*y))+.15*sin(47.*y+4.*w2)+.06*sin(104.*y+3.*w2);
 vec3 col=mix(vec3(.016,.049,.13),vec3(.047,.18,.4),smoothstep(.07,.48,band));
 col=mix(col,vec3(.19,.49,.58),smoothstep(.39,.70,band));col=mix(col,vec3(.93,.86,.72),smoothstep(.65,.94,band));
 // Wrapped longitude avoids a seam. Each latitude's vortex necklace shears at its own rate.
 for(int k=0;k<2;k++){
  float row=float(k),rLat=mix(.31415927,-.48869219,row),cells=mix(4.,3.,row),phase=mix(.18,1.97,row);
  float dx=atan(sin((lon-phase)*cells),cos((lon-phase)*cells))/cells;
  vec2 e=vec2(dx/mix(.32,.46,row),(lat-rLat)/mix(.10,.145,row));float d=length(e);
  float swirl=atan(e.y,e.x)+(4.8-9.6*row)*exp(-d*d*.9);
  float fn=turb(8.*d*vec2(cos(swirl),sin(swirl))+vec2(8.,5.)),thread=sin(23.*d-2.*swirl+3.*fn);
  vec3 bank=mix(vec3(.045,.16,.32),mix(vec3(.82,.98,.92),vec3(.98,.62,.27),row),.5+.5*thread);
  col=mix(col,bank,(1.-smoothstep(.42,1.7,d+.15*fn))*.85);
  col=mix(col,mix(vec3(.68,.94,.92),vec3(.76,.29,.12),row),1.-smoothstep(.09,.55,d+.11*fn));
 }
 col*=.95+.17*turb(circ*68.+vec2(19.*y,95.*y)+vec2(7.*w1,1.5*w2));
 vec3 L=normalize(star);float mu=dot(n,L),day=smoothstep(-.08,.23,mu);
 float t=-n.y/(abs(L.y)>.0001?L.y:.0001),r=length((n+t*L).xz);
 float shadow=step(.0001,t)*smoothstep(1.32,1.37,r)*(1.-smoothstep(2.36,2.42,r))*.46*(1.-.52*exp(-700.*(r-1.91)*(r-1.91)));
 float fres=pow(1.-max(0.,dot(normalize(nWorld),normalize(cameraPosition-w))),3.8);
 vec3 lit=col*(.048+day*(.19+.82*max(mu,0.))*(1.-shadow))+vec3(.16,.36,.52)*fres*(.15+.85*day);
 gl_FragColor=vec4(lit,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

