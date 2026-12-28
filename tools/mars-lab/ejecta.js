// Unit sphere, +Z is the prime meridian. Keep the small-distance calculation
// accurate near the epicentre, where acos(dot(p,c)) loses precision.
export const impactProfileGLSL = /* glsl */ `
float gaussian(float x) { return exp(-x*x); }
float impactProfile(float r) {
    float wall = smoothstep(.49, .98, r);
    return -.068 * (1.-wall) + .016 * gaussian(r/.18)
         + .021 * gaussian((r-.985)/.104) + .009 * gaussian((r-1.09)/.36);
}
`;

export const ejectaGLSL = /* glsl */ `
float marsHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p,p + 45.32);
    return fract(p.x*p.y);
}
float grain(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(marsHash(i), marsHash(i+vec2(1,0)), f.x),
               mix(marsHash(i+vec2(0,1)), marsHash(i+1.), f.x), f.y);
}
// Subpixel-aware, sphere-anchored volcanic ridges and regolith. Triplanar
// projection keeps the character of the grain continuous through both poles.
float basalt(vec3 p, float pix) {
    vec3 weight = abs(p);
    weight /= dot(weight,vec3(1.));
    float sum=0.;
    float amplitude=.58;
    float freq=96.;
    vec3 q=p;
    for(int i=0;i<6;i++){
        float pass=1.-smoothstep(.34,.96,pix*freq);
        if(pass<.001) break;
        vec3 cell = q*freq;
        float rock = dot(weight,vec3(grain(cell.zy),grain(cell.xz),grain(cell.xy)));
        sum += amplitude*pass*(.36-abs(rock-.51)*1.85);
        q += vec3(.72,-.56,.33)*(rock-.5)/freq;
        freq *= 2.17;
        amplitude *= .64;
    }
    return sum;
}
// A separate, non-radial relief field for pressure ridges on the lava plain.
float pressureRidges(vec2 xy,float pix) {
    mat2 turn=mat2(.8,-.6,.6,.8);
    vec2 a=turn*xy;
    vec2 shift=vec2(grain(a*.53),grain(a*.72+7.1));
    vec2 q=turn*(a+1.3*shift+.13*vec2(grain(a*2.1),grain(a*2.4+14.)));
    float outcrop=grain(q*.61);
    float front=.64*sin(q.y*2.8+sin(q.x*1.9))+.49*sin(q.x*2.+q.y*.61)+.4*(grain(a*3.1)-.5);
    float spur=.33*sin(q.x*3.14+q.y*2.62)+.54*sin(q.y*2.+q.x*1.2)+.46*(grain(q*2.5)-.5);
    float margin=gaussian(front/(.061+pix*2.25));
    float branches=gaussian(spur/(.045+pix*2.1))*smoothstep(.26,.72,outcrop);
    return (.81*margin+.43*branches)*smoothstep(.27,.65,outcrop)*(1.-smoothstep(.04,.12,pix));
}
// Each crater fits inside its jittered cell. Three independent projections
// avoid stretching pits at a pole. The cell frame never follows the camera.
vec3 craterPatch(vec2 xy,float footprint){
    vec2 cell=floor(xy);
    float key=marsHash(cell+29.);
    vec2 offset=.30+.40*vec2(marsHash(cell+7.),marsHash(cell+17.));
    vec2 delta=fract(xy)-offset;
    float radius=.048+.184*key*key;
    float r=length(delta)/radius;
    if(r>1.29 || radius<footprint*.5) return vec3(0.);
    float visible=smoothstep(.48,1.84,radius/footprint)*smoothstep(.36,.82,marsHash(cell-8.));
    float wall=gaussian((r-.79)/.28);
    float rim=gaussian((r-.98)/.14);
    return vec3(delta/max(.0001,length(delta))*(wall-.79*gaussian((r-1.09)/.14)),
                .37*rim-.48*gaussian(r/.86))*visible;
}
vec4 pitField(vec3 p,float freq,float pix){
    vec3 px=craterPatch(p.zy*freq+62.,pix*freq);
    vec3 py=craterPatch(p.xz*freq+87.,pix*freq);
    vec3 pz=craterPatch(p.xy*freq+19.,pix*freq);
    vec3 blend=smoothstep(vec3(.40),vec3(.86),abs(p));
    vec3 slope=vec3(0.,px.y,px.x)*blend.x+vec3(py.x,0.,py.y)*blend.y+vec3(pz.xy,0.)*blend.z;
    return vec4(slope-p*dot(p,slope),dot(blend,vec3(px.z,py.z,pz.z)));
}
// x: contrast, y: radial slope, z: deposited fraction, w: local height in radii.
vec4 impactField(vec3 p, vec3 c, float radius, float footprint) {
    vec3 chord = p-c;
    float r = length(chord)/radius;
    if (r > 19.) return vec4(0.);
    vec3 east = normalize(cross(abs(c.y)<.92 ? vec3(0,1,0) : vec3(1,0,0), c));
    vec2 xy = vec2(dot(chord,east),dot(chord,cross(c,east)))/radius;
    vec2 dir = xy/max(.00001,length(xy));
    float pix = max(.0005,footprint/radius);
    float rough = grain(xy*3.1) - .5;
    float fine = (grain(xy*15.9)-.5)*(1.-smoothstep(.02,.09,pix));
    float rimR = r * (1. + .155*rough + .059*fine + .051*(grain(dir*6.3)-.5));
    float dr = max(.015,pix*.65);
    float slope = (impactProfile(rimR+dr)-impactProfile(rimR-dr))/(2.*dr);

    // Multiple scales of angular structure connected to the proximal blanket.
    // Sampling a unit circle avoids a discontinuity at the +/-pi boundary.
    float lobes = grain(dir*3.2+2.);
    vec2 split = dir + vec2(rough,fine)*(.018+.005*r);
    float comb = grain(split*14. + xy*.59);
    float filament = mix(grain(split*39.+xy*1.6),.5,smoothstep(.009,.068,pix/max(1.,r)));
    float limit = 1.16 + .74*lobes + .50*rough + .28*comb;
    float apron = 1.-smoothstep(limit-.09-pix,limit+.15+pix,r);
    float rays = 0.;
    float scattered = 0.;
    for (int i=0; i<7; ++i) {
        float k=float(i);
        float a = .16 + k*.898 + .36*sin(k*5.3);
        vec2 axis = vec2(cos(a),sin(a));
        vec2 along = vec2(dot(xy,axis),dot(xy,vec2(-axis.y,axis.x)));
        float width = .085 + (.035 + .092*marsHash(axis))*r;
        float striation = grain(vec2(along.x*.73,along.y*8./(1.+.08*r))+k);
        float feather = gaussian((along.y+.38*rough+.16*striation)/width);
        float len = 2.9 + 5.7*marsHash(axis+vec2(5.1,7.3));
        float falloff = smoothstep(.8,1.45,along.x)*(1.-smoothstep(1.7,len,along.x));
        float clumps = grain(along*vec2(1.1,3.5)+axis*11.);
        float broken = smoothstep(.20,.69,clumps+.35*rough+.26*fine);
        rays = max(rays,feather*falloff*(.27+.98*broken)*smoothstep(.15,.86,.37*comb+.38*striation+.25*clumps+.34*(filament-.5)));
        scattered = max(scattered,gaussian(along.y/(width*1.9))*smoothstep(2.,5.,along.x)
                         *(1.-smoothstep(len*.68,len*1.4,along.x)));
    }
    // Jittered, sparse secondary craters preferentially along the downrange fans.
    vec2 cell = xy*2.2;
    vec2 id = floor(cell);
    vec2 offset = .19+.62*vec2(marsHash(id+3.),marsHash(id+19.));
    float d = length(fract(cell)-offset);
    float diameter = .038 + .13*marsHash(id+7.);
    float cluster = smoothstep(.40,.88,grain(xy*2.8)+.56*rough+.44*fine);
    float secondary = smoothstep(.38,.96,marsHash(id+43.))*scattered*cluster
                     *(1.-smoothstep(.018,.085,pix));
    float pits = secondary*(.78*gaussian((d-diameter)/.038)-.98*gaussian(d/diameter));
    float streak = (.40*comb+.60*filament-.5);
    float blanket = apron*smoothstep(.75,1.05,rimR)*(.46+streak+.32*rough+.41*fine);
    float radialNoise = grain(split*24.+xy*1.4+.33*rough);
    float narrow = smoothstep(.23,.86,filament+.17*streak+.73*fine);
    float variation = 1.46+radialNoise*1.85+lobes*.64+rough*.73;
    float wisps = narrow*smoothstep(.92,1.14,rimR)*(1.-smoothstep(1.15,variation,r))
                *(.4+.85*grain(xy*4.8))*(.38+.72*radialNoise);
    float breakup = .27+.74*smoothstep(.0,.82,.5+.62*rough+.83*fine);
    float deposit = max(0.,max(blanket,rays*.59)*(.64+.45*fine)+wisps*.49+scattered*cluster*.25)*breakup;
    float inside=1.-smoothstep(.66,1.,rimR);
    float slump=(rough*.36+fine*.41+streak*.21)*inside;
    float albedo = -.11*inside + .12*gaussian((rimR-1.)/.073)
                 + .40*deposit + .51*pits - .117*scattered*cluster + slump;
    float falloff=1.-smoothstep(1.,2.7,r);
    return vec4(albedo,slope*(1.+1.20*falloff+.48*streak),deposit,
                impactProfile(rimR)+pits*.006+deposit*.003+slump*.021);
}
`;
