import { sky } from './light-chase-sky.js';

// Two warped shells and a central wind. Their angular extent and
// parallax come from the flight camera. The finale compresses the remnant's
// evolution and pulls the observer back so the whole shell fits in view.
export const remnantField = sky + /* glsl */ `
  uniform float band;

  vec3 shell(vec2 uv, float seed, float depth) {
    vec2 q = turn(-.48)*uv;
    q = vec2(q.x*.82,q.y*1.14);
    float a = atan(q.y,q.x);
    float r = length(q);
    vec2 dir = vec2(cos(a),sin(a));
    float wave = seconds * .006;
    float flareUp = fbm(dir*3.2 + seed + r*.58);
    q *= 1.22-.44*flareUp;
    vec2 warpA = vec2(fbm(q*2.7+seed+wave),fbm(q.yx*3.4-seed+9.1-wave))-.5;
    vec2 p = q + warpA*.42;
    float n = fbm(p*6.4+seed);
    float f = fbm(p*16.3 + n*2.1 + seed);
    float k = fbm(p*42. + vec2(f,n)*2.7 + seed);
    float gas = .39*n + .34*f + .27*k;
    float d = length(p) + .14*(gas-.5);
    float boundary = .82 + .39*(flareUp-.5) + .41*(gas-.49);
    float density = exp(-sq((d-boundary)*3.6));
    float turbulence = .37 + 1.37*smoothstep(.30,.74,gas);
    float billow = .4*gas + .6*noise(p*vec2(6.,8.) + vec2(n,f)*1.84);
    float curve = d + .22*(billow-.5) + .12*(k-.5);
    float rim = exp(-abs(curve-boundary)*48.);
    float strands = exp(-abs(billow-.48)*52.) + .65*exp(-abs(billow-.62)*90.);
    float wisps = exp(-abs(f-.50)*73.) * smoothstep(.45,.73,k);
    float threads = (strands + wisps*.65) * density;
    vec3 fire = mix(vec3(.79,.084,.049),vec3(1.2,.60,.21),smoothstep(.40,.72,gas));
    vec3 oxygen = mix(vec3(.035,.19,.62),vec3(.15,.99,.89),smoothstep(.31,.69,gas));
    float outside = smoothstep(.45,.95,d + (n-.5)*.81 + .17*depth);
    float light = .58*pow(gas*1.75,3.)*density + .82*rim + .87*threads;
    // Evaluate the emitting structures independently so switching the display
    // isolates a spatial layer, including where two colours overlap.
    vec3 edges = vec3(1.,.81,.51)*(.34*rim+.28*threads)*turbulence;
    vec3 h = (fire*light*turbulence + edges)*outside;
    h += fire*pow(sat(gas*1.75),3.)*exp(-abs(d-boundary)*4.9)*.34;
    vec3 o = (oxygen*light*turbulence + edges)*(1.-outside);
    float veil = pow(sat(gas*1.94-.39),3.) * (1.-smoothstep(.3,1.,d));
    vec3 inner = vec3(.075,.41,.67)*veil*1.85;
    if (band==1.) return h*vec3(1.4,.79,.72);
    if (band==2.) return o*vec3(.74,2.1,1.31);
    if (band==3.) return inner*vec3(1.6,1.13,1.41);
    return h+o+inner;
  }

  vec3 wind(vec2 q) {
    vec2 p = turn(.62)*q;
    float r = length(p);
    float tilt = length(p*vec2(1.,2.65));
    float age = seconds;
    float swirl = fbm(p*9. + vec2(age*.018,0.));
    float shock = tilt+.069*(swirl-.5);
    float arcs = pow(.5+.5*sin(shock*64.-age*1.4),5.);
    float jet = exp(-abs(p.x+.047*(swirl-.5))/(.008+.10*abs(p.y)) - abs(p.y)*4.7);
    vec3 col = vec3(.16,.49,1.)*(.27+arcs)*exp(-sq((shock-.28)*5.6))*swirl*1.38;
    col += vec3(.36,.86,1.25)*jet*1.66 + vec3(.12,.48,1.)*.72*exp(-r*5.);
    col += vec3(.57,.88,1.)*exp(-r*17.)*(.72+.24*sin(age*3.));
    return col;
  }

`;

export const remnantSky = remnantField + /* glsl */ `
  uniform vec3 observer;
  uniform vec2 lens;
  uniform float evolution, burst;

  void main() {
    vec2 xy = screen-.5;
    xy.x *= aspect;
    vec2 ray = (xy-vec2(0.,lens.y))/lens.x;
    vec2 dust = ray + observer.xy*.002;
    vec3 col = heavens(dust + vec2(3.,9.))*.85;
    float epoch = max(0.,evolution);
    float blast = smoothstep(.085,.19,epoch);
    float grown = smoothstep(.11,.90,epoch);
    float shock = smoothstep(.09,.63,epoch);
    float radius = mix(.037,1.,pow(grown,.65));
    float pull = approach * 132.;
    vec3 ro = observer;
    ro.xy *= (1.-approach);
    ro.z += pull;
    vec2 p = (ray*(ro.z+264.) + ro.xy)/108.;
    vec2 q = p/radius;
    float r = length(p);
    if (length(q)<2.25 && blast>0.) {
      vec2 back = (ray*(ro.z+312.) + ro.xy)/(radius*116.);
      vec2 nearSide = (ray*(ro.z+205.) + ro.xy)/(radius*87.);
      vec3 gas = shell(back,7.19,-.56)*.58 + shell(nearSide,2.64,.58)*.56;
      col *= 1.-blast*.48*exp(-sq(length(q))*.7);
      col += gas * blast * (1.-smoothstep(1.7,2.25,length(q)));
    }
    vec3 star = mix(vec3(1.24,.50,.11),vec3(.27,.8,1.18),blast);
    vec2 core = p*.41;
    float light = .23 + 1.9*exp(-sq((epoch-.134)*20.));
    float nucleus = (band==1. || band==2.) ? 1.-.86*blast : 1.;
    col += flare(core,star,light*1.42)*nucleus;
    if (band==0. || band==3.) col += wind(q)*grown*(.68+.45*approach)*(band==3. ? 1.9 : 1.);
    col += star*(1.-blast)*exp(-r*10.);
    float textureRay = noise(normalize(p+.0001)*63.+epoch*3.);
    float front = shock*(1.21+.046*textureRay);
    col += vec3(1.,.61,.26)*exp(-abs(r-front)*41.)*blast*(1.-shock)*1.35;
    col += vec3(.86,.95,1.)*exp(-r*3.)*exp(-sq((epoch-.15)*21.))*(.5+textureRay);
    col += vec3(.24,.76,1.)*exp(-abs(r-1.77*(1.-burst))*29.)*burst*.56;
    col = 1.18*(1.-exp(-col*1.05));
    col *= 1.-.56*dot(screen-.5,screen-.5);
    if(warp>0.) col=jump(col,xy);
    col += (hash(gl_FragCoord.xy)-.5)*.011;
    gl_FragColor=vec4(col,1.);
  }
`;
