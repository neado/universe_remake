import { Color,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,DoubleSide,Mesh } from 'three';
import { portColor } from '../../src/explore/elysanthem-design.js';

// Same three base pigments as the actual train, but matte, architectural
// values calculated in linear color space, with no spacecraft glint shader.
const trainPearl=portColor('PearlSilk'),trainAzure=portColor('AzureGlass'),trainGold=portColor('GoldFrame');
const from=(a,b,t,gain=1)=>a.clone().lerp(b,t).multiplyScalar(gain);
const hex=c=>'#'+c.getHexString();
export const CITY_TRANSIT_FINISH=Object.freeze({
  pearl:hex(from(trainPearl,trainGold,.105,.92)),
  silver:hex(from(trainPearl,trainGold,.062,.74)),
  ceramic:hex(from(trainPearl,trainGold,.160,.97)),
  azure:hex(from(trainAzure,trainPearl,.034,.98)),
  smoke:hex(from(trainAzure,trainPearl,.18,.96)),
  crystal:hex(from(trainAzure,trainPearl,.31,.94)),
  champagne:hex(from(trainGold,trainPearl,.54,.79)),
  signal:hex(from(trainAzure,trainPearl,.58,.90)),
  softSignal:hex(from(trainAzure,trainPearl,.72,.98)),
});

// Render-only finish for Fold Tide. These meshes never define the deck
// collision, doors, skylight apertures or other authority over the player.
const pieces=[
  [-2.95,1.2,.67],[-2.1,4.6,.333],[-1.47,7.42,1.2],[-1.82,10.10,.56],
  [-.60,.1,.43],[-.36,3.09,1.17],[-.42,5.31,.73],[-.2,8.46,.08],
  [.79,1.61,.34],[.90,4.28,.61],[1.30,7.80,.83],[1.38,10.9,.10],
  [2.52,-.17,1.1],[2.44,2.89,.46],[2.88,5.95,.59],[2.70,9.11,.14],
];
const frac=x=>x-Math.floor(x);
const hash=(x,z)=>frac(Math.sin(x*51.233+z*103.43+80.3)*8371.59236);
function pigment(x,y,z,P){
  let v=.1,first=Infinity,second=Infinity;
  for(const [j,k,s] of pieces){
    const d=(x-j+.068*z)**2+(z-k+.116*x)**2*.59;
    if(d<first){second=first;first=d;v=s;}
    else if(d<second)second=d;
  }
  const highlight=1.-Math.min(1,Math.abs(second-first)*1.50);
  const r=P.clone().multiplyScalar(.66+.38*v).lerp(P.clone().multiplyScalar(1.55),highlight*.47);
  return r.multiplyScalar(1.+.025*hash(x+y,z));
}
export function crystalFaces(g,palette){
  const color=new Color(palette),raw=g.toNonIndexed();
  g.dispose();raw.computeVertexNormals();
  const pos=raw.attributes.position, sorted=[];
  for(let i=0;i<pos.count;i+=3){
    const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3;
    const y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
    const z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3;
    const tint=pigment(x,y,z,color);
    for(let v=0;v<3;v++)sorted.push(tint.r,tint.g,tint.b);
  }
  raw.setAttribute('color',new Float32BufferAttribute(sorted,3));
  return raw;
}
export function buildCityMetalDeck(){
  const p=[],ix=[],c=[];
  const palette=[.145,.191,.215,.169,.204,.174].map(v=>from(trainPearl,trainAzure,v,.74));
  const width=6.73,stepX=width/8, z0=-9.98,stepZ=20.36/15;
  // Equally spaced, clipped-outline metal billets with capped diamond joints.
  // Maximum lift 3 mm with no collision proxy, under the original chalk trim.
  const offset=[[.17,0],[.83,0],[1,.17],[1,.83],[.83,1],[.17,1],[0,.83],[0,.17]];
  for(let row=0;row<15;row++)for(let col=0;col<8;col++){
    const x=-width/2+col*stepX,z=z0+row*stepZ,jitter=hash(col,row);
    const tone=palette[Math.floor(jitter*palette.length)].clone().multiplyScalar(.91+.14*jitter);
    const a=p.length/3;
    p.push(x+.5*stepX,.003,z+.5*stepZ);c.push(tone.r,tone.g,tone.b);
    for(const [j,k] of offset){
      const u=.011+j*.978,v=.007+k*.986, bump=1.06+.08*(j-k);
      p.push(x+u*stepX,.002,z+v*stepZ);c.push(tone.r*bump,tone.g*bump,tone.b*bump);
    }
    for(let k=0;k<8;k++)ix.push(a,a+1+(k+1)%8,a+1+k);
    if(row&&col){
      const t=p.length/3;
      p.push(x-.130,.001,z,x,.001,z-.218,x+.130,.001,z,x,.001,z+.218);
      const join=tone.clone().multiplyScalar(.81);
      for(let i=0;i<4;i++)c.push(join.r,join.g,join.b);
      ix.push(t,t+2,t+1,t,t+3,t+2);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('color',new Float32BufferAttribute(c,3));
  geo.setIndex(ix);geo.computeVertexNormals();
  const mat=new MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.40,side:DoubleSide});
  const plates=new Mesh(geo,mat);plates.name='Level machined metal deck octagons with diamond joints';
  return plates;
}
