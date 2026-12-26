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
    // Widen the floor into a flyable channel with gravel fans at the foot
    // of the cliffs. Erosion cuts several ledges into the outer escarpment.
    const cut=135*(n(dx/370,dy/330)-.5)+68*(n(x/145,y/165)-.5);
    const dist=Math.abs(axis)+cut, width=235+155*n(dx/1050,dy/840);
    const side=dist-width;
    const wall=.15*smooth(-95,126,side)+.46*smooth(75,262,side)+.39*smooth(281,482,side);
    const terrace=n(dx/1450,dy/1600)*3.4+n(dx/480,dy/590)*.55;
    const steps=Math.floor(terrace)+smooth(.59,1,terrace%1);
    const mesa=540+steps*318+125*n(dx/620,dy/730);
    const bed=134+63*n(dx/910,dy/410)+45*smooth(50,width,dist);
    const detail=76*(n(x/115,y/137)-.5)+24*Math.sin(ang*7+r/510);
    return [mix(altitude,mix(bed,mesa+detail,wall),edge),lake];
  }
  const edge=1-smooth(4050,4900,rv),ang=Math.atan2(vy,vx);
  // Sample radially stretched ridges on a continuous circle, including
  // across atan2's seam. Eroded gullies feed fans into the shallows.
  const u=vx/Math.max(1,rv),v=vy/Math.max(1,rv);
  const warp=.8*n(vx/660,vy/690);
  const spur=n(u*11+warp,v*11+rv/2050);
  const gully=1-Math.abs(2*n(u*17+rv/920,v*17+warp)-1);
  const stone=n(vx/165,vy/158)-.5;
  const jitter=385*(n(vx/800,vy/770)-.5)+132*Math.sin(ang*5+rv/620)+170*(spur-.5);
  const ring=rv-(2480+jitter),rim=Math.exp(-Math.pow(ring/(435+235*spur),2));
  // Shore ramps down to datum over a broad shelf; the marked water interior
  // is exactly zero so the renderer can place water without cliffs.
  const waterRadius=1460+280*(n(vx/490,vy/520)-.5)-295*(spur-.5)+94*stone;
  const lakeMask=(1-smooth(waterRadius-215,waterRadius+65,rv))*.94;
  const shelf=smooth(waterRadius+65,waterRadius+710,rv);
  const breach=smooth(.08,.54,Math.abs(ang+2.24));
  const slope=124+143*n(vx/410,vy/460)+.22*altitude;
  const saddle=1-.48*(1-smooth(.05,.64,Math.abs(ang-2.17)));
  const rib=325*spur-155*gully*gully+106*stone;
  const cone=shelf*(slope+rim*breach*saddle*(620+520*n(x/930,y/660)+rib));
  return [mix(altitude,cone,edge),Math.max(lake,lakeMask)];
}

export const regionGLSL=/* glsl */ `
vec3 regionPaint(vec3 color,vec2 p,float alt,float steep,float veins,float footprint) {
  float rc=length(p-vec2(-9000.,4500.));
  float rv=length(p-vec2(9200.,-5000.));
  float canyon=(1.-smoothstep(4300.,5200.,rc))*step(3500.,abs(p.x));
  float volcano=(1.-smoothstep(4050.,4900.,rv))*step(3500.,abs(p.x));
  if(canyon>0.) {
    // Follow the bedding around corners. Cross-beds and fracture streaks
    // use separate scales, so distant mesas keep their large ochre layers.
    vec2 rockFace=rot*(p-vec2(-9000.,4500.));
    float fold=texture2D(rock,rockFace/vec2(2700.,1700.)+.17).r;
    float bed=alt+76.*(fold-.5)+.024*rockFace.x+12.*(veins-.5);
    vec2 seamUV=vec2(bed/1140.,fold*.16);
    float iron=texture2D(rock,seamUV).r;
    float shelves=smoothstep(.49,.71,texture2D(rock,seamUV*vec2(3.3,1.4)).r);
    float fissures=texture2D(rock,rockFace/vec2(433.,461.)+alt*vec2(.00038,-.00009)).r;
    float close=1.-smoothstep(1.8,9.,footprint);
    float seams=smoothstep(.59,.74,texture2D(rock,seamUV*6.8).r)*close;
    vec3 red=mix(vec3(.395,.133,.094),vec3(.817,.373,.174),smoothstep(.33,.64,iron));
    red=mix(red,vec3(.975,.662,.383),.32*shelves+.12*seams);
    red*=.79+.37*veins+(.35+.35*close)*(fissures-.5);
    vec3 cap=mix(vec3(.695,.327,.154),vec3(.94,.639,.342),smoothstep(.32,.67,veins));
    red=mix(cap,red,smoothstep(.08,.65,steep));
    red=mix(red,vec3(.89,.635,.384)*(.75+.47*veins),1.-smoothstep(151.,257.,alt));
    color=mix(color,red,canyon);
  }
  if(volcano>0.) {
    // Preserve outcrops on the steep caldera wall. A constant cliff colour
    // erased all sense of scale at lake level.
    float ridge=texture2D(rock,(rot*p+alt*vec2(.42,-.17))/vec2(375.,830.)).r;
    vec2 radial=(p-vec2(9200.,-5000.))/max(1.,rv);
    float band=texture2D(rock,radial*1.73+rv*.00021+ridge*.04).r;
    float rim=rv-2480.+(ridge-.5)*340.+(veins-.5)*170.;
    float ring=exp(-sq(rim/530.));
    float calderaBand=exp(-sq(rim/155.));
    float stratum=smoothstep(.33,.67,.37*veins+.40*ridge+.23*band);
    vec3 basalt=mix(vec3(.14,.184,.239),vec3(.58,.49,.412),stratum);
    // A warm inner caldera band gives the ring wall a readable volcanic
    // identity from the panorama camera while leaving the lake itself cool.
    basalt+=ring*vec3(.13,.046,.012)+calderaBand*vec3(.15,.046,.008);
    float shelf=(1.-smoothstep(80.,480.,alt))*(1.-smoothstep(.24,.91,steep));
    vec3 moss=mix(vec3(.066,.246,.171),vec3(.43,.58,.232),ridge);
    basalt=mix(basalt,moss,shelf*smoothstep(.31,.62,.6*veins+.4*ridge));
    float snow=smoothstep(1280.,1570.,alt+215.*stratum-175.*min(steep,2.));
    basalt=mix(basalt,vec3(.905,.901,.855),snow*.88);
    color=mix(color,basalt,volcano);
  }
  return color;
}`;
