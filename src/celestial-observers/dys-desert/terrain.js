const mix=(x,y,k)=>x+(y-x)*k;
const smooth=x=>x*x*(3-2*x);
const step=(a,b,x)=>smooth(Math.max(0,Math.min(1,(x-a)/(b-a))));
function random(n){
 n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,y,z,f){
 x*=f;y*=f;z*=f;
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=smooth(x-i),t=smooth(y-j),u=smooth(z-k);
 const p=i+337*j+337*337*k,q=p+337*337;
 return mix(mix(mix(random(p),random(p+1),s),mix(random(p+337),random(p+338),s),t),
   mix(mix(random(q),random(q+1),s),mix(random(q+337),random(q+338),s),t),u)-.5;
}
// A common breach feeds a pair of offset lobes. Around the mesa the
// runout separates into two unequal toes. Upper values are radial offsets.
function runout(x,y,b,c,d,e,dist){
 const t=(.238-y)/.365;
 if(t<=0||t>1.12)return [0,0];
 const axis=-.036+.040*t+.016*Math.sin(5.6*t-.74);
 const width=.046+.174*step(.00,.98,t);
 const u=(x-axis+.010*b+.005*c+.002*d)/width;
 const edge=Math.abs(u)+.094*c+.028*d+.012*e;
 const toe=t+.146*u*u+.113*u+.016*Math.sin(9*u+1.1)+.034*b+.025*c+.009*d;
 const mask=step(.025,.255,t)*(1-step(.855,1.01,edge))*(1-step(.910,1.04,toe))*step(.85,1.13,dist);
 const rib= Math.sin(28*u+1.7*b+.68*c)+.49*Math.sin(63*u+3.5*c-6*t+.70*d);
 const ripple=step(.55,.88,t)*(.0011*Math.sin(67*toe+3*c)+.0004*Math.sin(102*toe));
 const h=mask*(.028-.013*t+.00105*rib+.004*c+.0015*d+.00081*e+ripple);
 // Virtual sectioning cut only; the common apron is left in place
 // upstream when hiding the right branch.
 return [h*(1-step(-.008,.028,x-.12*y)*step(.28,.49,t)),h];
}
// Three radius fields. The scalloped north wall and mesa are common to
// the substrate, partial deposit, and full deposit.
export function sample(x,y,z){
 const a=noise(x,y,z,5),b=noise(y,z,x,12),c=noise(x,z,y,29),d=noise(y,x,z,67),e=noise(z,y,x,144);
 const broad=noise(y,x,z,2.8);
 const sheets=.016*(.35-Math.abs(b+.43*c))+.009*(.32-Math.abs(c+.34*d));
 const rock=.042*a+.022*b+sheets+.006*d+.0027*e;
 const tone=.50+.68*broad+.38*a+.41*b+.20*c+.22*d+.11*e;
 const r=1+rock;
 if(z<.42)return [r,r,r,tone];
 const span=step(.48,.82,z);
 const axis=-.023*Math.sin(7*x-1.49)-.040*x+.023*b+.011*c+.005*d+.002*e;
 const branch=.058*Math.sin(8*x+1.49)+.122;
 const gap=.125+.04*a+.033*b+.019*c;
 // One irregular recess in the north wall.
 const head=Math.max(0,1-Math.pow((x+.039+.012*c)/.127,2));
 const north=gap+.103*head+.013*c, south=gap+.107+.022*Math.sin(17*x);
 const v=y-axis;
 const edge=Math.max(v-north,-v-south);
 const bench=.008*step(-.043,-.019,edge+.007*d+.009*c)+.012*step(.007,.034,edge+.009*c);
 const lower=step(-.082,.032,edge);
 const basin=-.086+.012*b+.006*c+.004*d+.002*e;
 const saddle=(1-step(.26,.46,Math.abs(x)))*step(.025,.135,Math.abs(y));
 const wall=mix(basin,rock-.020,lower)+bench+.004*d*saddle+.0014*e*saddle;
 const cut=step(.26,.42,Math.abs(x))*(1-step(.009,.086,Math.abs(y-branch+.053*c+.024*d)));
 const dist=Math.hypot((x+.001-.16*y+.010*c+.004*d)/.054,(y+.027+.012*c-.004*d)/.081);
 const mesa=(1-step(.47,1.1,dist))*.034+(1-step(.52,.847,dist+.13*c))*.015;
 const bed=1+mix(rock,wall+mesa-.028*cut,span);
 const [partial,full]=runout(x,y,b,c,d,e,dist);
 return [bed,bed+partial,bed+full,tone-.11*(1-lower)*span-.19*mesa/.049];
}
