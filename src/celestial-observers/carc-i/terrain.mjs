// Seeded equirectangular cartography, not DEM data. r / g = height / reflectance,
// b / a = east and north slopes. Longitudes wrap; polar gradients are bounded.
const tau=Math.PI*2;
export function makeTerrain(width=2048) {
  const height=width>>1, size=width*height;
  let seed=0x4b45454c;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const h=new Float32Array(size), albedo=new Float32Array(size);
  // Smooth multiscale noise with periodic longitude. Fine structure is muted
  // toward the pole, avoiding pinched illumination at the texture singularity.
  for(let cells=8;cells<=width;cells*=2) {
    const rows=cells/2+1;
    const data=Float32Array.from({length:cells*rows},()=>random()-.5);
    const amp=.015 * (cells/8)**(-.69);
    for(let y=0;y<height;y++) {
      const fy=(y+.5)*cells/width, row=Math.floor(fy)*cells;
      let ty=fy%1;
      ty*=ty*(3-2*ty);
      const coslat=Math.sin((y+.5)*tau/width);
      for(let x=0;x<width;x++){
        const fx=(x+.5)*cells/width, ix=fx|0, other=(ix+1)%cells;
        let tx=fx-ix; tx*=tx*(3-2*tx);
        const lo=data[row+ix]*(1-tx)+data[row+other]*tx;
        const hi=data[row+cells+ix]*(1-tx)+data[row+cells+other]*tx;
        const t=(lo+(hi-lo)*ty)*coslat;
        const i=y*width+x;
        h[i]+=amp*t;
        albedo[i]+=(cells <= 32 ? .28 : .105)*t;
      }
    }
  }
  const norm=width/tau;
  function impact(longitude,latitude,radius,depth,ray=0) {
    const lat=latitude*tau/360;
    const ox=(longitude/360+.5)*width, oy=(latitude/360+.25)*width;
    const r=radius*norm, cos=Math.cos(lat);
    const iRadius=ray ? 3.7 : 1.45;
    const pad=Math.ceil(r*iRadius), span=Math.min(width/2,Math.ceil(pad/cos));
    const start= Math.max(0, Math.floor(oy)-pad);
    const end=Math.min(height-1, Math.floor(oy)+pad);
    const roll=random()*tau;
    for(let y=start;y<=end;y++) for(let x=Math.floor(ox)-span;x<Math.floor(ox)+span;x++) {
      const a=(x+.5-ox)*cos/r, b=(y+.5-oy)/r;
      const planar=Math.sqrt(a*a+b*b);
      if(planar>iRadius)continue;
      const i=y*width+((x+width)%width);
      const phi=Math.atan2(b,a)+roll;
      const d=planar*(1+.021*Math.sin(5*phi)+.013*Math.sin(13*phi)+.012*Math.cos(27*phi));
      if(d<1.45) {
        const floor=Math.min(1,Math.max(0,(.983-d)*2.3));
        const lip=Math.max(0,1-Math.abs(d-1)*4.7);
        const peak=radius>.097?Math.max(0,1-d*3.9):0;
        const terraces=radius>.07 ? .042*Math.sin(49*d)*floor*(1-floor)*4 : 0;
        h[i]+=depth*(lip*lip*.31 - floor*(.87+.13*floor) + peak*.81 + terraces);
        albedo[i]+=.18*lip-.071*floor+.23*peak;
      }
      if(ray && d>.92) {
        const streak=Math.max(0,.54*Math.cos(phi*27+Math.sin(phi*43)*.8)
          +.5*Math.sin(phi*45)+.41*Math.cos(phi*112));
        albedo[i]+=ray*((3.7-d)/2.78)**2*(.15+streak);
      }
    }
  }
  for(let i=0;i<97;i++)
    impact(random()*360-180,Math.asin(random()*1.91-.955)*360/tau,.025+random()*.094,.003+random()*.009);
  impact(-6,10,.242,.024,.24);
  impact(122,18,.138,.017,.68);
  impact(-91,-23,.281,.025,.04);
  impact(-75,-33,.202,.021);
  impact(143,-38,.193,.016,.22);
  impact(-146,58,.14,.019,.17);
  for(let i=0;i<8;i++)impact(15+i*5.3,-20-i*3.2+.55*Math.sin(i*1.9),.035+.029*random(),.0085);
  for(let i=0;i<19000;i++){
    const r=.0027+.027*random()**10;
    const lon=random()*360-180, lat=Math.asin(random()*1.992-.996)*360/tau;
    // Spare the fresh central peak and the youngest radial ejecta.
    if (r>.012 && (Math.hypot(lon+6,lat-10)<12 || Math.hypot(lon-122,lat-18)<11)) continue;
    impact(lon,lat,r,r*(.07+.14*random()));
  }
  const pixels=new Uint8ClampedArray(size*4);
  for(let y=0;y<height;y++){
    const c=Math.max(.15,Math.sin((y+.5)*tau/width));
    for(let x=0;x<width;x++){
      const i=y*width+x;
      pixels[4*i]=(h[i]+.05)*2550;
      pixels[4*i+1]=132+albedo[i]*154;
      pixels[4*i+2]=128+95*norm*.5*(h[y*width+(x+1)%width]-h[y*width+(x+width-1)%width])/c;
      pixels[4*i+3]=128+95*norm*.5*(h[Math.min(y+1,height-1)*width+x]-h[Math.max(y-1,0)*width+x]);
    }
  }
  return {pixels:new Uint8Array(pixels.buffer),width,height};
}
