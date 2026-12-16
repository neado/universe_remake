export const vertex = `#version 300 es
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position=vec4(p*2.0-1.0,0.,1.);
}`;

export const fragment = `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 size;
uniform vec4 view; // lon, lat, light azimuth, projected radius scale
uniform int mode;

const float PI=3.14159265359;
float hash(vec3 p){p=fract(p*.1031); p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
mat3 rotX(float a){float s=sin(a),c=cos(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 rotY(float a){float s=sin(a),c=cos(a);return mat3(c,0,-s,0,1,0,s,0,c);}
float impact(vec3 n, vec3 center, float diameter){
  float d=length(n-normalize(center))/diameter;
  return -.31*(1.-smoothstep(.45,.99,d)) + .19*exp(-pow((d-1.)/.15,2.));
}
float fault(vec3 n) {
  // Arc follows an inclined plane but steps on either side of older impacts.
  return dot(n,normalize(vec3(.40,.87,-.22)))+.21*sin(4.3*n.x+2.*n.z)+.068*sin(16.*n.x+8.1*n.z);
}
float relief(vec3 n){
  float arc=smoothstep(-.20,.48,n.z)*(1.-smoothstep(.72,1.,abs(n.x)));
  float f=fault(n);
  float scarp = .29*(smoothstep(-.017,.013,f)-smoothstep(.025,.116,f))-
              .16*exp(-pow((f+.040)/.027,2.));
  float branches=.135*exp(-pow((f+.119+.062*sin(8.*n.x))/.018,2.))*smoothstep(-.34,.28,n.x);
  float basins=
   impact(n,vec3(-.36,.32,.97),.23) + impact(n,vec3(.44,-.32,.85),.18)
   + impact(n,vec3(.08,.53,.92),.105)+impact(n,vec3(-.60,-.28,.73),.08)
   + impact(n,vec3(.14,-.49,.69),.07)+impact(n,vec3(.73,.26,.55),.087)
   + impact(n,vec3(-.49,-.29,-.80),.26)+impact(n,vec3(.19,.36,-.98),.17)
   + impact(n,vec3(.63,-.57,-.64),.12)+impact(n,vec3(-.31,.76,-.58),.094)
   + impact(n,vec3(.83,-.51,.15),.19)+impact(n,vec3(.53,-.69,.45),.084);
  return basins+arc*(scarp+branches)+.28*(noise(n*8.)-.5)+.106*(noise(n*30.+2.)-.5)+.037*(noise(n*95.)-.5);
}
vec3 ringed(vec2 p,vec3 col,float az){
  vec2 g=p-vec2(.46+.062*sin(az),.29);
  vec2 a=mat2(.931,-.365,.365,.931)*g;
  float ring=length(vec2(a.x,a.y*3.45));
  float belt=smoothstep(.265,.282,ring)*(1.-smoothstep(.49,.514,ring));
  belt *= (.45+.19*cos(ring*92.)+.12*sin(ring*223.))*(1.-.82*exp(-pow((ring-.404)/.009,2.)));
  vec3 ringColor=vec3(.37,.45,.55);
  col=mix(col,ringColor,.65*belt);
  float r=.249;
  if(dot(g,g)<r*r){
    vec3 normal=vec3(g/r,sqrt(1.-dot(g/r,g/r)));
    float diffuse=pow(max(0.,dot(normal,normalize(vec3(-.65,.46,.52)))),.68);
    float y=(mat2(.931,-.365,.365,.931)*normal.xy).y;
    float band=.5+.28*sin(28.*y+1.5*noise(normal*8.))+.11*sin(96.*y);
    col=mix(vec3(.10,.22,.40),vec3(.43,.63,.80),band)*(.06+.88*diffuse)
      + .09*pow(1.-normal.z,3.)*vec3(.3,.55,.86);
    if(a.y<0.) col=mix(col,ringColor,.68*belt);
  }
  return col;
}
void main(){
  vec2 p=(gl_FragCoord.xy-size*.5)/min(size.x,size.y);
  vec2 starCoord=(p+vec2(.8,.5))*172.;
  vec2 tile=floor(starCoord), cell=fract(starCoord)-.5;
  float seed=hash(vec3(tile,21.));
  float star=(1.-smoothstep(.015,.27,length(cell)))*smoothstep(.970,.999,seed);
  vec3 col=vec3(.018,.028,.049)+.013*exp(-2.*length(p+vec2(.35,.18)))*vec3(.35,.67,1.)
    + star*vec3(.65,.77,.98)*(.37+.59*hash(vec3(tile,2.)));
  col=ringed(p,col,view.x);

  vec2 screen=(p+vec2(.10,.022))/(.259*view.w);
  float radius=length(screen);
  if(radius<1.012){
    float z=sqrt(max(.0,1.-dot(screen,screen)));
    vec3 n=normalize(vec3(screen,z));
    mat3 cameraToBody=rotY(view.x)*rotX(-view.y);
    vec3 nbody=cameraToBody*n;
    float h=relief(nbody);
    vec3 t=normalize(cross(abs(nbody.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.),nbody));
    vec3 b=cross(nbody,t);
    float d=.0045;
    vec3 grainNormal=transpose(cameraToBody)*normalize(nbody-.107*(
      t*(relief(normalize(nbody+t*d))-h)/d+b*(relief(normalize(nbody+b*d))-h)/d
    ));
    vec3 sun=normalize(vec3(sin(view.z),.27,cos(view.z)));
    float intensity=max(0.,dot(grainNormal,sun))*smoothstep(-.09,.055,dot(n,sun));
    float f=fault(nbody);
    float crest=.39*exp(-pow((f-.019)/.025,2.))*smoothstep(-.15,.5,nbody.z);
    float terrain=noise(nbody*10.)*.61+noise(nbody*41.)*.16+.13+crest;
    vec3 palette=mix(vec3(.20,.28,.36),vec3(.72,.80,.82),clamp(terrain,0.,1.));
    if(mode==1){
      vec3 lo=vec3(.06,.29,.50), midTone=vec3(.25,.61,.65), hi=vec3(.91,.64,.30);
      palette=mix(mix(lo,midTone,smoothstep(-.32,.05,h)),hi,smoothstep(.035,.33,h));
    }
    float reflectance=.047+.94*pow(intensity,.76);
    if(mode==1) reflectance=.30+.64*pow(max(0.,dot(grainNormal,sun)),.84);
    vec3 moon=palette*reflectance+.015*vec3(.38,.59,.88);
    float edge=max(fwidth(radius),.001);
    col=mix(col,moon,1.-smoothstep(1.-edge,1.+edge,radius));
  }
  color=vec4(pow(clamp(col,0.,1.),vec3(.83)),1.);
}`;
