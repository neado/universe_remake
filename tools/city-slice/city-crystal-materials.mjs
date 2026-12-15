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
  const widths=[.82,.88,1.04,1.21,1.04,.88,.82],xLeft=-widths.reduce((a,b)=>a+b,0)*.5;
  const z0=-9.98,zStep=20.36/10,mirrored=[.220,.174,.141,.084,.141,.174,.220];
  let x=xLeft;
  // A continuous satin axial band defines the route. Longer flank billets
  // get the same handed color/relief on either side. Two small diamonds per
  // alternate bay mark load-transfer nodes, not every decorative junction.
  for(let col=0;col<widths.length;col++){
    const w=widths[col];
    for(let row=0;row<10;row++){
      const z=z0+row*zStep, stroke=.011+.015*(row%2);
      const chroma=mirrored[col], center=col===3;
      const color=from(trainPearl,trainAzure,chroma,+.74+(center?.057:stroke));
      const a=p.length/3;
      const bevel=center?.043:.124, seam=.009, end=.060;
      const outline=[
        [bevel,seam],[w-bevel,seam],[w-seam,end],[w-seam,zStep-end],
        [w-bevel,zStep-seam],[bevel,zStep-seam],[seam,zStep-end],[seam,end],
      ];
      p.push(x+w/2,.003,z+zStep/2);c.push(color.r,color.g,color.b);
      for(const [u,v] of outline){
        const k=center?1.008:1.055+.034*(.5-Math.abs(u/w-.5));
        p.push(x+u,.002,z+v);c.push(color.r*k,color.g*k,color.b*k);
      }
      for(let k=0;k<8;k++)ix.push(a,a+1+(k+1)%8,a+1+k);
    }
    x+=w;
  }
  const mid=widths[3]*.5, node=from(trainPearl,trainGold,.21,.66);
  for(let row=2;row<=8;row+=2){
    const z=z0+row*zStep;
    for(const x of [-mid,mid]){
      const a=p.length/3;
      p.push(x-.091,.001,z,x,.001,z-.066,x+.091,.001,z,x,.001,z+.066);
      for(let j=0;j<4;j++)c.push(node.r,node.g,node.b);
      ix.push(a,a+2,a+1,a,a+3,a+2);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('color',new Float32BufferAttribute(c,3));
  geo.setIndex(ix);geo.computeVertexNormals();
  const mat=new MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.40,side:DoubleSide});
  const plates=new Mesh(geo,mat);plates.name='Level machined metal deck with axial band and symmetric cut-corner billets';
  return plates;
}
