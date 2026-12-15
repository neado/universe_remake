import { saturnBandGLSL } from './saturn-main-rings.js';

export const rings = /* glsl */ `
  ${saturnBandGLSL}
  float sphere(vec3 ro, vec3 ray, float r) {
    float b = dot(ro, ray);
    float d = b*b - dot(ro, ro) + r*r;
    if (d < 0. || b > 0.) return 1e4;
    return -b-sqrt(d);
  }
  // Fade each octave to its mean as the projected pixel spans its cells.
  // A smooth roll-off keeps resolved texture without a hard LOD transition.
  float ringNoise(float r, float frequency, float row, float blur) {
    float cells = blur*frequency;
    return .5 + (noise(vec2(r*frequency,row))-.5)/(1.+cells*cells);
  }
  // Ice density sampled by orbital radius. The same gaps also cut the ring shadow.
  float ice(float r, float blur) {
    float edge = max(.0015,blur);
    float d = .12*saturnBand(r,1.122,1.244,edge)
            + .35*saturnBand(r,1.246,1.526,edge)
            + .98*saturnBand(r,1.53,1.949,edge)
            + .17*saturnBand(r,1.95,2.022,edge)
            + .76*saturnBand(r,2.024,2.275,edge)
            + .62*saturnBand(r,2.33,2.339,edge)
            + .08*saturnBand(r,2.38,2.412,edge);
    d *= 1.-.96*saturnBand(r,2.207,2.22,edge)-.62*saturnBand(r,1.457,1.49,edge)-.7*saturnBand(r,1.975,1.994,edge);
    d *= .69 + .36*ringNoise(r,41.,2.,blur) + .19*ringNoise(r,118.,7.,blur);
    float hair = .64*ringNoise(r,520.,1.,blur)+.36*ringNoise(r,256.,2.,blur);
    return d*(.61+.77*hair);
  }
  vec3 clouds(vec3 n) {
    vec2 uv = vec2(atan(n.z,n.x)*.8 + seconds*.005,asin(clamp(n.y,-1.,1.)));
    float curl = fbm(uv*vec2(4.3,24.));
    uv.x += .018*sin(uv.y*82.+curl*2.) + curl*.046;
    float detail = fbm(uv*vec2(26.,134.));
    float y = uv.y + (curl-.5)*.036 + (detail-.5)*.009;
    float bands = fbm(vec2(y*13.6,18.7));
    float stripe = noise(vec2(y*56.,13.));
    float fine = noise(vec2(y*217.,17.));
    float t = .58*bands+.28*stripe+.14*fine+.23*(detail-.5);
    vec3 pole = mix(vec3(.25,.38,.46),vec3(.62,.77,.81),t);
    vec3 cream = mix(vec3(.53,.34,.22),vec3(1.16,1.05,.84),smoothstep(.20,.78,t));
    float belt = abs(y) + .11*(.5-bands);
    vec3 color = mix(cream,pole,smoothstep(.36,.97,belt));
    color += vec3(.12,.13,.11)*exp(-sq(y*4.));
    color *= .90 + .16*detail + .055*fine;
    return color;
  }

  vec3 saturn(vec2 p, vec3 skyColor) {
    float tilt = .345;
    vec2 local = turn(-tilt)*p;
    float sn = sin(longitude), cs = cos(longitude);
    vec3 eye = vec3(sn*cos(latitude),sin(latitude),cs*cos(latitude));
    vec3 right = vec3(cs,0.,-sn);
    vec3 up = cross(eye,right);
    float distanceToPlanet = mix(6.48,3.22,approach);
    vec3 ro = eye*distanceToPlanet;
    vec3 ray = normalize(local.x*right + local.y*up - 1.74*eye);
    vec3 sun = normalize(vec3(-.84,.49,-.25));
    vec3 color = skyColor;
    vec2 lightPos = turn(tilt)*vec2(dot(right,sun),dot(up,sun))*.72;
    color += flare(p-lightPos,vec3(1.,.69,.37),.77);
    // An oblate planet, projected rings, and two cratered moons share a depth test.
    vec3 scale = vec3(1.,1.091,1.);
    vec3 o = ro*scale;
    vec3 rd = normalize(ray*scale);
    float body = sphere(o,rd,1.);
    float edge = length(cross(o,rd))-1.;
    float approachLight = sat(dot(normalize(o-rd*dot(o,rd)),sun)*.8+.46);
    vec3 rim = mix(vec3(.10,.39,.86),vec3(.97,.91,.72),approachLight);
    color += rim*(.09*exp(-abs(edge)*7.)+.46*exp(-abs(edge)*94.))*(.24+approachLight);
    float depth = body/length(ray*scale);
    if(body < 100.) {
      vec3 position = ro + ray*depth;
      vec3 n = normalize(position*scale*scale);
      float day = dot(n,sun);
      float incidence = sat(dot(n,-ray));
      float lit = pow(sat(day+.095),.50)*smoothstep(-.105,.13,day);
      float plane = -position.y/sun.y;
      float r = length(position.xz + plane*sun.xz);
      float shadow = plane>0. ? .86*sat(ice(r,.006)*1.24) : 0.;
      vec3 gas = clouds(normalize(position*scale));
      vec3 bounce = vec3(.032,.069,.11)*(.67+.52*(1.-abs(n.y)));
      vec3 light = vec3(1.19,1.065,.94)*lit*(1.-shadow) + bounce;
      color = gas*light;
      color += vec3(.27,.38,.58)*exp(-abs(day)*4.)*.29*(1.-shadow);
      color += rim*(pow(1.-incidence,3.)*.54+pow(1.-incidence,12.)*.43)*(.27+approachLight);
    }
    float t = -ro.y / (ray.y+.000001);
    vec3 contact = ro + ray*t;
    float r = length(contact.xz);
    float blur = min(.14,fwidth(r)*.48);
    if (t > 0. && t < depth && r < 2.56 && r > 1.04) {
      float density = ice(r,blur);
      float dist = length(cross(contact,sun));
      float shadow = dot(contact,sun)<0. ? 1.-smoothstep(.97,1.035,dist) : 0.;
      float strand = ringNoise(r,77.,33.,blur);
      vec3 iceColor = mix(vec3(.69,.54,.39),vec3(1.14,1.06,.91),.37*density+.48*strand+.22*ringNoise(r,19.,0.,blur));
      iceColor *= .87+.18*ringNoise(r,171.,8.,blur);
      iceColor = mix(iceColor,vec3(.49,.62,.78),.51*(1.-smoothstep(1.26,1.5,r)));
      iceColor *= mix(vec3(1.07,1.03,1.),vec3(.09,.13,.22),shadow);
      iceColor *= .68+.30*smoothstep(-.1,.15,latitude);
      float opacity = 1.-exp(-density*1.14/(.12+abs(ray.y)));
      color = mix(color,iceColor,opacity);
      color += (1.-shadow)*density*vec3(.19,.16,.095)*exp(-abs(latitude)*11.);
      if(opacity>.6) depth = t;
    }
    for(int i=0;i<2;i++){
      float a = (i==0 ? -2.13 : .22) + seconds*(i==0 ? .006 : -.008);
      vec3 moon = vec3(cos(a),i==0 ? .18 : -.34,sin(a)) * (i==0 ? 3.66 : 2.78);
      float size = i==0 ? .205 : .077;
      float mt = sphere(ro-moon,ray,size);
      if(mt < depth && mt < 100.) {
        vec3 n = normalize(ro+ray*mt-moon);
        float terrain = fbm(n.xy*8.+n.z*3.);
        float day = sat(dot(n,sun) + .27*(terrain-.5));
        vec3 albedo = mix(vec3(.24,.27,.34),vec3(.96,.91,.82),terrain);
        color = albedo*(pow(day,.54)*1.53+vec3(.045,.078,.14));
        color += vec3(.24,.33,.42)*pow(1.-sat(dot(n,-ray)),4.);
        depth = mt;
      }
    }
    return color;
  }
`;
