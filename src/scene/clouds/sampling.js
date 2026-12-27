export const provinceGLSL = /* glsl */ `
// World-coordinate noise for orbital scales. Mip filters alone cannot hide
// repetition when a single tile covers only a few kilometres of a continent.
float province(vec2 p) {
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);
}
`;

export const shellGLSL = /* glsl */ `
// A view ray intersects the spherical layer even if its elevation is zero.
// Rationalise the smaller root so metre-scale heights survive at Earth radius.
vec2 cloudInterval(float B,float bottom,float top,float limit) {
  float outer=(top-h)*(2.*R+top+h);
  float inner=(bottom-h)*(2.*R+bottom+h);
  if(B*B+outer<=0. || (outer<0. && B>=0.)) return vec2(0.);
  float a=sqrt(max(0.,B*B+outer));
  float b=sqrt(max(0.,B*B+inner));
  float t0=0.;
  float t1=B>0. ? outer/max(.001,B+a) : a-B;
  if(h>top) t0=-outer/max(.001,a-B);
  if(h<bottom) t0=B>0. ? inner/max(.001,B+b) : b-B;
  else if(B<0. && B*B+inner>=0.) t1=-inner/max(.001,b-B);
  return vec2(t0,min(t1,limit));
}
vec3 cloudPoint(vec3 v,float t) {
  return vec3(v.x*t,R+h+v.y*t,v.z*t);
}
// Ray steps and early exits differ across pixels. Pick the relief mip from
// the projected footprint rather than derivatives inside a divergent march.
float cloudNoise(vec2 uv,float footprint,float period) {
  float texels=footprint*float(textureSize(rock,0).x)/period;
  return textureLod(rock,uv,log2(max(1.,texels))).r;
}
`;

export const lightingGLSL = /* glsl */ `
// Diffuse skylight remains in deep shadow and fades at night.
vec3 cloudLight(float elevation,float toward,float depth,float level) {
  float day=smoothstep(-.105,.075,elevation);
  float noon=smoothstep(.012,.36,elevation);
  // Diffuse light from neighbouring lobes reaches the shaded slopes.
  vec3 sky=mix(vec3(.31,.443,.641),vec3(.695,.792,.908),level);
  sky=mix(vec3(.415,.335,.49),sky,noon);
  vec3 beam=mix(vec3(1.,.43,.155),vec3(1.,.993,.967),noon);
  float scatter=exp(-(.96-.16*noon)*depth);
  float forward=pow(sat(toward),12.);
  vec3 c=sky*(.96+.035*level)+beam*(.78+.11*forward-.296*level)*scatter;
  // Preserve white, sunlit water droplets without clipping the whole top.
  vec3 shoulder=max(c-.85,vec3(0.));
  c=min(c,vec3(.85))+.153*(1.-exp(-shoulder*7.8));
  return mix(vec3(.031,.047,.094)*(.72+level*.36),c,day);
}
// Adjacent rays share radial boundaries. Clip both end cells, so that
// crossing a boundary only removes a cell whose optical depth tends to zero.
// Stretch only the far fifth for grazing chords. Moving the far end of a
// ray must not drag the foreground samples across a nearby bank.
vec4 radialGrid(vec2 segment,float focus,float spacing,float maxSamples) {
  vec2 bounds=log(1.+segment/focus);
  float span=bounds.y-bounds.x;
  float count=maxSamples-1.;
  float extra=max(0.,span-spacing*count);
  return vec4((floor(bounds.x/spacing)+1.)*spacing,spacing,extra,5./count);
}
float radialBoundary(vec4 grid,float focus,int i) {
  float tail=max(0.,float(i)*grid.w-4.);
  return focus*(exp(grid.x+float(i)*grid.y+grid.z*tail*tail)-1.);
}
float deckVisibility(float t,float altitude) {
  return exp(-t*.000020*exp(-altitude/9200.));
}
`;
