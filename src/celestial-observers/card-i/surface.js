// Synthetic height / reflectance atlas. Texture coordinates wrap along longitude;
// no measured surface or map of Argos I exists.
export const mapWidth = 1536;
export const mapHeight = mapWidth / 2;

export function makeSurface(seed = 0x1704ad) {
  const w = mapWidth, h = mapHeight, n = w*h;
  const elev = new Float32Array(n);
  const rock = new Float32Array(n);
  const random = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296);
  const smooth = x => x*x*(3-2*x);
  const mix = (a,b,t) => a+(b-a)*t;
  // Tileable value noise. The large and small scale components use the same
  // realization in both relief and albedo so grazing light reveals the strata.
  for (let m=8; m<=1024; m*=2) {
    const count=m*m/2;
    const f=Float32Array.from({length:count},()=>random()*2-1);
    const scale=m/w, weight=Math.pow(8/m,0.61);
    for (let j=0;j<h;j++) {
      const y=j*scale, iy=Math.floor(y), row=iy*m, row2=(row+m)%count;
      const v=smooth(y-iy);
      for (let i=0;i<w;i++) {
        const x=i*scale, a=Math.floor(x), b=(a+1)%m, u=smooth(x-a);
        const z=mix(mix(f[row+a],f[row+b],u),mix(f[row2+a],f[row2+b],u),v);
        const k=j*w+i;
        elev[k]+=weight*(z+.34*Math.abs(z));
        rock[k]+=weight*(.75*z+.43*Math.abs(z));
      }
    }
  }
  // Several resolved impact structures, smaller bowls and a chain of pits.
  function basin(cx,cy,r) {
    const aspect=Math.max(.15,Math.cos(Math.PI*(cy/h-.5)));
    const dx=Math.ceil(1.8*r/aspect),dy=Math.ceil(1.8*r);
    const relief=Math.min(1,Math.sqrt(r/34));
    const phase=random()*6.28;
    for (let y=Math.max(0,cy-dy);y<=Math.min(h-1,cy+dy);y++) {
      for (let x=cx-dx;x<=cx+dx;x++) {
        const xx=(x-cx)*aspect, yy=y-cy;
        const k=y*w+(x+w)%w;
        const d=Math.sqrt(xx*xx+yy*yy)/r+.027*elev[k]+.02*Math.cos(phase+6*Math.atan2(yy,xx));
        if (d>1.7) continue;
        const floor=Math.max(0,1-d*d);
        const rim=Math.exp(-((d-1)**2)*110);
        const crown=r>15 ? Math.exp(-d*d*60) : 0;
        const apron=Math.max(0,1-Math.abs(d-1.14)*2);
        elev[k]=elev[k]*(1-.56*floor)+relief*(.66*rim-.99*floor+.47*crown+.16*apron);
        rock[k]+=relief*(.39*rim-.42*floor+.18*apron);
      }
    }
  }
  [[763,492,67],[947,322,45],[550,260,87],[1190,546,55],[341,266,53],[219,505,37],
   [834,612,36],[1310,411,31],[1413,331,49],[444,547,65]].forEach(p=>basin(...p));
  for (let j=0;j<4600;j++) {
    const y=Math.floor(h*(.5+Math.asin(random()*2-1)/Math.PI));
    const r=1.6+Math.pow(random(),6)*21;
    if(Math.abs(y-h/2)>12 && y>2*r && h-y>2*r) basin(Math.floor(random()*w),y,r);
  }
  // Re-sample the *same* relief field on tangent discs at the two poles.
  // Equirectangular texels otherwise converge to visible radial streaks.
  function polar(field,x,y) {
    const i=Math.floor(x), j=Math.floor(y), k=j*w+i;
    return mix(mix(field[k],field[k+1],x-i),mix(field[k+w],field[k+w+1],x-i),y-j);
  }
  const data=new Uint8Array(n*4);
  const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
  for(let j=0;j<h;j++) {
    const lat=Math.PI*(j/h-.5), rho=Math.cos(lat), cap=smooth(Math.max(0,Math.min(1,(.35-rho)/.21)));
    for(let i=0;i<w;i++){
      const k=j*w+i, u=i/w;
      let z=elev[k], material=rock[k];
      if (cap>0) {
        const x=(lat>0?1030:450)+rho*w/(2*Math.PI)*Math.cos(u*2*Math.PI);
        const y=(lat>0?260:526)+rho*w/(2*Math.PI)*Math.sin(u*2*Math.PI);
        z=mix(z,polar(elev,x,y),cap);
        material=mix(material,polar(rock,x,y),cap);
      }
      const belt=Math.exp(-Math.abs(lat+.008*Math.sin(6*Math.PI*u)+.005*rock[k])*35);
      const lamina=.5+.5*Math.cos(900*lat+6*rock[k]+3*Math.sin(6*Math.PI*u));
      data[4*k]=byte(127+45*z+16*belt*lamina);
      data[4*k+1]=byte(142+51*material+(random()-.5)*23*(1-cap));
      data[4*k+2]=byte(255*belt*(.65+.35*lamina));
      data[4*k+3]=255;
    }
  }
  return data;
}
