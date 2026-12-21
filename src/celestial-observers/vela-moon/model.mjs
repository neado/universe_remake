// Fictional frost pockets in a faulted rocky moon; all lengths are fractions of R.
// No map, illumination amplitude, or composition has been measured for this body.
const pi=Math.PI, tau=2*pi;
export const saturate=t=>Math.max(0,Math.min(1,t));
const smooth=(a,b,x)=>{const t=saturate((x-a)/(b-a));return t*t*(3-2*t)};
const bell=x=>Math.exp(-x*x),mix=(a,b,t)=>a+(b-a)*t;
function hash(x,y,z){let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1442695041)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function noise(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=x-i,g=y-j,h=z-k,a=f*f*(3-2*f),b=g*g*(3-2*g),c=h*h*(3-2*h);return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),a),mix(hash(i,j+1,k),hash(i+1,j+1,k),a),b),mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),a),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),a),b),c);}
let seed=812097;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
export const pits=[[-.41,.33,.245],[.7,.46,.16],[-.03,-.49,.20],[.51,-.18,.083],[-.7,-.25,.078]];
for(let i=0;i<62;i++)pits.push([tau*(rand()-.5),Math.asin(rand()*2-1),.032+.135*rand()**2]);
const centers=pits.map(([lon,lat,r])=>[Math.sin(lon)*Math.cos(lat),Math.sin(lat),Math.cos(lon)*Math.cos(lat),r]);

const scarps=[[-.61,.78,0,0,1],[.58,.67,.085,0,.82],[-.22,.56,-.13,-.28,.74],[.25,.35,.17,.32,.51],[-1.25,.35,-.10,.45,.4]];
const trough=lon=>.235*Math.sin(lon*1.52+.45)-.116*Math.sin(lon*2.7+.72)+.29*lon;
const offsetJogs=lon=>.027*Math.sin(lon*20)+.011*Math.sin(lon*43+.8);
export const frostPockets=[[-.38,.108],[.05,.112],[.55,.125]];

export function scarpBand(x,y,z){
 const lon=Math.atan2(x,z);
 // Stop short of the periodic sphere seam; use the existing mesh elsewhere.
 if(lon< -1.40||lon>1.35)return 0;
 const lat=Math.asin(Math.max(-1,Math.min(1,y))),line=trough(lon),jog=offsetJogs(lon);
 let weight=0;
 for(const [mid,half,off,slope,scale] of scarps){
  const along=1-smooth(.78,1.02,Math.abs(lon-mid)/half);
  if(!along)continue;
  // Includes the full ±.0125*scale lithology jog from frostSite.
  const dist=Math.abs(lat-line-off-(lon-mid)*slope-jog*scale);
  weight=Math.max(weight,along*(1-smooth(.037,.086,dist)));
 }
 return weight*smooth(-1.4,-1.22,lon)*(1-smooth(1.20,1.35,lon));
}

export function pocketEmission(x,y,z,site){
 const [e,,seam,,bed]=site;
 if(seam<.16||e>.004)return 0;
 const lon=Math.atan2(x,z);
 let lens=0;
 for(const [center,half] of frostPockets){
  const u=Math.abs(lon-center)/half;
  lens=Math.max(lens,1-smooth(.34,1,u));
 }
 // Pockets occupy recessed portions of the existing fault, never the
 // exposed crest as a continuous rim. Grain noise stays in the shader.
 const recessed=1-smooth(-.013,.004,e);
 return lens*smooth(.16,.62,seam)*recessed*(.68+.32*smooth(.19,.78,bed));
}

export function frostSite(x,y,z){
 const lon=Math.atan2(x,z),lat=Math.asin(Math.max(-1,Math.min(1,y)));
 const n=noise(5*x+9,5*y,5*z),broken=noise(17*x,17*y+2,17*z),grain=noise(43*x,43*y,43*z);
 let elev=.012*(n-.5)+.003*(broken-.5)+.0016*(grain-.5),ice=0,seam=0,scar=0;
 for(let i=0;i<centers.length;i++){const [a,b,c,r]=centers[i],ds=2*(1-(a*x+b*y+c*z));if(ds>r*r*2.45)continue;
  const d=Math.sqrt(Math.max(0,ds))/r+.055*(broken-.5)+.025*Math.sin(34*x+22*y);
  elev+=r*(-.19*(1-smooth(.50,.96,d))+.12*bell((d-.99)/.095)+.04*bell((d-.27)/.14));
  scar=Math.max(scar,.6*bell((d-1.01)/.12));ice=Math.max(ice,.32*(1-smooth(.45,.98,d))*(.3+.7*n));
 }
 // Finite echelon strands: a diagonal master trough with interrupted twin crests,
 // an offset second arm, and a shorter counter-branch. Not a tiled global network.
 const line=trough(lon);
 const jog=offsetJogs(lon)+.025*(broken-.5);
 for(const [mid,half,off,slope,scale] of scarps){
  const longitudinal=Math.abs(lon-mid)/half,finite=1-smooth(.72,1.0,longitudinal);if(finite===0)continue;
  const dist=lat-line-off-(lon-mid)*slope-jog*scale;
  const w=.047*scale*(1+.24*Math.sin(8*lon+off*19))*(.85+.15*finite);
  const relief=finite*(1+.42*(broken-.5)),v=dist/w;
  elev+=scale*relief*(-.056*bell(v*1.13)+.039*bell((v-1.15)/.49)+.021*bell((v+1.03)/.41));
  const lens=finite*bell(v/.91)*(.15+.85*smooth(.19,.73,broken*.72+n*.28));
  seam=Math.max(seam,lens);ice=Math.max(ice,.87*lens);scar=Math.max(scar,.7*finite*bell((Math.abs(v)-1.08)/.7));
 }
 return [elev,ice,seam,scar,n];
}
