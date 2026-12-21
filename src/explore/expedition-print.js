// Called after the normal flight render, before WebGL releases its frame.
// Keep at most one small image per route waypoint, separate from save data.
const cache = new Map();
const key = (route,n) => 'atlas.explore.film.v1.' + route.id + '.' + n;
function frame(route,n) {
  const id = key(route,n);
  if (cache.has(id)) return cache.get(id);
  try {
    const data = localStorage.getItem(id);
    if (data?.startsWith('data:image/jpeg;base64,') && data.length < 220000) return data;
  } catch { /* storage disabled */ }
  return null;
}

export function rewindFilm(route) {
  for (let n=0;n<9;n++) {
    const id = key(route,n);
    cache.set(id,null);
    try { localStorage.removeItem(id); } catch {}
  }
}

export function recordFrame(route,n,source) {
  try {
    const canvas = document.createElement('canvas');
    // Keep the actual camera frame. Cropping a tall viewport to 16:9 here
    // permanently lost the ship near the lower third of the picture.
    const scale = Math.min(512/source.width,600/source.height,1);
    canvas.width = Math.max(1,Math.round(source.width*scale));
    canvas.height = Math.max(1,Math.round(source.height*scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    const id = key(route,n);
    const data = canvas.toDataURL('image/jpeg',.83);
    if (!data.startsWith('data:image/jpeg;base64,')) return;
    cache.set(id,data);
    if (data.length < 220000) localStorage.setItem(id,data);
  } catch { /* optional photos must never interrupt flight or saving */ }
}

function drawFrame(ctx,img,x,y,width,height) {
  const scale=Math.min(width/img.width,height/img.height);
  const w=img.width*scale, h=img.height*scale;
  if (width-w>1 || height-h>1) {
    // A soft colour sampled from the frame fills any margins when the
    // pilot changes orientation or continues a saved trip on another screen.
    const tint=document.createElement('canvas');
    tint.width=tint.height=4;
    tint.getContext('2d').drawImage(img,0,0,4,4);
    ctx.save();
    ctx.globalAlpha=.36;
    ctx.drawImage(tint,x,y,width,height);
    ctx.restore();
  }
  ctx.drawImage(img,Math.round(x+(width-w)/2),Math.round(y+(height-h)/2),Math.round(w),Math.round(h));
}

export async function savePrint(route,book) {
  const frames = await Promise.all(Array.from({length:9},async (_,n) => {
    const src = frame(route,n);
    if (!src) return null;
    const img = new Image();
    img.src = src;
    try { await img.decode(); return img; } catch { return null; }
  }));
  const sheet = document.createElement('canvas');
  const present=frames.filter(Boolean);
  const portrait=present.length>0 && present.every(img=>img.width<img.height);
  const width=portrait?300:512, height=portrait?576:288;
  sheet.width = 144+3*width;
  sheet.height = 496+3*height;
  const ctx = sheet.getContext('2d');
  const gold = '#e7c695', fog = '#b6cbd8', white = '#f2f6fa';
  const mono = 'Consolas,monospace';
  function label(text,x,y,size,color,font='sans-serif') {
    ctx.font = size+'px '+font;
    ctx.fillStyle = color;
    ctx.fillText(text,x,y);
  }
  ctx.fillStyle = '#08111d';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle = '#4b5a6a';
  ctx.fillRect(64,151,sheet.width-128,1);
  ctx.fillRect(64,sheet.height-95,sheet.width-128,1);
  label('A T L A S   D R I F T    /    F L I G H T   L O G',64,50,18,gold,mono);
  label(route.title,60,122,54,white,'SimSun,serif');
  label('深空远航    /    09 航点',sheet.width-340,111,23,fog);
  for (const [i,img] of frames.entries()) {
    const x = 64+(width+8)*(i%3), y = 180+(height+77)*Math.floor(i/3);
    const entry = book.get(route.legs[Math.floor(i/3)][0]);
    if (img) drawFrame(ctx,img,x,y,width,height);
    else {
      ctx.fillStyle = '#101f32';
      ctx.fillRect(x,y,width,height);
      label('未留存影像',x+width/2-55,y+height/2+8,22,fog);
    }
    label('0'+(i+1),x+2,y+height+40,22,gold,mono);
    label(entry.stops[i%3],x+52,y+height+40,23,white);
    label(entry.label,x+width-87,y+height+40,19,fog);
  }
  label('E L Y S A N T H E M    ✦    个人飞行记录',64,sheet.height-40,20,gold,mono);
  label('游戏实景  /  科幻演绎',sheet.width-284,sheet.height-40,20,fog);
  const file = await new Promise(resolve=>sheet.toBlob(resolve,'image/png'));
  if (!file) throw Error('Cannot encode print');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'ATLAS-DRIFT-'+route.id+'.png';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  return present.length;
}
