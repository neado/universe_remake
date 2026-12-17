// Procedural celestial background, geometry shading and camera scatter.
// Linear additive terms in the sky are compressed to display space before output.
import * as T from 'three';
import { rng } from './survey.js';

export function noiseSheet() {
  const rand = rng(7701),
    data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < data.length; i++) data[i] = rand() * 256;
  const tex = new T.DataTexture(data, 256, 256, T.RGBAFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const field = `
  uniform sampler2D grains;
  float noise2(vec2 p) {
    vec2 a=floor(p), t=fract(p); t=t*t*(3.-2.*t);
    return texture2D(grains,(a+t+0.5)/256.).r;
  }
  float rockNoise(vec3 p){
    vec3 i=floor(p), t=fract(p);t=t*t*(3.-2.*t);
    vec2 z=vec2(37.,17.)/256.;
    vec2 tc=(i.xy+t.xy+.5)/256.+i.z*z;
    return mix(texture2D(grains,tc).r,texture2D(grains,tc+z).r,t.z);
  }
  float striations(vec3 p) {
    float f=0., w=.53;
    for(int i=0;i<5;i++){
      f+=w*rockNoise(p);
      p=2.07*p.yzx+vec3(15.,72.,28.);
      w*=.53;
    }
    return f;
  }
  float fbm(vec2 p){
    float f=0., amp=.54;
    for(int i=0;i<7;i++){
      f+=amp*noise2(p);
      p=mat2(1.63,-1.27,1.27,1.63)*p+vec2(72.,49.);
      amp*=.515;
    }
    return f;
  }
`;

export function sky(uniforms) {
  const geo = new T.SphereGeometry(200, 48, 32);
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:
      field +
      `
      varying vec3 ray;
      uniform vec3 solar;
      uniform float band;
      vec3 specks(vec2 p,float f) {
        vec2 id=floor(p), d=fract(p)-.5;
        vec4 r=texture2D(grains,(id+.5)/256.);
        d+=(r.xy-.5)*.55;
        float k=dot(d,d);
        float s=.018+.045*r.z*r.z;
        float spark=exp(-k/(s*s))+.06*exp(-k*22.);
        return mix(vec3(1.,.68,.43),vec3(.56,.78,1.),r.g)
          *spark*smoothstep(.82,1.,r.a)*(.23+r.z*r.z)*f;
      }
      void main(){
        vec3 v=normalize(ray);
        float az=atan(v.x,-v.z);
        // Taper noise near the spherical longitude seam and poles.
        float scale=min(1.-abs(v.y),3.141593-abs(az));
        vec2 p=vec2(az,asin(v.y));
        vec2 q=vec2(p.x,p.y-.34*sin(p.x*1.14));
        vec2 g=q+vec2(4.7,2.4);
        float warp=fbm(3.7*g);
        float cloud=fbm(vec2(5.,12.)*g+vec2(1.,2.7)*warp);
        float veil=fbm(33.*g+cloud*2.);
        float seam=q.y+.12*(warp-.48)+.055*(cloud-.55);
        float lane=exp(-abs(seam+.03)*8.);
        float cold=pow(max(0.,cloud+.29*veil-.21),3.);
        vec3 col=vec3(.003,.005,.014);
        col+=vec3(.07,.19,.39)*cold*(.3+4.1*lane);
        col+=vec3(.21,.065,.12)*pow(1.15-warp,3.)*(.18+lane);
        col+=vec3(.75,1.,1.15)*pow(max(0.,cloud+.3*veil-.23),5.)*lane;
        float dark=fbm(g*vec2(9.,25.)+warp*2.5);
        float shade=clamp(1.8*dark+.37*veil-.5,.02,1.);
        col*=mix(.15,1.,shade);
        col+=vec3(.37,.71,.96)*exp(-abs(seam)*41.)*dark*dark;
        col+=vec3(.18,.44,.52)*pow(cloud,2.)*exp(-abs(q.y)*17.);
        float d=abs(q.y+.02*warp+.003*veil);
        float filament=exp(-d*118.)+.4*exp(-d*39.);
        col+=vec3(.21,.5,.72)*filament*pow(veil+.14,2.);
        col+=vec3(.4,.25,.16)*exp(-abs(d-.013)*62.)*pow(veil+.34,5.);
        col+=vec3(.09,.19,.26)*pow(dark+.5,3.)*exp(-abs(q.y)*9.);
        col+=vec3(.7,.25,.09)*exp(-abs(q.y+.065-.13*cloud)*22.)*pow(1.-warp,3.);
        col+=specks(p*vec2(56.,56.),1.3)+specks(115.*p,.68)+specks(p*219.,.29);
        col+=.022*(texture2D(grains,gl_FragCoord.xy/256.).rgb-.5);
        col=mix(vec3(.002,.004,.013),col,smoothstep(0.,.2,scale));
        if(band==1.)col*=.52;
        gl_FragColor=vec4(1.-exp(-col*1.25),1.);
      }`,
  });
  const dome = new T.Mesh(geo, mat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  return dome;
}

// Projected glare is a lens effect rather than a luminous body in this sample.
export function glare(uniforms) {
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 plane;
      void main(){plane=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 plane;
      uniform vec3 sunScreen;
      uniform float aspect;
      uniform float band;
      void main(){
        vec2 p=(plane-sunScreen.xy)*vec2(aspect,1.);
        float d=length(p);
        float halo=.11/(.076+pow(d,1.8)*4.2)+.19*exp(-d*2.);
        float a=atan(p.y,p.x);
        float ray=pow(.5+.5*cos(7.*a+sin(3.*a)),26.)*exp(-d*5.)*.5;
        float spike=exp(-abs(p.y)*370.-abs(p.x)*2.9)*.6;
        float ghost=exp(-abs(length(plane*vec2(aspect,1.)+.37*sunScreen.xy*vec2(aspect,1.))-.31)*76.);
        vec3 c=(halo+ray+spike)*vec3(.31,.72,1.)+vec3(.044,.095,.13)*ghost;
        c+=vec3(1.,.96,.9)*2.4*exp(-d*d*124.);
        gl_FragColor=vec4(c*sunScreen.z*(band==1.?.22:1.),1.);
      }`,
  });
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  m.frustumCulled = false;
  m.renderOrder = 8;
  return m;
}

export function rockMaterial(uniforms, detail, flight = false) {
  return new T.ShaderMaterial({
    uniforms,
    defines: { ...(detail ? { DETAIL_ICE: 1 } : {}), ...(flight ? { FLIGHT_ICE: 1 } : {}) },
    vertexShader: `
      varying vec3 w,n,local;
      varying vec2 info;
      attribute vec2 strata;
      attribute float visibility;
      varying float throughput;
      void main(){
        local=position;
        w=position; n=normal;
        #ifdef USE_INSTANCING
          n=mat3(instanceMatrix)*normal;
          w=(instanceMatrix*vec4(position,1.)).xyz;
        #endif
        n=mat3(modelMatrix)*n; w=(modelMatrix*vec4(w,1.)).xyz;
        throughput=visibility;
        info=strata;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:
      field +
      `
      varying vec3 w,n,local;
      varying vec2 info;
      uniform float band;
      #ifdef FLIGHT_ICE
        uniform vec3 starPosition;
      #else
        uniform vec3 solar;
      #endif
      varying float throughput;
      void main(){
        #ifdef FLIGHT_ICE
          vec3 solar=normalize(starPosition-w);
        #endif
        vec3 eye=normalize(cameraPosition-w);
        vec3 N=normalize(n);
        vec3 F=normalize(cross(dFdx(w),dFdy(w)));
        vec3 H=normalize(eye+solar);
        float ice=info.x, occ=info.y;
        float chip=.56, rock=.48, fissure=.0, glitter=.0;
        #ifdef DETAIL_ICE
          vec3 uv=local*vec3(11.,14.,12.);
          float shelf=striations(uv*.43);
          vec3 wr=vec3(shelf,rockNoise(uv*.61+4.),rockNoise(uv*.53+7.))*1.5;
          rock=striations(uv+wr*.87);
          chip=striations(4.1*uv+wr);
          float h=abs(rockNoise(uv*.61+wr*.24)-.49);
          fissure=1.-smoothstep(.002,.03,h);
          ice=smoothstep(.27,.88,ice+1.42*rock-.67+.69*(shelf-.5));
          float layer=abs(fract(local.y*16.+rock*1.5+local.x*6.)-.5);
          float grain=rockNoise(uv*19.);
          glitter=pow(grain,14.);
          float relief=chip+.46*rock+.07*grain-.18*fissure+.14*layer;
          vec3 u=dFdx(w),v=dFdy(w);
          vec3 offset=cross(v,F)*dFdx(relief)+cross(F,u)*dFdy(relief);
          float coeff=clamp(length(cross(u,v)),.0000001,1.);
          #ifdef FLIGHT_ICE
            // The native boulders are modelled at 10–30 world units of radius.
            N=normalize(mix(N,F,.45)-.115*offset/coeff);
          #else
            N=normalize(mix(N,F,.45)-.009*offset/coeff);
          #endif
          occ*=mix(.06,1.11,smoothstep(.11,.83,rock+.34*chip-.18));
        #else
          vec3 uv=local*14.;
          rock=rockNoise(uv);
          chip=rockNoise(uv*2.9);
          ice=smoothstep(.24,.86,ice+.92*rock-.51);
          N=normalize(mix(N,F,.68)+.21*(vec3(rock,chip,rockNoise(uv*.45))-.5));
          occ*=.46+.71*chip;
        #endif
        float d=length(w-cameraPosition);
        float rim=pow(1.-max(dot(N,eye),.0),2.);
        float lit=max(0.,dot(N,solar))*throughput;
        float back=max(.0,dot(N,vec3(-.56,.62,.54)));
        float fire=pow(max(0.,dot(N,normalize(vec3(-.18,-.85,.36)))),3.);
        float sub=throughput*ice*ice*(.19+.53*rim)*(.39+max(0.,dot(F,solar)));
        vec3 stone=mix(vec3(.31,.25,.2),vec3(.62,.59,.55),rock);
        vec3 frost=mix(vec3(.22,.49,.64),vec3(.87,1.,1.1),chip);
        vec3 color=mix(stone,frost,ice);
        float shadow=max(0.,dot(normalize(n),solar));
        vec3 light=vec3(.905,1.15,1.52)*sqrt(lit)*(.34+1.35*shadow);
        light+=back*vec3(.19,.24,.37)+fire*vec3(.29,.12,.049);
        light+=vec3(.02,.024,.045);
        vec3 c=color*light*occ*(1.-.86*fissure);
        c+=vec3(.08,.85,.98)*sub*(.2+occ);
        c+=throughput*ice*pow(max(0.,dot(N,H)),27.)*vec3(.85,1.,1.)*2.;
        c+=rim*vec3(.24,.58,.83)*(.14+.94*lit)+glitter*(.16+lit);
        if(band==1.) c=mix(vec3(.89,.31,.09),vec3(.02,1.35,1.05),smoothstep(.46,.62,ice))
          *(.18+.55*occ+.65*lit)*(.37+.85*chip);
        #ifdef FLIGHT_ICE
          // Keep the depth of the native scene. No screen-space backdrop.
          float fog=smoothstep(142.,560.,d);
          c=mix(c,vec3(.016,.04,.085),.48*fog);
          gl_FragColor=vec4(max(vec3(0.),c),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        #else
          float fog=smoothstep(12.,85.,d);
          c=mix(c,vec3(.079,.151,.217),.72*fog);
          gl_FragColor=vec4(1.-exp(-c*1.43),1.);
        #endif
      }`,
  });
}
