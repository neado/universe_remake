import * as THREE from 'three';

// Lakefront blocks in the east/north frame. One 48 m block occupies one
// watershed texel. The pilot and the renderer read the same roof heights.
const east=1296, north=4464, side=40, spacing=48;
let blocks;
export function waterfrontHeight(x,y,altitude,water) {
  if(x<970 || x>3540 || y<4100 || y>6760 || water>0) return altitude;
  const edge=Math.max(Math.abs(x-2256),Math.abs(y-5424));
  const bench=1-THREE.MathUtils.smoothstep(edge,765,1260);
  const grade=5+Math.max(0,x-1460)*.035;
  return THREE.MathUtils.lerp(altitude,Math.min(grade,altitude),bench);
}

function plan(ground) {
  if(blocks) return blocks;
  const data=new Uint8Array(side*side*4);
  let state=531;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=east+(i+.5)*spacing, y=north+(j+.5)*spacing;
    const k=(i+j*side)*4, floor=ground(x,y);
    const peak=Math.exp(-(((i-13)/5.4)**2+((j-20)/6)**2));
    const mid=Math.exp(-(((i-8)/6)**2+((j-8)/4.1)**2));
    const old=Math.exp(-(((i-19)/7)**2+((j-31)/4.5)**2));
    const density=Math.min(1,peak+mid*.68+old*.78+.24);
    if(floor<2 || floor>420 || Math.hypot(i-15,(j-20)*.66)>15+rand()*2.2) continue;
    const code=rand();
    data[k+1]=Math.min(240,Math.round(floor));
    data[k+2]=10+Math.floor(rand()*9);
    data[k+3]=Math.floor(code*255);
    // Waterfront promenade, two boulevards and the central park stay open.
    if(i===10 || j===14 || j===26 || (j>18&&j<24&&i<8) || rand()>.55+density*.43)continue;
    const crown=peak*185+mid*91+old*75;
    data[k]=Math.min(252,Math.round(9+rand()*21+crown*(.18+.82*rand()**2)));
    if(i===13 && j===19)data[k]=255;
  }
  blocks=data;
  return data;
}

export function cityMap(ground) {
  const tex=new THREE.DataTexture(plan(ground),side,side);
  tex.magFilter=tex.minFilter=THREE.NearestFilter;
  tex.needsUpdate=true;
  return tex;
}

export function cityRoof(x,y,ground) {
  const i=Math.floor((x-east)/spacing), j=Math.floor((y-north)/spacing);
  if(i<0 || i>=side || j<0 || j>=side)return 0;
  const data=plan(ground),k=4*(j*side+i);
  const dx=Math.abs(x-east-(i+.5)*spacing),dy=Math.abs(y-north-(j+.5)*spacing);
  if(!data[k] || Math.max(dx,dy)>data[k+2]+5)return 0;
  return data[k]+data[k+1]+4;
}

export const cityGLSL=/* glsl */ `
uniform sampler2D cityBlocks;
const vec2 quay=vec2(${east}.,${north}.);
const float blockSize=${spacing}.;
const float districts=${side}.;
vec4 blockAt(vec2 cell){
  return textureLod(cityBlocks,(cell+.5)/districts,0.)*255.;
}
vec3 streets(vec2 p,vec3 soil,float day,float footprint){
  vec2 grid=(p-quay)/blockSize;
  vec2 centre=vec2(2256.,5424.);
  float core=exp(-dot(p-centre,p-centre)/sq(1280.));
  float radial=1.-smoothstep(.16,.88,fract(length(p-centre)/116.));
  float avenue=(.5+.5*sin((p.x+p.y)*.021))*(.5+.5*sin((p.x-p.y)*.013));
  float district= smoothstep(.12,.72,core) * (0.72+0.28*sin(dot(p,vec2(.0041,.0067))));
  float landHint=smoothstep(-.035,.085,soil.r+soil.g-soil.b);
  float distantGlow=core*(.28+.72*radial)*(.42+.58*avenue)*district*landHint;
  if(any(lessThan(grid,vec2(0.)))||any(greaterThanEqual(grid,vec2(districts))))
    return soil+(1.-day)*vec3(2.1,.82,.24)*distantGlow;
  vec4 block=blockAt(floor(grid));
  if(block.g<.5)return soil;
  vec2 edge=abs(fract(grid)-.5)*blockSize;
  float verge=max(edge.x,edge.y);
  float street=smoothstep(18.-footprint,21.+footprint,verge);
  float distanceToLamp=abs(verge-20.)+.32*abs(mod(min(edge.x,edge.y)+3.,12.)-6.);
  float bulbs=exp(-distanceToLamp/(1.05+.16*footprint));
  float lampHalo=exp(-distanceToLamp/(4.2+.42*footprint));
  vec2 paneUv=fract(grid*vec2(7.2,9.5));
  float panes=(1.-smoothstep(.18,.34,abs(paneUv.x-.5)))
    *(1.-smoothstep(.16,.34,abs(paneUv.y-.5)));
  float lit=step(.56,hash(floor(grid)*17.+floor(grid*vec2(7.2,9.5))));
  float windows=panes*lit*(1.-street)*smoothstep(1.,5.,footprint);
  vec2 fineUv=fract(grid*vec2(15.5,18.2));
  float fineWindows=(1.-smoothstep(.08,.22,abs(fineUv.x-.5)))
    *(1.-smoothstep(.08,.22,abs(fineUv.y-.5)))
    *step(.64,hash(floor(grid*vec2(15.5,18.2))+93.));
  float signage=smoothstep(.72,.98,hash(floor(grid)*31.+7.))*smoothstep(5.,28.,footprint)*(1.-street);
  vec3 road=mix(vec3(.025,.04,.079),vec3(.29,.36,.419),day);
  vec3 ground=mix(soil,road,street*.88+.12);
  // Keep the city legible without turning every boulevard into an overexposed
  // orange stripe. The post-lighting pass now preserves these emissive values
  // on the night side, so they stay intentionally restrained here.
  vec3 warmLight=vec3(.86,.39,.095);
  vec3 coolLight=vec3(.085,.28,.56);
  return ground+(1.-day)*(warmLight*(.055*street+.46*bulbs+.14*distantGlow+.26*windows+.14*fineWindows)
    +coolLight*(.09*lampHalo+.12*signage));
}
// Traverse only the blocks crossed before the first mountain, water or soil
// hit. The same test is used for reflected rays from the glacial lake.
bool waterfront(vec3 eye,vec3 ray,float limit,out float distanceHit,out vec3 light){
  distanceHit=limit;
  light=vec3(0.);
  if(eye.z>9600. || length(eye.xy-quay)>16500.)return false;
  vec3 dir=mix(ray,vec3(.000001),lessThan(abs(ray),vec3(.000001)));
  vec3 inv=1./dir;
  vec3 a=(vec3(quay,0.)-eye)*inv;
  vec3 b=(vec3(quay+blockSize*districts,350.)-eye)*inv;
  vec3 lower=min(a,b), upper=max(a,b);
  float begin=max(max(lower.x,lower.y),max(lower.z,0.));
  float end=min(min(upper.x,upper.y),min(upper.z,limit));
  if(end<=begin)return false;
  vec2 cell=floor((eye.xy+dir.xy*(begin+.015)-quay)/blockSize);
  vec2 stride=sign(dir.xy);
  vec2 leave=(quay+blockSize*(cell+.5+.5*stride)-eye.xy)*inv.xy;
  for(int k=0;k<80;k++){
    if(begin>=end || any(lessThan(cell,vec2(0.))) || any(greaterThanEqual(cell,vec2(districts))))break;
    vec4 block=blockAt(cell);
    if(block.r>.5){
      vec2 centre=quay+(cell+.5)*blockSize;
      vec2 size=vec2(block.b,block.b*(.71+.29*fract(block.a*.073)));
      float roof=block.r+block.g;
      vec3 ta=(vec3(centre-size,0.)-eye)*inv;
      vec3 tb=(vec3(centre+size,roof)-eye)*inv;
      vec3 nearFace=min(ta,tb),farFace=max(ta,tb);
      float t=max(max(nearFace.x,nearFace.y),nearFace.z);
      if(t>0. && t<end && t<=min(min(farFace.x,farFace.y),farFace.z)){
        distanceHit=t;
        vec3 pt=eye+t*ray;
        bool top=nearFace.z>=max(nearFace.x,nearFace.y);
        bool eastFace=nearFace.x>nearFace.y;
        float along=eastFace?pt.y-centre.y:pt.x-centre.x;
        float level=roof-pt.z;
        float day=smoothstep(-.12,.22,sun.y);
        float seed=fract(block.a*.037);
        vec3 warm=mix(vec3(1.,.53,.195),vec3(1.,.89,.61),seed);
        vec3 neon=seed>.68 ? vec3(.2,.81,1.) : warm;
        vec3 glass=mix(vec3(.19,.38,.49),vec3(.55,.73,.79),seed);
        vec3 face=mix(vec3(.035,.059,.124),glass,day)*(eastFace?.76:1.);
        vec2 uv=vec2(along*.32,level*.265);
        vec2 pane=abs(fract(uv)-.5);
        float windows=(1.-smoothstep(.21,.39,pane.x))*(1.-smoothstep(.20,.38,pane.y));
        float occupied=step(.46,hash(floor(uv)+cell*51.));
        float avg=smoothstep(.95,4.,t*pixel);
        float lamps=mix(windows*occupied,.19,avg);
        float crown=(1.-smoothstep(.42,1.33,abs(level-2.)))+ .6*(1.-smoothstep(.35,1.,abs(level-7.)));
        float fins=step(85.,block.r)*(1.-smoothstep(.25,1.2,abs(abs(along)-block.b*.62)));
        light=top ? mix(vec3(.052,.083,.14),vec3(.58,.65,.68),day)
          : face*(.83+.17*windows)+mix(warm,neon,.53)*lamps*(1.36-day*1.22)
             +neon*(.88*crown+.33*fins)*(1.-.91*day);
        return true;
      }
    }
    if(leave.x<leave.y){
      begin=leave.x;leave.x+=blockSize*abs(inv.x);cell.x+=stride.x;
    }else{
      begin=leave.y;leave.y+=blockSize*abs(inv.y);cell.y+=stride.y;
    }
  }
  return false;
}
`;
