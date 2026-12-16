const PI=Math.PI,s=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(x,y,z)=>{const f=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453123;return f-Math.floor(f);};
function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z), a=s(0,1,x-i),b=s(0,1,y-j),c=s(0,1,z-k);
 const mix=(m,n,w)=>m+(n-m)*w;
 return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),a),mix(hash(i,j+1,k),hash(i+1,j+1,k),a),b),
 mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),a),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),a),b),c);
}
const nrm=(x,y,z)=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];};
const SHAPE=[
 [-.47,.20,.88,.202,.115,1.37],[-.235,.102,.967,.111,.082,.92],
 [-.069,.009,.995,.073,.055,.84],[.066,-.056,.99,.102,.074,1.11],
 [.25,-.13,.95,.154,.100,1.42],[.487,-.213,.85,.184,.105,.81],
 [-.65,.44,.61,.152,.053,1.13],[-.382,.603,.698,.104,.037,.77],
 [ .05,.545,.839,.170,.059,1.31],[.476,.407,.78,.129,.054,.85],
 [.239,.666,.70,.076,.034,1.02],[.69,.19,.69,.113,.041,1.14],
 [-.57,-.55,.59,.180,.065,.89],[-.20,-.63,.75,.116,.060,1.21],
 [.18,-.505,.84,.155,.045,1.03],[.65,-.52,.52,.115,.052,.96],
 [.58,.28,-.77,.141,.063,1.14],[-.28,.42,-.86,.193,.074,.87],
 [.06,-.64,-.77,.105,.047,1.20],
];
const PITS=SHAPE.map(([a,b,c,r,d,e],i)=>({p:nrm(a,b,c),r,d,e,phase:i*2.399}));
for(let i=0;i<112;i++){
 const y=1-2*(i+.5)/112, a=(i*2.399963229728653)+.18*hash(i,1,7), l=Math.sqrt(1-y*y);
 const r=.023+.048*hash(i,7,9)**1.67;
 PITS.push({p:[Math.cos(a)*l,y,Math.sin(a)*l],r,d:r*(.21+.21*hash(i,4,1)),e:.78+.62*hash(i,5,17),phase:a});
}
export function sampleSurface(x,y,z){
 const f=noise(3*x+5,3*y+4,3*z-9)-.5, g=noise(7*x-2,7*y+7,7*z+5)-.5;
 const b=1+.135*f+.058*g-.20*Math.max(0,.78*(-x)+.58*y-.23*z)**9
    -.155*Math.max(0,.6*x+.369*y+.71*z)**8+.108*Math.max(0,.83*x-.50*y+.10*z)**6;
 const bulk=[b*(1.17*x+.16*y+.07*z),b*(.781*y-.06*x),b*(.91*z+.074*x)];
 const grit=noise(39*x-4,39*y+6,39*z+2)-.5;
 let hollow=0, rim=0;
 for(const {p,r,d,e,phase} of PITS){
  const u=(x-p[0])/r,v=(y-p[1])/r,w=(z-p[2])/r;
  if(Math.abs(u)>1.65||Math.abs(v)>1.8||Math.abs(w)>1.55)continue;
  const a=Math.atan2(v+.31*w,u+.08*w);
  const dist=Math.hypot(u/Math.sqrt(e),v*Math.sqrt(e),w) + .069*Math.sin(4*a+phase)+.059*Math.cos(7*a-phase)+.16*g;
  if(dist>1.18)continue;
  const edge=.35+.65*s(-.7,.78,Math.sin(2.2*a+phase)+1.5*g);
  const recess=d*(1-s(.18,.94,dist))*(.81+.19*Math.cos(a+phase));
  hollow=Math.max(hollow,recess);
  rim=Math.max(rim,d*.30*edge*(1-s(.028,.185,Math.abs(dist-.96))));
 }
 const fold=.066*Math.exp(-Math.pow((y+.44*x-.12+.10*Math.sin(x*5.2))/.087,2))
    *s(.15,.86,z)*s(-.53,-.22,x)*(1-s(.51,.81,x))*(.80+.2*Math.sin(9*x-6*y));
 const crinkle=.043*g+.016*grit+.016*(noise(18*x+3,18*y,18*z)-.5);
 const relief=bulk.map((v,i)=>v+[x,y,z][i]*(fold+crinkle+rim-hollow));
 return {bulk,relief,hollow,grit};
}
