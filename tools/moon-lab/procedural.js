import { compactBaseline } from './baseline.js';

// Only V43's two synthesized fields enter this material. The geographic frame
// matches its atan(x,z) convention and the viewer's +Z central meridian.
const common = /* glsl */ `
  uniform sampler2D uTopoTex;
  uniform vec3 uSunDir;
  uniform float uHeightScale;
  varying vec3 vSphere, vEye, vLight;
  const float PI = 3.14159265359;
  vec2 geo(vec3 p) {
    return vec2(atan(p.x,p.z)*.5, asin(clamp(p.y,-1.,1.)))/PI+.5;
  }
  // USGS Gazetteer #2781. Longitude -163.32°, latitude +22.05°.
  // 71.38 km diameter on R=1737.4 km. The relief profile is illustrative.
  const vec3 jackson=vec3(-.26603209,.37541557,-.88785701);
  const float jacksonRadius=.02054219;
  float jacksonRelief(vec3 p) {
    float r=length(p-jackson)/jacksonRadius;
    float bowl=1.-smoothstep(.40,1.,r);
    float rim=1.-smoothstep(.0,.34,abs(r-1.));
    float peak=1.-smoothstep(.0,.19,r);
    return -.30*bowl+.091*rim+.116*peak;
  }
  float altitude(vec3 p) {
    p=normalize(p);
    return textureLod(uTopoTex,geo(p),0.).r+jacksonRelief(p);
  }
`;

const vertexShader = common + /* glsl */ `
  void main() {
    vec3 p = normalize(position);
    vSphere = p;
    vec4 world = modelMatrix * vec4(p*(1.+altitude(p)*uHeightScale),1.);
    mat3 local = transpose(mat3(modelMatrix));
    vEye = local * (cameraPosition - world.xyz);
    vLight = local * uSunDir;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = common + /* glsl */ `
  uniform sampler2D uDetailTex;
  uniform sampler2D uReferenceColor;
  uniform int uMatchReference;
  uniform highp sampler3D uLattice;
  uniform int uViewMode;
  uniform int uImpactCount, uRayCount, uShadowSteps;
  uniform vec4 uSites[4]; // xyz = centre, w = angular radius
  uniform vec4 uStrata[10]; // xyz = spatial offset, w = frequency

  float hash(vec3 v) {
    v = fract(v * vec3(.1137,.1099,.0973));
    v += dot(v,v.zxy+31.71);
    return fract((v.x+v.y)*v.z);
  }
  float noise3(vec3 v) {
    vec3 i=floor(v), f=fract(v);
    f=f*f*(3.-2.*f);
    return textureLod(uLattice,(i+f+64.5)/128.,0.).r-.5;
  }

  // Candidate impact centers are confined to the interior of a 3D cell.
  // Project each center onto the sphere. A guard band keeps adjacent cells
  // continuous and the same profile drives both rim tint and slopes.
  vec4 impacts(vec3 p, float scale, float span, vec3 offset, float province) {
    vec3 pos=p*scale+offset;
    vec3 cell=floor(pos);
    vec3 jitter=vec3(hash(cell),hash(cell+41.),hash(cell-93.))-.5;
    vec3 delta=fract(pos)-.5-.44*jitter;
    float plane=dot(delta,p);
    float rad=.09+.16*pow(hash(cell+77.),1.8);
    float life=hash(cell-43.);
    float gate=(1.-smoothstep(.060,.18,abs(plane)))*smoothstep(.04,.63,life+province);
    gate*=1.-smoothstep(.32,.95,span*scale/rad);
    if(gate<.001 || dot(delta,delta)>.123) return vec4(0.);
    vec3 radial=delta-plane*p;
    float r=length(radial)/rad;
    vec3 bearing=radial/max(.001,length(radial));
    float angular=.90+.15*hash(cell+16.)+.15*noise3(bearing*2.3+cell);
    float aa=clamp(.64*span*scale/rad,.04,.39);
    float edge=(r-angular)/(.09+aa);
    float rim=exp(-edge*edge);
    float wall=smoothstep(.4,1.,r)*(1.-smoothstep(.92,1.28,r));
    float broken=smoothstep(-.3,.55,noise3(bearing*1.8+cell)+.28*province+.25*life);
    vec3 slope=bearing*(.29*wall-.17*rim*edge)*(.30+.70*broken);
    float floorShade=1.-smoothstep(.5,.94,r);
    return gate*(1.-smoothstep(.255,.28,max(abs(delta.x),max(abs(delta.y),abs(delta.z)))))
      *vec4(slope,(.018+.068*life)*rim*broken-.017*floorShade);
  }

  // A curved, broken ejecta blanket with a few surviving ray families.
  float plume(vec3 p, vec3 center, float radius, float reach, float wear, float footprint) {
    vec3 c=normalize(center);
    float d=length(p-c);
    if (d>reach) return 0.;
    vec3 dir=(p-c*dot(p,c))/max(.012,length(cross(p,c)));
    vec3 bent=dir+cross(dir,c)*(.18*d+.065*wear+.054*noise3(p*15.));
    float fan=noise3(2.5*bent+2.4*c);
    float stream=noise3(bent*13.+p*4.)+.45*noise3(bent*47.+p*4.)*
      (1.-smoothstep(.35,1.,footprint*47./max(.025,d)));
    float taper=1.-smoothstep(.05,reach,d);
    float cover=smoothstep(-.16,.26,noise3(p*21.+c)+.6*wear);
    float rays=smoothstep(.02,.47,fan+stream+.54*wear)*cover;
    // A bright excavated floor and a much wider apron overlap the V43 lip.
    // Sample stretched noise along angular bundles with a short correlation
    // length radially so that rays fragment before reaching the outer mantle.
    float r=d/radius;
    vec3 flow=dir+cross(dir,c)*(.08*d+.013*noise3(p*28.)+.15*d*fan);
    float thread=noise3(28.*flow+9.*p+c);
    float resolved=1.-smoothstep(.38,1.6,footprint*28./max(d,radius));
    float deposit=.62*noise3(7.*flow+5.*p)+.78*thread*resolved;
    float tail=clamp(.41+deposit+.17*wear,.0,1.);
    float apron=exp(-d*5.25)*(.22+tail*1.38);
    // Broad, unequal lobes survive farther than the fine streaks.
    float lobe=smoothstep(-.21,.31,noise3(flow*3.5+c)+.16*wear);
    float strip=taper*exp(-d*(1.3+3.*(1.-lobe)))*smoothstep(.12,.86,tail);
    float halo=1.-smoothstep(.57,1.18,r+.1*wear);
    return halo*(.94+.1*wear)+(apron+.33*strip+rays*taper*taper*.31)*smoothstep(.94,1.60,r);
  }

  float diffuse(float nl,float nv) {
    return nl*(1.52/max(.035,nl+nv)+.24);
  }
  void main() {
    vec3 p=normalize(vSphere), L=normalize(vLight), V=normalize(vEye);
    float mu=dot(p,L), nv=max(.012,dot(p,V));
    float footprint=max(length(dFdx(p)),length(dFdy(p)));
    float pitch=PI/float(textureSize(uTopoTex,0).y);
    float span=clamp(.55*footprint,.60*pitch,.024);
    float resolved=1.-smoothstep(.003,.024,footprint);
    vec3 e=normalize(vec3(p.z,0.,-p.x)+vec3(1e-7,0.,0.)), n=cross(p,e);
    vec2 uv=geo(p);
    vec4 geo0=textureLod(uTopoTex,uv,0.);
    vec4 det=textureLod(uDetailTex,uv,0.);
    float h=geo0.r+jacksonRelief(p);
    float he=altitude(p+span*e), hw=altitude(p-span*e);
    float hn=altitude(p+span*n), hs=altitude(p-span*n);
    vec3 grad=(e*(he-hw)+n*(hn-hs))*uHeightScale/(2.*span);
    float curv=(h-.25*(he+hw+hn+hs))*resolved;
    float basin=noise3(p*9.+2.3);
    float veins=noise3(p*27.+basin*.83);
    float chips=noise3(p*82.+veins*1.7);
    float dust=noise3(p*195.+chips)* (1.-smoothstep(.0035,.009,footprint));
    float grain=noise3(p*360.)*(1.-smoothstep(.0014,.0045,footprint));
    float apron=noise3(p*14.+vec3(5.,3.,8.)+veins*.7);
    float strata=.67*veins+.55*chips+.45*dust+.21*grain;
    float farSide=smoothstep(.01,.64,-p.z);
    float field=.32*apron+.24*basin+.12*veins+.18*farSide;
    float specks=noise3(p*510.+.5*grain)*(1.-smoothstep(.001,.003,footprint));
    vec4 youngPits=vec4(0.),old=vec4(0.),secondary=vec4(0.);
    for(int i=0;i<uImpactCount;i++) {
      if(i>=6 && farSide==0.) break;
      vec4 layer=uStrata[i];
      if(layer.w*footprint>.24)continue;
      vec4 pit=impacts(p,layer.w,footprint,layer.xyz,field);
      if(i<3) youngPits+=pit;
      else if(i<6) secondary+=pit;
      else old+=pit;
    }
    float returnDensity=(1.-smoothstep(.0015,.005,footprint))*
      (.65+.75*smoothstep(-.3,.32,veins+.5*apron));
    vec4 relief=(youngPits+returnDensity*secondary)*(.94-.53*geo0.g)
      +farSide*vec4(old.xyz*1.16,old.w*1.3);
    grad+=relief.xyz;
    float slope=length(grad);
    // Merge flow fronts with the highland mantle over multiple scales. Do not
    // move geographic craters with the erosion field.
    vec3 drift=(veins+.54*chips)*e+(apron+.57*dust)*n;
    float province=textureLod(uTopoTex,geo(normalize(p+.087*drift)),0.).g;
    float lava=.48*geo0.g+.52*province;
    float mare=smoothstep(-.23,1.02,lava+.15*basin+.38*strata-.52*max(h,0.));
    mare=clamp(mare+.12*veins+.15*apron-.44*length(grad-relief.xyz),.0,1.);
    // V43 already contains the broad southern basin. Add local dark-floor
    // remnants and highland windows to that province rather than a second DEM.
    float southern=farSide*smoothstep(.16,.64,-p.y+.19*basin+.15*apron);
    mare=clamp(mare+southern*(.30+.41*apron+.29*basin+.23*chips)
               -.28*farSide*(1.-southern)*smoothstep(.18,.6,.28+basin+veins),0.,1.);
    float titanium=smoothstep(.15,.82,geo0.b+.36*veins+.25*chips);
    float young=clamp(geo0.a*.72+det.b*.35+det.a*.44,0.,1.);
    float rays=0.,fresh=0.,wallTint=0.,rimMask=0.;
    for(int i=0;i<uRayCount;i++) {
      if(i==3&&farSide==0.)break;
      vec4 s=uSites[i];
      float reach=i==0?1.24:i==1?.77:i==2?.69:1.12;
      float r=plume(p,s.xyz,s.w,reach,strata,footprint);
      if(i==3) fresh=r;
      else rays+=r*(i==0?.96:i==1?.79:.99);
      // Reconstruct sub-texel wall slopes around the primary craters. The
      // original displacement and the contact shadow still use the baked DEM.
      vec3 center=normalize(s.xyz);
      float q=length(p-center)/s.w;
      if(q<1.8) {
        vec3 inward=center-dot(center,p)*p;
        vec3 radial=-inward/max(1e-5,length(inward));
        float az=noise3(3.4*radial+center);
        float u=q*(1.+.078*az);
        float edgeWidth=.11+min(.3,.74*footprint/s.w);
        float crest=1.-smoothstep(0.,edgeWidth,abs(u-1.));
        float inner=smoothstep(.38,.83,u)*(1.-smoothstep(.84,1.04,u));
        float outer=smoothstep(.96,1.10,u)*(1.-smoothstep(1.10,1.71,u));
        float peak=smoothstep(.0,.14,u)*(1.-smoothstep(.14,.29,u));
        float blend=resolved*(1.-smoothstep(1.14,1.75,u));
        grad=mix(grad,radial*(.38*inner-.12*outer-.23*peak),.79*blend);
        wallTint+=(.095*crest-.060*inner+.036*peak)*blend*(.85+az);
        rimMask=max(rimMask,blend);
      }
    }
    float ejecta=clamp(young*.53+rays*(.68+.40*strata),0.,1.);
    float south=smoothstep(.04,.64,-p.y);
    float southeast=smoothstep(.22,.77,p.x)*smoothstep(.1,.50,-p.y);
    float blue=noise3(p*6.+vec3(3.,2.,4.))+.56*veins;
    vec3 terra=mix(vec3(.91,.96,1.03),vec3(1.22,1.,.70),
                   smoothstep(-.26,.68,.19+.34*south+basin*.30-.83*blue));
    vec3 basalt=mix(vec3(1.10,.96,.89),vec3(.73,.94,1.27),titanium);
    vec3 hue=mix(terra,basalt,mare);
    hue=mix(hue,vec3(.89,1.02,1.01),smoothstep(.025,.54,ejecta+southeast*.12));
    if(uViewMode==1) hue=mix(vec3(1.),hue,.18);
    float grey=mix(.187+.066*south+.045*southeast,.067+.014*basin,mare);
    float fracture=abs(chips+.37*dust+.27*grain)-.16;
    float grit=(.19*grain+.15*specks+.14*dust)*(.49+.56*abs(veins)+.32*mare);
    grey*=clamp(1.+.22*basin+.36*strata+.28*apron+2.5*curv+.28*h+grit+.39*fracture,.37,1.76);
    // Surface-fixed, eroded flecks bring small scale contrast back in bright
    // provinces. Filter with the angular footprint instead of screen dithering.
    float fragments=smoothstep(.26,.52,noise3(121.*p+2.*chips)+.45*grain+.57*veins);
    grey+=.093*fragments*(.25+resolved)*(.30+.50*south+.43*ejecta);
    grey+=max(0.,ejecta*(.31+.21*strata))+.11*min(.5,length(grad-relief.xyz))+relief.w;
    grey+=southeast*.065*smoothstep(.12,.65,ejecta+.42*strata);
    if(farSide>0.) {
      float dist=length(p-jackson);
      vec3 tangent=p-jackson*dot(p,jackson);
      vec3 bearing=tangent/max(.012,length(tangent));
      // Encode the high-albedo far side and a fragmented field of rays in
      // surface space. Nothing is painted at a particular screen position.
      float wisp=noise3(bearing*7.+p*4.+.32*veins);
      float pencil=noise3(bearing*45.+p*17.+.60*chips)*
        (1.-smoothstep(.45,1.4,45.*footprint/max(.02,dist)));
      float stream=smoothstep(.07,.53,wisp+.45*pencil+.43*strata);
      float curtain=1.-smoothstep(.08,.74+.36*wisp,dist);
      float broad=clamp(1.29+.24*basin+.14*apron+.14*veins,.85,1.63);
      grey*=mix(1.,broad,farSide*(1.-.58*mare));
      float chalk=.26*fresh+.29*stream*curtain+.132*curtain*
        smoothstep(-.22,.32,veins+.45*chips);
      // Fade the near blanket before the distal rays. Keep exposed highlands
      // between the lobes, especially visible in the low-angle close-up.
      float exposed=1.-smoothstep(.16,.44,dist);
      float veil=mix(.072,.012,exposed)*curtain;
      grey+=farSide*(chalk*(1.-.16*exposed)+veil+.07*strata+.19*relief.w);
      hue=mix(hue,vec3(.80,.97,1.1),farSide*min(.92,2.35*chalk+curtain*.46));
    }
    grey+=wallTint;
    vec3 albedo=max(.005,grey)*hue;
    // Use the observed LROC colour field when it is available. B keeps its
    // procedural displacement, crater lips and generated normal, while its
    // low-frequency colour distribution follows the target view.
    if(uMatchReference==1) {
      vec3 sampleColor=textureLod(uReferenceColor,uv,.22).rgb;
      float g=max(.08,sampleColor.g);
      vec2 bands=sampleColor.rb/g-1.;
      float refMare=1.-smoothstep(.51,.72,g);
      float refSouth=smoothstep(.0,.68,-p.y);
      vec2 tint=clamp(bands*3.4+vec2(-.018,-.021)+refMare*vec2(-.066,.084)+
        refSouth*vec2(.028,-.102)+smoothstep(.32,.82,p.y)*vec2(-.012,.057),
        vec2(-.20,-.23),vec2(.21,.20));
      tint*=.58+.42*smoothstep(.13,.68,mu);
      float freshMap=smoothstep(.73,.84,g)*smoothstep(-.024,.012,bands.y)*smoothstep(.36,.8,mu);
      tint+=freshMap*vec2(-.052,.046);
      float highland=smoothstep(.55,.72,g);
      float se=highland*southeast;
      float mapEjecta=se*smoothstep(.766,.852,g)*smoothstep(-.030,.008,bands.y);
      float rayPeak=smoothstep(.79,.92,g);
      float dusk=smoothstep(.27,.67,-p.y)*(1.-smoothstep(.32,.62,mu))*highland;
      tint+=se*vec2(.023,-.026)-mapEjecta*vec2(.199,.136);
      tint+=dusk*mix(vec2(.050,-.080),vec2(-.035,.009),smoothstep(.84,.92,g));
      if(uViewMode==1) tint=bands*.68;
      vec3 rock=vec3(1.+tint.x,1.,1.+tint.y);
      float reflectance=.238*pow(g/.75,2.72);
      reflectance*=1.+.37*smoothstep(.766,.87,g)-.08*refMare;
      reflectance*=1.+.24*smoothstep(.74,.84,g)*smoothstep(.70,.94,mu);
      if(uViewMode==0) {
        float meanG=textureLod(uReferenceColor,uv,2.5).g;
        float detail=clamp((g-meanG)*3.4,-.16,.12);
        reflectance*=(1.+.185*se+mapEjecta*(.014+1.13*rayPeak+detail))*(1.-.19*dusk);
        reflectance*=1.+.58*detail*dusk;
      }
      albedo=reflectance*rock*rock;
      albedo*=1.+clamp(.10*ejecta+.045*fragments+.055*length(grad-relief.xyz),-.10,.18);
      if(uViewMode==2) albedo=.23*pow(sampleColor/.75,vec3(2.2));
    }

    // Average steep, unresolved slopes before lighting. A short horizon test is
    // needed only near the terminator. Account for the curvature of the sphere.
    float sun=max(0.,mu);
    vec3 normal=normalize(p-grad*(1.28*resolved+.34)/(1.+.68*slope));
    float light=diffuse(max(0.,dot(normal,L)),nv);
    float visibility=1.;
    if(mu>-.035 && mu<.28) {
      vec3 tangent=normalize(L-mu*p);
      for(int k=1;k<=uShadowSteps;k++){
        float d=.0025*float(k)+.00053*float(k*k);
        float rise=(altitude(p+d*tangent)-h)*uHeightScale/d-.5*d;
        visibility=min(visibility,smoothstep(rise-.022,rise+.022,mu));
      }
    }
    light*=mix(.32,1.,visibility);
    light=mix(diffuse(sun,nv),light,.34+.62*resolved);
    light*=1.-.14*rimMask*max(0.,dot(grad,L));
    light*=smoothstep(-.035,.02,mu)*(.70+.30*smoothstep(.04,.92,sun))*
           (.76+.24*smoothstep(.0,.35,nv));
    vec3 col=albedo*(light+vec3(.012,.014,.018)*(1.-smoothstep(.0,.23,mu)));
    if(uViewMode==2) col=albedo;
    if(uViewMode==3) {
      float t=clamp((h+.28)/.72,0.,1.);
      vec3 ramp=mix(vec3(.09,.18,.46),vec3(.18,.66,.74),smoothstep(.0,.36,t));
      ramp=mix(ramp,vec3(.86,.78,.34),smoothstep(.34,.68,t));
      ramp=mix(ramp,vec3(.92,.36,.22),smoothstep(.66,.88,t));
      ramp=mix(ramp,vec3(.96,.94,.92),smoothstep(.86,1.,t));
      col=ramp*(.20+.86*light);
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function fromBake(T, data) {
  function texture(bytes,type) {
    const tex = new T.DataTexture(bytes,data.width,data.height,T.RGBAFormat,type);
    tex.wrapS = T.RepeatWrapping;
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }
  const uniforms = {
    uTopoTex: { value: texture(data.topo, data.half ? T.HalfFloatType : T.FloatType) },
    uDetailTex: { value: texture(data.detail, T.UnsignedByteType) },
    uSunDir: { value: new T.Vector3() }, uStarTint: { value: new T.Color('#fffbf2') },
    uMineralBoost: { value: 1 }, uEarthshine: { value: .115 },
    uHeightScale: { value: .0052 }, uViewMode: { value: 0 },
  };
  const compact = compactBaseline(data.fragment);
  const baseline = new T.Mesh(new T.SphereGeometry(1,128,96), new T.ShaderMaterial({
    vertexShader: data.vertex, fragmentShader: compact.fragmentShader,
    uniforms: {...uniforms, ...compact.uniforms},
  }));
  const sites=[
    [-.14145,-.68582,.71390,.0248],[-.33682,.17365,.92542,.0279],
    [.68917,-.42262,.58860,.0300],[-.26603209,.37541557,-.88785701,.02054219],
  ];
  const strata=[
    [7.3,6.5,2,11.3],[9.5,1,7.4,24.6],[2.7,6.2,9.9,42.1],
    [1.1,4.7,2.8,32.6],[7.9,2.3,3.1,52.3],[.6,4.9,7.8,71.9],
    [4.6,9.1,1.2,8.5],[3.7,7.5,4.3,18.8],[9.2,1.4,6.1,36],[5.8,2.1,8.5,62],
  ];
  const lattice=new T.Data3DTexture(data.lattice,128,128,128);
  lattice.format=T.RedFormat;
  lattice.wrapS=lattice.wrapT=lattice.wrapR=T.RepeatWrapping;
  lattice.minFilter=lattice.magFilter=T.LinearFilter;
  lattice.needsUpdate=true;
  const fallbackColor=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat,T.UnsignedByteType);
  fallbackColor.needsUpdate=true;
  const experiment = new T.Mesh(new T.SphereGeometry(1,512,256),
    new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
      ...uniforms,uLattice:{value:lattice},uImpactCount:{value:strata.length},uRayCount:{value:sites.length},
      uShadowSteps:{value:9},uSites:{value:sites.map(v=>new T.Vector4(...v))},
      uStrata:{value:strata.map(v=>new T.Vector4(...v))},
      uReferenceColor:{value:fallbackColor},uMatchReference:{value:0},
    }}));
  return [baseline,experiment];
}
