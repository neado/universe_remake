import {common} from './relief.mjs';
const {tau,clamp,smooth,lerp}=common;
// Interpolate slopes as well as altitude, so a close pass has no block seams.
function sample(field,i,j,off,u,v){
  return lerp(lerp(field[i],field[j],u),lerp(field[i+off],field[j+off],u),v);
}
const ramp = [[11,25,59],[20,77,128],[42,159,178],[144,222,196],[246,213,133],[252,121,81]];
function tint(data, index, t, lum) {
  const c = clamp(t,0,.9999)*(ramp.length-1), a = Math.floor(c);
  for(let j=0; j<3; j++) data[index+j] = lum * lerp(ramp[a][j], ramp[a+1][j], c-a);
}

// Inverse orthographic projection; samples in body coordinates, not screen space.
// The rough silhouette and exaggerated tri-axial aspect are illustrative.
export function drawRock(ctx, surface, {x, y, r, longitude, light, channel, rectangular}) {
  const {width: w, height: h, east, north, dust, h: relief} = surface;
  const rx = r*1.13, ry = r*(rectangular ? .565 : .91);
  const left = Math.max(0, Math.floor(x-rx*1.12)), top = Math.max(0, Math.floor(y-ry*1.12));
  const outW = Math.min(ctx.canvas.width-left, Math.ceil(rx*2.24));
  const outH = Math.min(ctx.canvas.height-top, Math.ceil(ry*2.24));
  const img = ctx.getImageData(left,top,outW,outH), a=img.data;
  const sx = Math.sin(light*tau/360)*.96, sy=.28, sz=Math.cos(light*tau/360)*.96;
  const origin = longitude / 360 + .5;
  for(let row = 0; row<outH; row++) {
    const v = (y-top-row)/ry;
    for(let col=0; col<outW; col++) {
      const u = (left+col-x)/rx, k = (row*outW+col)*4;
      let lat, lon, px, py, pz;
      if (rectangular) {
        if (Math.abs(u)>1 || Math.abs(v)>1) continue;
        lat=v*Math.PI*.5; lon=u*Math.PI;
        px = Math.sin(lon)*Math.cos(lat); py=Math.sin(lat); pz=Math.cos(lon)*Math.cos(lat);
      } else {
        const d=u*u+v*v;
        if(d>1.21) continue;
        const az = Math.atan2(v,u);
        const edge = 1 + d * (.028*Math.cos(3*az+.011*longitude) + .026*Math.sin(5*az+.006*longitude)
          + .013*Math.cos(9*az-.019*longitude) + .004*Math.sin(41*az) + .002*Math.sin(103*az));
        if (d>=edge*edge) continue;
        px=u/edge; py=v/edge; pz=Math.sqrt(1-px*px-py*py);
        lat=Math.asin(py); lon=Math.atan2(px,pz);
      }
      const xx = w * (origin+lon/tau+1) % w, yy = clamp(h*(.5-lat/Math.PI),0,h-1);
      const row0 = Math.floor(yy), col0 = Math.floor(xx);
      const i = row0*w+col0, j = col0===w-1 ? i+1-w : i+1;
      const off = row0===h-1 ? 0 : w, fx=xx-col0, fy=yy-row0;
      const altitude=sample(relief,i,j,off,fx,fy);
      const cl=Math.cos(lon), sl=Math.sin(lon), cz=Math.cos(lat);
      const de=sample(east,i,j,off,fx,fy)*.72, dn=sample(north,i,j,off,fx,fy)*.72;
      const length=Math.sqrt(1+de*de+dn*dn);
      const lx=px-cl*de+sl*py*dn, ly=py-cz*dn, lz=pz+sl*de+cl*py*dn;
      const rawIncidence=(lx*sx + ly*sy + lz*sz)/length, sunward=px*sx+py*sy+pz*sz;
      const incidence=Math.max(0,rawIncidence) * smooth(clamp((sunward+.085)/.17));
      const shade = .85 + .19 * sample(dust,i,j,off,fx,fy) + clamp(altitude*1.45,-.16,.14);
      if(channel==='relief'||rectangular){
        const elevation = altitude*5.3+.51;
        const isoline = Math.abs((altitude*52+30)%1 - .5)<.047 ? .73 : 1;
        tint(a,k, elevation, isoline * (.78 + .30*clamp((.7*dn-.65*de+.6)/length,-1,1)));
      } else if (channel==='sun') {
        tint(a,k,incidence,.73+.26*shade);
      } else {
        const direct = Math.sqrt(incidence) * shade, fill = (.55+.4*(1-pz)+.26*lx)*shade;
        const bounce = Math.max(0, lx*.85+ly*.3+lz*.05)/length;
        a[k] = 248*direct + 19*fill + 6*bounce;
        a[k+1] = 199*direct + 27*fill + 17*bounce;
        a[k+2] = 158*direct + 44*fill + 34*bounce;
      }
      a[k+3]=255;
    }
  }
  ctx.putImageData(img,left,top);
}
