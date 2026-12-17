import { BELT, project, rng } from './model.js';
import { boulder, noise, surface } from './relief.js';

const palettes = [
  [[38,138,199], [252,118,79]],
  [[73,87,207], [226,96,126]],
  [[31,144,143], [164,140,237]],
  [[132,53,104], [243,145,57]],
];

function bloom(ctx, x, y, radius, inner, outer = '#0000') {
  const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
  gradient.addColorStop(0,inner);
  gradient.addColorStop(1,outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
}

function sunburst(ctx, x, y, scale, field) {
  const amber = field.tint === 3;
  ctx.save();
  ctx.translate(x,y);
  ctx.globalCompositeOperation = 'lighter';
  bloom(ctx,0,0,scale*12, amber ? '#e7783b83' : '#45669b73');
  bloom(ctx,0,0,scale*5.5, amber ? '#ff9756a6' : '#5eaaff89');
  bloom(ctx,0,0,scale*2, amber ? '#ffe0be' : '#b9dcff');
  ctx.save();
  ctx.scale(1,.014);
  bloom(ctx,0,0,scale*12, amber ? '#ffd6a29c' : '#ceeaff82');
  ctx.restore();
  for (let j=0; j<6; j++) {
    ctx.rotate(Math.PI/6);
    ctx.save();
    ctx.scale(.024,1);
    bloom(ctx,0,0,scale*(j%2 ? 4.1 : 2.6),'#bde6ffba');
    ctx.restore();
  }
  // Diffraction spikes and an irregular backlit corona are artistic optics.
  const rand = rng(field.seed);
  for (let i=0; i<600; i++) {
    const a = i * Math.PI/300;
    const flare = 1 + .73*(noise(11*Math.cos(a),11*Math.sin(a))**3) + rand()*.21;
    ctx.strokeStyle = amber ? '#ffcc9233' : '#d4e8ff24';
    ctx.lineWidth = rand()*scale*.03+.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a)*scale*.88,Math.sin(a)*scale*.88);
    ctx.lineTo(Math.cos(a)*scale*flare,Math.sin(a)*scale*flare);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  const disc = ctx.createRadialGradient(0,0,0,0,0,scale*.92);
  disc.addColorStop(0, '#fff');
  disc.addColorStop(.71, amber ? '#ffffea' : '#faffff');
  disc.addColorStop(.97, amber ? '#ffe6be' : '#c3e7ff');
  disc.addColorStop(1, '#fff');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(0,0,scale*.92,0,2*Math.PI);
  ctx.fill();
  ctx.restore();
}

function giant(ctx, field, w, h) {
  const [px, py, r] = field.planet;
  const radius = h*r;
  ctx.save();
  ctx.translate(px*w, py*h);
  ctx.rotate(field.roll*.72);
  const rand = rng(field.seed);
  const ring = front => {
    for(let j=0; j<122; j++) {
      if (j>79 && j<89) continue;
      const a = 1.28+j*.009;
      ctx.strokeStyle = 'rgba(230,202,181,'+(rand()*.42+.07)+')';
      ctx.lineWidth = .009*radius;
      ctx.beginPath();
      ctx.ellipse(0,0,radius*a,radius*.201*a,0,front?0:Math.PI,front?Math.PI:2*Math.PI);
      ctx.stroke();
    }
  };
  ring(false);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0,0,radius,0,Math.PI*2);
  ctx.clip();
  ctx.fillStyle = '#7684a4';
  ctx.fillRect(-radius,-radius,2*radius,2*radius);
  for(let j=-radius; j<radius; j+=.8) {
    ctx.strokeStyle = j%19>9 ? '#cea88c44' : 'rgba(63,47,65,'+rand()*.32+')';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-radius,j);
    ctx.quadraticCurveTo(0,j+.24*(radius-Math.abs(j)),radius,j);
    ctx.stroke();
  }
  const side = field.sun[0] < px ? 1 : -1;
  const shade = ctx.createRadialGradient(.35*side*radius,-radius*.18,0,.35*side*radius,-radius*.18,radius*1.42);
  shade.addColorStop(0,'#080d1e');
  shade.addColorStop(.62,'#12172ded');
  shade.addColorStop(.79,'#423b565e');
  shade.addColorStop(.96,'#fed4a8c2');
  shade.addColorStop(1,'#ffede3');
  ctx.fillStyle = shade;
  ctx.fillRect(-radius,-radius,2*radius,2*radius);
  ctx.restore();
  ring(true);
  ctx.restore();
}

// Distant background is fixed for a measurement pair. The two palettes are
// illustrative dust emission and extinction, not real bandpasses.
function sky(field, w, h) {
  const canvas = surface(w,h), ctx = canvas.getContext('2d');
  const ratio = Math.min(1,1100/w,750/h);
  const tex = surface(Math.round(w*ratio),Math.round(h*ratio));
  const c = tex.getContext('2d'), pixels = c.createImageData(tex.width,tex.height);
  const rand = rng(field.seed), drift = field.seed*.78;
  const [cool, warm] = palettes[field.tint];
  const angle = .65-field.roll*.76;
  const co = Math.cos(angle), si = Math.sin(angle);
  for (let y=0; y<tex.height; y++) {
    for (let x=0; x<tex.width; x++) {
      const a = (x-.5*tex.width)/tex.height;
      const b = y/tex.height-.46;
      const u = (a*co+b*si)*2.12 + drift;
      const v = (b*co-a*si)*2.12;
      const s = noise(u*.86, v+drift);
      const tx = u+.26*noise(u*3,v*3);
      const ty = v+.31*noise(u*2,drift-v*2);
      let m = 0, amp = .46, f = 1.44;
      for (let k=0; k<8; k++) {
        m += amp*noise(tx*f,ty*f);
        amp *= .60; f *= 2.04;
      }
      const q = 1.06*v+(s-.5)*.72+(m-.56)*2.2;
      const dust = .12+1.35*Math.exp(-q*q*2.4);
      const filaments = Math.exp(-Math.abs(q-.061)*14)*.36 + Math.exp(-Math.abs(q+.41)*8)*.32;
      const glow = (dust*1.86*Math.max(0,m-.3)**1.82 + filaments)*(.34+.82*s);
      const heat = Math.min(1,Math.max(0, (noise(tx*.55,ty*.62+31)-.22)*1.82));
      const grain = rand()*3.3;
      const i = 4*(y*tex.width+x);
      for(let k=0; k<3; k++) {
        pixels.data[i+k] = (k===2?21:k===1?9:6) + grain
          + glow*(cool[k]*(1-heat)+warm[k]*heat)
          + Math.max(0,glow-.46)*103;
      }
      pixels.data[i+3] = 255;
    }
  }
  c.putImageData(pixels,0,0);
  ctx.drawImage(tex,0,0,w,h);
  ctx.globalCompositeOperation = 'lighter';
  const count = Math.min(12500, w*h*.008);
  for (let i=0; i<count; i++) {
    const x = rand()*w, y = rand()*h, strength = rand()**6, r = .46+strength*1.17;
    ctx.globalAlpha = .24+strength*.71;
    ctx.fillStyle = rand()<.2 ? '#ffe2c3' : '#d5e8ff';
    ctx.fillRect(x,y,r,r);
    if (i%136 === 0) {
      ctx.globalAlpha = .9;
      bloom(ctx,x,y,r*6,'#9dbbff87');
      ctx.fillStyle = '#d2ebffad';
      ctx.fillRect(x-r*3,y,r*6,.7);
      ctx.fillRect(x,y-r*3,.7,r*6);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (field.planet) giant(ctx,field,w,h);
  const apparent = .027 + (field.seed%11)*.003;
  sunburst(ctx,field.sun[0]*w, field.sun[1]*h, Math.min(w,h)*apparent,field);
  // Sub-pixel dust between bodies traces the local belt curvature.
  const mid = h*.459;
  for(let i=0; i<15400; i++) {
    const x = rand()*w, t = (x/w-.5);
    const thick = .021 + .093*Math.abs(t);
    const dy = (rand()+rand()+rand()-1.5)*thick;
    const y = mid + h*(t*field.roll+t*t*field.bend+dy);
    ctx.fillStyle = 'rgba(238,197,163,'+(.036+rand()*.32)+')';
    ctx.fillRect(x,y,.52+rand()*1.63,.6+rand());
  }
  return canvas;
}

export function prepare(field, w, h) {
  const backdrop = sky(field,w,h);
  const rand = rng(field.seed+175);
  const focal = Math.min(w*.86,h*1.11);
  const mid = h*.459, span = Math.min(h,w*.84);
  const phi = Math.atan2((field.sun[1]-.459)*h,(field.sun[0]-.5)*w);
  const light = [Math.cos(phi),Math.sin(phi),field.light];
  const atlas = Array.from({length:12},(_,i) =>
    boulder(i<8 ? 38 : 124,field.seed+19*i,.46+rand()*.49,rand()*Math.PI,light));
  const rocks = [];
  const add = (x,y,r,d,tex) => rocks.push({x, y, r, d, tex});
  const hero = (seed,r,squash,spin,crater) =>
    boulder(Math.max(120,Math.min(880,Math.round(r*2.15))),seed,squash,spin,light,crater);
  const radius = field.radius*span;
  add(.5*w,mid,radius,field.d,hero(field.seed,radius,field.squash,field.spin,field.crater));
  if (field.twin) {
    const r = radius*.66;
    add(.5*w-.242*span,mid-.143*span,r,field.d*1.35,hero(field.seed-3,r,.84,-.6));
  }
  if (field.flanks) {
    for (const side of [-1,1]) {
      const r = span*(side<0 ? .306 : .236);
      add(w*(.5+.39*side),mid+span*field.roll*.44*side,r,field.d*.66,
        hero(field.seed+side,r,.68,-.74*side));
    }
  }
  // Exactly 460 generated fragments including the tracked one. Depth is for
  // local stereo illustration only, not the game's annular radius.
  while(rocks.length<BELT.fragments) {
    const u = rand(), t = rand()*1.4-.7;
    const band = .025+.086*Math.abs(t)+.211*u**7;
    const y = mid+h*(field.roll*t+field.bend*t*t+(rand()+rand()+rand()-1.5)*band);
    const d = field.d*(.49+14*(1-u)**1.58);
    const r = span*(.002+rand()*.0037+u**13*(.005+rand()**2*.057));
    const x = (.5+t)*w;
    // Keep the central reticle clear even at the maximum baseline.
    const sweep = Math.abs(project(d,18,focal,1)-project(field.d,18,focal,1));
    if (d<field.d && Math.hypot(Math.max(0, Math.abs(t*w)-sweep),y-mid) < r+radius*.67) continue;
    add(x,y,r,d,atlas[(r>17 ? 8+Math.floor(rand()*4) : Math.floor(rand()*8))]);
  }
  const anchor = rocks[0];
  rocks.sort((a,b) => b.d-a.d);
  return {
    focal, mid,
    draw(ctx,side,baseline) {
      ctx.drawImage(backdrop,0,0);
      let measuredX;
      for (const rock of rocks) {
        const {x,y,r,d,tex} = rock;
        const cx = x+project(d,baseline,focal,side);
        if (cx+r<0 || cx-r>w || y+r<0 || y-r>h) continue;
        ctx.globalAlpha = Math.min(1, .53+1.87*field.d/d);
        ctx.drawImage(tex,cx-r,y-r,2*r,2*r);
        if (rock===anchor) measuredX = cx;
      }
      ctx.globalAlpha = 1;
      return measuredX;
    },
  };
}
