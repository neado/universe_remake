// Independent local relief overlays for the two flyover landmarks.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;

/** Return the terrain altitude and lake fraction at east/north metres. */
export function shapeRegion(x,y,altitude,lake,noise) {
  // The protected central corridor and existing watershed are early exits.
  if(Math.abs(x)<3500) return [altitude,lake];
  const dx=x+9000,dy=y-4500,r=Math.hypot(dx,dy);
  const vx=x-9200,vy=y+5000,rv=Math.hypot(vx,vy);
  const canyon=r<5200,volcano=rv<4900;
  if(!canyon&&!volcano)return [altitude,lake];
  const n=(px,py)=>noise(px,py);
  if(canyon){
    const edge=1-smooth(4300,5200,r),ang=Math.atan2(dy,dx);
    // A branching, meandering cut across a broad stepped plateau.
    const axis=dy-520*Math.sin(dx/890)-190*Math.sin(dx/310);
    const dist=Math.abs(axis), gorge=1-smooth(170,420,dist);
    const terrace=n(dx/1450,dy/1600)*3.4+n(dx/480,dy/590)*.55;
    const steps=Math.floor(terrace)+smooth(.76,1,terrace%1);
    const mesa=540+steps*318+125*n(dx/620,dy/730);
    const bed=134+63*n(dx/910,dy/410);
    const detail=52*(n(x/115,y/137)-.5)+24*Math.sin(ang*7+r/510);
    return [mix(altitude,mix(mesa+detail,bed,gorge),edge),lake];
  }
  const edge=1-smooth(4050,4900,rv),ang=Math.atan2(vy,vx);
  const jitter=240*(n(vx/800,vy/770)-.5)+95*Math.sin(ang*5+rv/620);
  const ring=rv-(2350+jitter),rim=Math.exp(-Math.pow(ring/500,2));
  // Shore ramps down to datum over a broad shelf; the marked water interior
  // is exactly zero so the renderer can place water without cliffs.
  const shoreNoise=55*(n(vx/470,vy/520)-.5);
  const waterRadius=1420+shoreNoise;
  const lakeMask=(1-smooth(waterRadius-150,waterRadius+130,rv))*.94;
  const shelf=smooth(waterRadius+130,waterRadius+820,rv);
  const breach=smooth(.08,.54,Math.abs(ang+2.24));
  const slope=168+110*n(vx/410,vy/460)+.26*altitude;
  const cone=shelf*(slope+rim*breach*(930+628*n(x/930,y/660)));
  return [mix(altitude,cone,edge),Math.max(lake,lakeMask)];
}

export const regionGLSL=/* glsl */ `
vec3 regionPaint(vec3 color,vec2 p,float alt,float steep,float veins) {
  float rc=length(p-vec2(-9000.,4500.));
  float rv=length(p-vec2(9200.,-5000.));
  float canyon=(1.-smoothstep(4300.,5200.,rc))*step(3500.,abs(p.x));
  float volcano=(1.-smoothstep(4050.,4900.,rv))*step(3500.,abs(p.x));
  if(canyon>0.) {
    float band=smoothstep(.30,.70,fract(alt/245.));
    vec3 red=mix(vec3(.34,.105,.055),vec3(.72,.315,.14),band);
    float strata=smoothstep(.58,.82,veins+.12*sin(alt*.055));
    red=mix(red,vec3(.88,.51,.28),strata*.42);
    red=mix(red,vec3(.105,.063,.048),smoothstep(.55,.95,steep));
    color=mix(color,red,canyon);
  }
  if(volcano>0.) {
    float ring=exp(-sq((rv-2350.)/530.));
    float calderaBand=exp(-sq((rv-2350.)/155.));
    // Preserve outcrops on the steep caldera wall. A constant cliff colour
    // erased all sense of scale at lake level.
    float ridge=texture2D(rock,(rot*p+alt*vec2(.42,-.17))/vec2(375.,830.)).r;
    float band=.5+.5*sin(.044*alt+ridge*6.+sin(dot(p,vec2(.012,.005))));
    float stratum=smoothstep(.26,.79,.37*veins+.40*ridge+.23*band);
    vec3 basalt=mix(vec3(.145,.174,.219),vec3(.54,.46,.39),stratum);
    // A warm inner caldera band gives the ring wall a readable volcanic
    // identity from the panorama camera while leaving the lake itself cool.
    basalt+=ring*vec3(.14,.052,.014)+calderaBand*vec3(.16,.045,.008);
    float shelf=(1.-smoothstep(80.,480.,alt))*(1.-smoothstep(.24,.91,steep));
    basalt=mix(basalt,mix(vec3(.066,.246,.171),vec3(.43,.58,.232),ridge),shelf);
    basalt=mix(basalt,vec3(.905,.901,.855),smoothstep(1180.,1490.,alt+190.*stratum)*.87);
    color=mix(color,basalt,volcano);
  }
  return color;
}`;
