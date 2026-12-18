// A deliberately local fissure/splay field rather than a Voronoi crack on every plate.
// All coordinates are radians on a fictional basalt planet, not surveyed geology.
const {abs,min,max,sin,cos,exp}=Math;
export const clamp=(v,l=0,h=1)=>min(h,max(l,v));
const smooth=(a,b,t)=>{const s=clamp((t-a)/(b-a));return s*s*(3-2*s)};
export function spine(t){return .21*t+.11*sin(t*3+.4)+.045*sin(10*t-.6)+.014*sin(26*t);}
export function relief(lon,lat){
  const meander=spine(lon);
  const end=(a,b)=>smooth(a,a+.16,lon)*(1-smooth(b-.18,b,lon));
  const lens=exp(-((lon-.08)**2)/.036),shoulder=exp(-((lon+.54)**2)/.075);
  const w=(.031+.046*lens+.027*shoulder+.009*sin(21*lon+.4))*end(-1.44,1.17);
  const raw=lat-meander;
  // A second oblique fault joins the primary; short side vents terminate inland.
  const wing=lat-(.19-.31*lon+.059*sin(6.4*lon));
  const w2=.018*end(-.79,.46)*(.74+.26*sin(13*lon));
  const branch=lat-(meander-.39*(lon+.57)-.042*sin((lon+.57)*13));
  const w3=.014*end(-.65,-.03);
  const field=(d,width)=>width>.0005 ? abs(d)/width : 12;
  const dist=min(12,field(raw,w),field(wing,w2),field(branch,w3));
  const strip=exp(-min(abs(raw),abs(wing)+.10)*8);
  const islands=max(0,1-(lon-.08)**2/.0095-(raw-.014)**2/.00035)*.86;
  const terrace=.009*(.5+.5*sin(4*lon+8*lat+.8*sin(9*lat)))+.006*cos(lon*11-lat*6);
  const cut=1-smooth(.56,1.24,dist);
  const banks=exp(-((min(8,dist)-1.45)**2)/.65)*(.012+.012*max(0,sin(17*lon+lat*4)));
  const bed=.031+terrace+banks-.024*cut;
  return {dist:clamp(dist+islands*1.9,0,10),heat:strip,bed,lid:.017*(1-smooth(.07,1.25,dist))*(1-islands),w};
}
