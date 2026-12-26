// The x/y of the result are the direction of a ray at depth t. z carries
// the lane brightness and w chooses between the two streams on the ship.
// Keep the branch uniform across the draw, including the curved tail vertices.
export const warpCurrents = /* glsl */ `
  uniform vec4 uFlow;
  uniform float uLobes;
  uniform vec3 uTonesA, uTonesB;

  vec4 currentAt(float theta, float t, float clock, float seed, float layer) {
    float family = uFlow.x;
    float curl = uFlow.y;
    float axis = uFlow.z;
    float pulse = clock * uFlow.w;
    float side = step(.5,seed);
    float hand = side*2.-1.;
    float lane = fract(37.17*seed);
    float x = theta-axis;
    float light = 1.;
    float angle = theta;
    float strand = smoothstep(.09,.5,lane);
    // A few unperturbed rays give the eye a fixed frame of reference.
    if (family < 1.5) {
      // Dust disk. Part of the field skims the two faces of a tilted plane.
      angle = axis + atan(sin(x)*mix(1.,.085,strand),cos(x))
              + curl*(1.-t) + hand*.04;
      light = .72 + .48*strand;
    } else if (family < 2.5) {
      // Two orbital streams braid around the barycentre.
      float arm = axis + side*3.141593 + .41*pulse + curl*(2.8*t-1.);
      angle = arm + atan(sin(x)*.62,cos(x)+1.06*strand);
      light = .91+.38*cos(pulse+3.141593*side);
    } else if (family < 3.5) {
      // Resonance chain. Each of the seven lanes receives a travelling beat.
      float n = floor(seed*uLobes);
      angle = axis + 6.283185*(n+.1*sin(x)+.13*cos(pulse+n))/uLobes
              + curl*(1.-t) + .1*pulse;
      light = .65+.83*pow(.5+.5*cos(pulse-n*1.7952),3.);
      side = mod(n,2.);
    } else if (family < 4.5) {
      // Pillars: displaced filaments within billowing gas.
      float phase = floor(lane*5.)*1.257;
      angle += curl*(sin(4.*t+phase+.41*pulse)+.53*cos(x*3.-pulse))*(1.-.52*t);
      light = .62+.75*pow(.5+.5*cos(4.*x+phase-.64*pulse),2.);
      side = .5+.5*sin(3.*x+2.*t+.35*pulse);
    } else if (family < 5.5) {
      // The inner rays wind around the shadow and unwind at the edge.
      // Gather the mid-field into two trailing arms. The inner rays spend
      // more time turning than the outer sparks crossing the lens.
      angle = axis + atan(.36*sin(x),cos(x)) +
              curl*(1.-t)*(1.-t)*(1.26+.29*lane) + .14*pulse;
      light = .74+.59*pow(abs(cos(x+curl*t)),4.);
      side = smoothstep(.17,.83,t);
    } else if (family < 6.5) {
      // Opposed sweeping poles and an outward pulse between them.
      angle = axis + atan(sin(x)*mix(.97,.05,strand),cos(x))+.21*sin(.46*pulse)
              + curl*(1.-t)*hand*.52;
      light = .54+.93*pow(.5+.5*cos(pulse-t*9.),3.)+.32*strand;
    } else if (family < 8.5) {
      // Collector slots or concentric gate segments. Keep a little jitter
      // between rows to avoid perfectly overlapping dashes.
      float pitch = 6.283185/uLobes;
      float row = floor(x/pitch+.5);
      float teeth = mix(.07,.32,1.-strand);
      angle = axis+pitch*row+teeth*(x-pitch*row)+curl*(1.-t);
      if (family > 7.5) angle += hand*(.13*pulse+.26*sin(3.*t));
      light = .55+.8*pow(.5+.5*cos(row*2.+pulse-12.*t),2.);
    } else if (family < 9.5) {
      // Paired approach lanes bank towards the habitat.
      angle = axis+atan(sin(x)*mix(.86,.14,strand),cos(x))
              + hand*(.11+curl*(1.-t))+.065*sin(pulse+t*4.);
      light = .74+.53*strand;
    } else if (family < 10.5) {
      // Wind shears a hot sand sheet sideways.
      angle = axis+atan(sin(x)*mix(.9,.18,strand),cos(x))
              + curl*sin(5.*t+pulse*.64+hand*.51)*cos(x);
      light = .64+.56*lane;
    } else if (family < 11.5) {
      // Convection cells spit embers in divergent fans.
      angle += curl*sin(5.*x+.5*pulse+t*3.)*(1.-t);
      light = .5+1.04*pow(.5+.5*cos(pulse*1.4+x*5.+seed*9.),2.);
      side = smoothstep(.25,.72,seed);
    } else if (family < 12.5) {
      // Ocean swells bend alternate bands in opposite directions.
      angle += curl*(.85*sin(pulse-6.*t+hand)+.43*sin(2.*pulse-4.*x-3.*t));
      light = .61+.75*pow(.5+.5*cos(11.*t-pulse+3.*x),2.);
    } else {
      // Expanding supernova shells break into narrow interlaced filaments.
      angle += curl*(.46*sin(6.*x+.4*pulse)+hand*(1.-t));
      light = .63+.87*pow(.5+.5*cos(14.*t-pulse+sin(4.*x)),3.);
      side = .5+.5*sin(6.*x+.4*pulse);
    }
    float influence = step(.16,fract(seed*19.3));
    // Near specks hold a straighter heading to keep the sense of acceleration.
    influence *= 1.-.78*step(1.5,layer);
    // Avoid a wrap discontinuity when an orbit crosses the +/- pi seam.
    vec2 ray = mix(vec2(cos(theta),sin(theta)),vec2(cos(angle),sin(angle)),influence);
    ray /= max(.002,length(ray));
    return vec4(ray,light,side);
  }
`;
