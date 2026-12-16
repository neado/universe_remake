const vertex = `#version 300 es
void main() {
  vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(v * 2. - 1., 0., 1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec4 uView;
uniform int uBand;
out vec4 frag;

float hash(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 a = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(a), hash(a + vec3(1,0,0)), f.x),
                 mix(hash(a + vec3(0,1,0)), hash(a + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(a + vec3(0,0,1)), hash(a + vec3(1,0,1)), f.x),
                 mix(hash(a + vec3(0,1,1)), hash(a + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float f = 0., gain = .525;
  for (int i=0; i<5; i++) {
    f += noise(p) * gain;
    p = mat3(.80,.60,0.,-.36,.48,.80,.48,-.64,.60) * p * 2.12 + vec3(3.4,11.1,7.3);
    gain *= .48;
  }
  return f;
}
vec3 look(vec3 n) {
  float cx=cos(uView.y), sx=sin(uView.y), cy=cos(uView.x), sy=sin(uView.x);
  vec3 q=vec3(n.x, cx*n.y+sx*n.z, -sx*n.y+cx*n.z);
  return vec3(cy*q.x+sy*q.z, q.y,-sy*q.x+cy*q.z);
}
float crater(vec3 n, vec3 center, float radius) {
  float d = distance(n, normalize(center)) / radius;
  return -.14*(1.-smoothstep(.15,.93,d)) + .17*exp(-pow((d-.89)*6.0,2.)) * (1.-smoothstep(.95,1.35,d));
}
float heightField(vec3 n, out float basin, out float dune) {
  vec3 w = n + .15 * vec3(noise(n*4.+17.),noise(n*4.+31.),noise(n*4.+56.) );
  float plate = fbm(w*4.8+vec3(3.,12.,6.));
  float canyon = abs(w.y*.79 + w.x*.61 - .37 + .106*sin(w.z*12.3) + .10*(noise(w*12.)-.5));
  basin = exp(-canyon*20.) * smoothstep(-.22,.38,n.z) * smoothstep(-.32,.15,n.x);
  float tributaries = pow(1.-abs(2.*fbm(w*16.)-1.),5.);
  dune = .5+.5*sin(w.x*126.+w.y*51.+fbm(w*9.)*10.5);
  float terraces = (floor(plate*13.) + smoothstep(.14,.90,fract(plate*13.))) / 13.;
  float h = .69*terraces + .18*fbm(w*29.) - basin*(.16 + tributaries*.14);
  h += crater(n,vec3(-.24,.52,1.),.30);
  h += crater(n,vec3(.43,.69,.62),.18);
  h += crater(n,vec3(.62,-.53,.72),.12);
  h += crater(n,vec3(-.55,-.40,.70),.19);
  h += crater(n,vec3(.77,.13,.64),.075);
  return h + .013*dune*smoothstep(.18,.62,plate);
}
vec3 stars(vec2 px, vec2 p){
  vec3 color=vec3(.016,.027,.051);
  float dust = exp(-pow((p.y+.36*p.x-.16)*3.,2.)) * fbm(vec3(p*3.1,4.2));
  color+=dust*vec3(.050,.030,.060) + (.9-length(p)*.26)*vec3(.013,.014,.028);
  for(int layer=0;layer<2;layer++){
    float cell=19.+float(layer)*29.;
    vec2 grid=px/cell+vec2(2.1+float(layer)*6.3,7.8);
    vec2 coord=floor(grid);
    vec2 off=.15+.70*vec2(hash(vec3(coord, float(layer)+3.)),hash(vec3(coord,float(layer)+8.)));
    float random=hash(vec3(coord,float(layer)+28.));
    float d=length((fract(grid)-off)*cell);
    float bright=smoothstep(.79,.99,random);
    color += (exp(-d*d*.96)*(.33+bright*.64)+bright*exp(-d*1.5)*.28)
        * step(.27,random) * mix(vec3(.47,.56,.88),vec3(1.,.81,.63),random);
  }
  return color;
}
vec3 heatPalette(float v) {
  vec3 base=mix(vec3(.040,.073,.165), vec3(.41,.155,.30),smoothstep(0.,.46,v));
  base=mix(base,vec3(.93,.44,.245),smoothstep(.32,.77,v));
  return mix(base,vec3(.99,.86,.52),smoothstep(.70,1.,v));
}
void main() {
  vec2 scene=(gl_FragCoord.xy - .5*uSize)/min(uSize.x,uSize.y);
  vec2 p=(scene-vec2(0.,.005))/(.405*uView.z);
  float r=length(p), angle=.48+uView.w;
  vec3 sun=normalize(vec3(-sin(angle),.38,cos(angle)));
  vec3 color=stars(gl_FragCoord.xy,scene);
  float z=sqrt(max(0.,1.-min(r,1.)*min(r,1.)));
  vec3 normal=vec3(p,z);
  vec3 limbN=normalize(vec3(p,max(z,.025)));
  float litRim=smoothstep(-.4,.8,dot(limbN,sun));
  float air=exp(-max(r-1.,0.)*58.)*(.095+.53*litRim);
  color+=vec3(.68,.34,.149)*air;
  if(r<=1.005) {
    vec3 n=look(limbN);
    float basin=0.,dune=0.,nextB=0.,nextD=0.;
    float h=heightField(n,basin,dune);
    vec3 solar=look(sun);
    float ahead=heightField(normalize(n + solar*.012),nextB,nextD);
    float shade=clamp((h-ahead)*24.,-.54,.40);
    float illumination=dot(limbN,sun);
    float day=smoothstep(-.092,.21,illumination);
    float fine=noise(n*115.);
    float sand=clamp(.1+h*1.33+(.50-fine)*.09-basin*.22,0.,1.);
    vec3 surface=mix(vec3(.315,.147,.082), vec3(.965,.662,.420), smoothstep(.16,.86,sand));
    surface+=vec3(.05,.043,.028)*dune*(.5+fine);
    surface*= (vec3(.14,.17,.22)+vec3(.98,.89,.77)*day*clamp(.48+.52*illumination+shade,.15,1.2));
    surface+=vec3(.125,.060,.036)*smoothstep(-.11,.10,illumination)*(1.-smoothstep(.15,.60,illumination));
    vec3 dusty=vec3(.64,.36,.198)*(1.-smoothstep(0.,.52,z))*(.14+litRim*.69);
    vec3 body=surface+dusty*(.43+.43*fbm(n*29.+33.));
    if(uBand==1) {
      float alt=smoothstep(.16,.66,h);
      body=mix(vec3(.055,.150,.235),vec3(.36,.68,.70),smoothstep(.05,.52,alt));
      body=mix(body,vec3(.94,.76,.57),smoothstep(.37,.81,alt));
      body=mix(body,vec3(.66,.24,.17),smoothstep(.72,1.,alt));
      float line=1.-smoothstep(.035,.105,abs(fract(h*23.)-.50));
      body*=clamp(.92+shade*.55-line*.15,.40,1.13);
      body+=dusty*.29;
    } else if(uBand==2) {
      float exposure=max(illumination,0.);
      body=heatPalette(clamp(pow(exposure,.73)*(.88+.12*fine)+.075,0.,1.));
      body*=clamp(.85 + h*.21 + shade*.13,.64,1.13);
      body+=dusty*.13;
    }
    color=mix(body,color,smoothstep(.997,1.005,r));
  }
  frag=vec4(clamp(color,0.,1.),1.);
}`;

export function createPlanetRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL 2 unavailable');
  function buildShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }
  const program = gl.createProgram();
  let vs, fs;
  try {
    vs = buildShader(gl.VERTEX_SHADER, vertex);
    fs = buildShader(gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (err) {
    gl.deleteProgram(program);
    throw err;
  } finally {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
  }
  const size = gl.getUniformLocation(program, 'uSize');
  const view = gl.getUniformLocation(program, 'uView');
  const band = gl.getUniformLocation(program, 'uBand');
  const vao = gl.createVertexArray();
  let alive = true;
  return {
    draw(state) {
      if (!alive || gl.isContextLost()) return;
      const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
      if (!cssW || !cssH) return;
      const w = Math.min(1150, cssW), h = Math.min(875, cssH);
      const ratio = Math.min(w/cssW, h/cssH);
      const width = Math.max(1, Math.round(cssW * ratio)), height = Math.max(1, Math.round(cssH * ratio));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(size, width, height);
      gl.uniform4f(view, state.yaw, state.pitch, state.zoom, state.phase);
      gl.uniform1i(band, state.band);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      if (!alive) return;
      alive = false;
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
