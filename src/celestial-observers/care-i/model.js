// Deterministic didactic endmembers; not a radiative-transfer retrieval.
export const CHANNELS = Object.freeze({
  continuum: { title: '1.30 µm · 连续谱', sil: 0 },
  ice15: { title: '1.50 µm · 水冰吸收', sil: .46 },
  ice20: { title: '2.00 µm · 水冰吸收', sil: .86 },
  depth: { title: '2.00 µm · 归一化带深', sil: .86 },
});
export const SITES = Object.freeze([
  { id:'frost', title:'A · 霜原', x:-.46,y:-.38 },
  { id:'ridge', title:'B · 冰脊', x:.37,y:-.22 },
  { id:'linea', title:'C · 暗纹', x:.17,y:.326 },
]);
const limit=v=>Math.max(0,Math.min(1,v));
const noise=(x,y)=> {
  const s = n => { const q=Math.sin(n*127.1+311.7)*43758.5453123; return q-Math.floor(q); };
  const i=Math.floor(x), j=Math.floor(y);
  const smooth=t=>t*t*(3-2*t), a=smooth(x-i),b=smooth(y-j);
  return (s(i+j*197)*(1-a)+s(i+1+j*197)*a)*(1-b)+(s(i+(j+1)*197)*(1-a)+s(i+1+(j+1)*197)*a)*b;
};
export function geology(x,y) {
  const fine=noise(x*27+10,y*27+4), broad=noise(x*3+7,y*3+9);
  const z=y-.50+.34*x+.073*Math.sin(11*x)+.065*Math.sin(4*x);
  const w=x-.29-.36*y+.10*Math.sin(7*y+1);
  const dark=.73*Math.exp(-Math.pow(z/.048,2))+.25*Math.exp(-Math.pow((z-.14)/.035,2));
  const crest=.38*Math.exp(-Math.pow(w/.24,2));
  const vein=.035*Math.pow(Math.max(0,Math.sin(25*z+5*broad)),11);
  return { texture: limit(.63*broad+.37*fine+vein), dark, crest };
}
export function measure(material, grain, cover, channel) {
  const g=limit((.28+.52*limit(grain))*(.55+.50*material.texture)+material.crest);
  const c=limit((.06+material.dark)*limit(cover));
  const iceContinuum=.91-.23*g+.08*(material.texture-.50);
  const particleContinuum=.19+.14*material.texture;
  const inBand=CHANNELS[channel].sil;
  const iceRatio=Math.exp(-(0.27+1.6*g)*inBand);
  // Unresolved dark patches dilute band depth because their spectrum is smooth.
  const cont=(1-c)*iceContinuum+c*particleContinuum;
  const refl=(1-c)*iceContinuum*iceRatio+c*particleContinuum*(1+.14*inBand);
  return { cont,refl,depth:1-refl/cont,grain:g,cover:c };
}
