import { makeRelief } from './terrain.js';

const vs = `#version 300 es
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;

const fs = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec3 moon, planet, sun;
uniform vec2 angles, ring;
uniform sampler2D terrain;
uniform bool hypsometry;
out vec4 fragment;
const float PI=3.14159265359;
float sat(float n){return clamp(n,0.,1.);}
mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float rnd(vec2 p){
  vec3 h = fract(p.xyx*vec3(.1031,.11369,.13787));
  h += dot(h,h.yzx+19.19);
  return fract((h.x+h.y)*h.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);
}
float turbulence(vec2 p){
  float f=0.;
  for(int i=0;i<5;i++){
    f+=noise(p)*exp2(float(-i)-1.);
    p=mat2(1.74,.99,-.99,1.74)*p+31.3;
  }
  return f;
}
vec3 field(vec2 p){
  float fog=turbulence(p*3.);
  vec3 sky=mix(vec3(.006,.012,.028),vec3(.046,.085,.137),fog*fog);
  vec2 q=p*26., b=floor(q);
  float m=rnd(b), d=length(fract(q)-.18-.64*vec2(rnd(b+1.),rnd(b+8.)));
  float light=exp(-d*d*740.)*pow(m,5.)+exp(-d*17.)*pow(m,49.);
  float dust=pow(rnd(floor(gl_FragCoord.xy)),1000.)*.48;
  return sky + mix(vec3(.57,.78,1.),vec3(1.,.85,.68),rnd(b-1.))*(light+dust);
}

float belt(float r){
  float body=smoothstep(1.21,1.29,r)*(1.-smoothstep(2.16,2.19,r));
  float gap=1.-smoothstep(.017,.021,abs(r-1.83));
  float spokes=.61+.24*noise(vec2(220.*r,1.))+.19*sin(71.*r)+.08*cos(444.*r);
  return sat(body*spokes*(1.-.97*gap)*(.56+.44*smoothstep(1.45,1.61,r)))
    + .19*(1.-smoothstep(.002,.013,abs(r-2.25)));
}
vec3 giant(vec2 p,vec3 sky){
  vec2 xy=rotate(-ring.x)*p;
  vec3 L=vec3(rotate(-ring.x)*sun.xy,sun.z);
  float tilt=ring.y;
  vec3 axis=vec3(0.,sqrt(1.-tilt*tilt),tilt);
  float face=length(xy);
  float z=sqrt(max(0.,1.-dot(xy,xy)));
  vec3 n=vec3(xy,z);
  if(face<1.13){
    float haze=exp(-abs(face-1.)*26.)*(.15+.48*sat(dot(n,L)));
    sky+=vec3(.27,.54,1.)*haze;
  }
  if(face<=1.) {
    float lat=dot(axis,n);
    vec2 uv=vec2(xy.x,lat);
    float curl=turbulence(uv*vec2(4,9));
    float v=lat+0.095*(curl-.5);
    float cloud=turbulence(vec2(9.*xy.x,v*68.));
    float bands=sat(.21+.17*sin(28.*v)+.12*sin(58.*v)+.06*sin(155.*v)+cloud*.63);
    vec3 albedo=mix(vec3(.071,.21,.45),vec3(.78,.93,1.),bands);
    float denom=dot(axis,L);
    float ray=-lat/(denom==0.?1.:denom);
    float shadow=ray>0.?belt(length(n+ray*L)):0.;
    float light=sat(dot(n,L))*(1.-.7*shadow);
    float rim=pow(1.-z,3.)*sat(.2+dot(n,L));
    sky=albedo*(.067+.98*sqrt(light))+.51*rim*vec3(.45,.8,1.);
  }
  vec3 point=vec3(xy,-xy.y*axis.y/tilt);
  float r=length(point);
  if (r<2.28 && (face>1. || point.z>z)) {
    float ray=max(0.,-dot(point,L));
    float sunlit=smoothstep(.98,1.02,length(point+ray*L));
    float bands=.43+.39*noise(vec2(r*120.,1.))+.09*sin(r*670.);
    vec3 dust=mix(vec3(.28,.45,.68),vec3(.95,.89,.81),sat(r-1.1));
    sky=mix(sky,dust*bands*mix(.08,1.,sunlit),sat(belt(r)));
  }
  return sky;
}
vec3 surface(vec2 point){
  vec3 n=vec3(point,sqrt(max(0.,1.-dot(point,point))));
  vec3 L=sun;
  n.zy=rotate(angles.y)*n.zy;
  n.zx=rotate(angles.x)*n.zx;
  L.zy=rotate(angles.y)*L.zy;
  L.zx=rotate(angles.x)*L.zx;
  float lon=atan(n.x,n.z), lat=asin(clamp(n.y,-1.,1.));
  vec2 uv=vec2(.5+lon/(2.*PI),.5-lat/PI);
  vec4 data=textureLod(terrain,uv,0.);
  vec3 east=vec3(cos(lon),0.,-sin(lon));
  vec3 north=cross(n,east);
  vec3 normal=normalize(n + ((data.g-.502)*north-(data.r-.502)*east)*1.38);
  // A local planar chart avoids compressing every longitude into one polar texel.
  if(abs(n.y)>.89) {
    float blend=smoothstep(.89,.963,abs(n.y));
    vec4 cap=textureLod(terrain,vec2(.84,.36)+n.xz/(2.*PI),0.);
    vec3 grad=vec3(.502-cap.r,0.,.502-cap.g);
    vec3 capNormal=normalize(n+1.38*(grad-dot(n,grad)*n));
    normal=normalize(mix(normal,capNormal,blend));
    data=mix(data,cap,blend);
  }
  float slope=dot(normal,L), light=dot(n,L);
  float dust=(rnd(floor(gl_FragCoord.xy))-.5)*.048;
  float rough=data.b+dust;
  vec3 color=mix(vec3(.16,.24,.33),vec3(.94,.94,.89),sat(rough*1.27));
  float incidence=smoothstep(-.135,.10,light);
  float intensity=sqrt(max(0.,slope))*incidence;
  color*=vec3(1.13,1.06,1.)*intensity+vec3(.047,.096,.184)*(.84+.19*slope);
  if(hypsometry){
    float h=sat((data.a-.17)*1.47);
    vec3 ramp=mix(vec3(.034,.105,.215),vec3(.08,.63,.69),smoothstep(.1,.47,h));
    ramp=mix(ramp,vec3(.96,.85,.52),smoothstep(.44,.68,h));
    ramp=mix(ramp,vec3(.98,.43,.29),smoothstep(.65,.94,h));
    float line=1.-smoothstep(.01,.062,abs(fract(h*8.)-.5));
    color=ramp*(.65+.4*max(-.4,slope)+dust-.14*line);
  }
  return color;
}
void main(){
  vec2 p=gl_FragCoord.xy/size.y;
  vec2 m=(p-vec2(moon.x*size.x/size.y,moon.y))/moon.z;
  float r=length(m);
  vec3 col;
  if (r<1.) col=surface(m);
  else {
    col=field(p);
    if (planet.z>0.) col=giant((p-vec2(planet.x*size.x/size.y,planet.y))/planet.z,col);
  }
  fragment=vec4(col,1.);
}`;

// No shared renderer, scene, RAF loop, assets, or mutable globals. The host owns time.
export function createCamera(canvas) {
  const gl = canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if (!gl) throw Error('Canis III requires WebGL 2');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const atlas = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,atlas);
  const {width,height,pixels} = makeRelief();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const u = name => gl.getUniformLocation(program,name);
  const rad = n => n*Math.PI/180;
  return {
    draw(frame, quality=1) {
      const {moon,planet,light,ring,lon,lat,zoom,map} = frame;
      const scale = Math.min(devicePixelRatio || 1, 1.6, 1920/canvas.clientWidth, 1280/canvas.clientHeight)*quality;
      const w=Math.max(1,Math.round(canvas.clientWidth*scale));
      const h=Math.max(1,Math.round(canvas.clientHeight*scale));
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.viewport(0,0,w,h);
      const portrait = w/h < 1;
      const az = rad(light[0]), phase = rad(light[1]);
      gl.uniform2f(u('size'),w,h);
      gl.uniform3f(u('moon'),portrait ? .53 : moon[0],moon[1],moon[2]*zoom*Math.min(1,w/h*1.12));
      gl.uniform3fv(u('planet'),planet);
      gl.uniform3f(u('sun'),Math.sin(phase)*Math.cos(az),Math.sin(phase)*Math.sin(az),Math.cos(phase));
      gl.uniform2f(u('ring'),rad(ring[0]),ring[1]);
      gl.uniform2f(u('angles'),rad(lon),rad(lat));
      gl.uniform1i(u('hypsometry'),Number(map));
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose(){gl.deleteTexture(atlas);gl.deleteProgram(program);}
  };
}
