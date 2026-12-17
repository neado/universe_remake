import { quad, geology, mesh, shade, finish } from './relief.mjs';

export const stations = [
  // camera radius, elevation from nadir in tangent units, roll,
  // field angle, local longitude/latitude, light offset x/y/z, relief
  ['日出断崖',1.165,.873,-16,48,3,-12, .37,.22,-1,.035],
  ['赤道潮沟',1.43,.51,28,43,36,-14, -.7,.45,.32,.034],
  ['凝壳群岛',1.06,.42,18,54,22,3, -.45,.02,.14,.021],
  ['薄暮弧',2.74,.0,-15,55,22,31, -.376,.172,-1,.018],
  ['旧陆边界',1.29,.77,-8,42,-66,-24, -.62,.1,.26,.037],
  ['夜侧裂隙',1.095,.898,4,52,-23,-25, -.2,.65,-1,.038],
  ['熔池中脊',1.12,.115,-40,48,1,-11, .46,.2,.3,.025],
  ['反照半球',2.12,.06,25,53,-52,-9, -.85,.54,.48,.017],
];
const rad = Math.PI/180;
const { cos, sin }=Math;
const orient=(x,y)=> [cos(x),0,-sin(x),-sin(x)*sin(y),cos(y),-cos(x)*sin(y),sin(x)*cos(y),sin(y),cos(x)*cos(y)];
const aim=(x,y,z,roll,tilt)=>{
  const u=x*cos(roll)-y*sin(roll),v=x*sin(roll)+y*cos(roll),l=Math.hypot(x,y,z);
  return [u/l,(v*cos(tilt)-z*sin(tilt))/l,(v*sin(tilt)+z*cos(tilt))/l];
};
function noise(){
  const a=new Uint8Array(512*512*4);
  let seed=7638;
  for(let i=0;i<a.length;i++){
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5; a[i]=seed&255;
  }
  for(let y=0;y<512;y++) for(let x=0;x<512;x++)
    a[(y*512+x)*4+1]=a[(((y+17)&511)*512+((x+37)&511))*4];
  return a;
}
export function openSurvey(canvas){
  const g=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true});
  if(!g) throw new Error('需要 WebGL 2');
  const programs=[];
  const shader=(type,source)=>{
    const s=g.createShader(type);g.shaderSource(s,source);g.compileShader(s);
    if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(s));
    return s;
  };
  const link=(v,f)=>{
    const p=g.createProgram();
    for(const s of [shader(g.VERTEX_SHADER,v),shader(g.FRAGMENT_SHADER,f)]){
      g.attachShader(p,s);g.deleteShader(s);
    }
    g.linkProgram(p);
    if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));
    programs.push(p);
    return p;
  };
  const sample=link(quad,geology),project=link(mesh,shade),compose=link(quad,finish);
  const textures=[0,1,2].map(()=>g.createTexture());
  const fb=g.createFramebuffer(),depth=g.createRenderbuffer();
  const tex=(unit,w,h,data=null)=>{
    g.activeTexture(g.TEXTURE0+unit);
    g.bindTexture(g.TEXTURE_2D,textures[unit]);
    for(const wrap of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D,wrap,unit===0?g.REPEAT:g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,unit!==0?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,data);
  };
  tex(0,512,512,noise());
  let W,H,M,N,cachedTerrain;
  function draw({view=0,dx=0,dy=0,mode=0,cutoff=1600,quality=1}={}){
    const [label,r,b,angle,fov,lon,lat,x,y,z,height]=stations[view];
    const scale=Math.min(quality,1920/Math.max(canvas.clientWidth,canvas.clientHeight));
    const w=Math.max(2,Math.round(canvas.clientWidth*scale)),h=Math.max(2,Math.round(canvas.clientHeight*scale));
    const roll=angle*rad,tilt=Math.asin(1/r)*b;
    const solar=aim(view===0?Math.min(x,.28*w/h):x,y,z,roll,tilt);
    const frame=orient((lon+dx)*rad,(lat+dy)*rad);
    const focal=(r > 2 ? Math.min(1.,w/h*.94):1.)/Math.tan(fov*rad*.5);
    if(W!==w||H!==h){
      canvas.width=W=w;canvas.height=H=h;
      M=Math.ceil(w*1.04);N=Math.ceil(h*1.04);
      tex(1,M,N);tex(2,w,h);
      g.bindRenderbuffer(g.RENDERBUFFER,depth);
      g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h);
    }
    const use=(p,unit,width,height)=>{
      g.useProgram(p);
      g.bindFramebuffer(g.FRAMEBUFFER,unit?fb:null);
      if(unit){
        g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,textures[unit],0);
        g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,unit===2?depth:null);
        if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
      }
      g.viewport(0,0,width,height);
      const u=k=>g.getUniformLocation(p,k);
      g.uniform2f(u('resolution'),w,h);
      g.uniform3f(u('eyeState'),r,tilt,roll);
      g.uniform3f(u('optics'),focal,heightScale,.046);
      g.uniform3fv(u('sun'),solar);
      g.uniformMatrix3fv(u('surface'),false,frame);
      g.uniform1i(u('mode'),mode);
      g.uniform1f(u('cutoff'),cutoff/2500);
      g.uniform1i(u('noiseTex'),0);
      g.uniform1i(u('field'),1);
      g.uniform1i(u('picture'),2);
    };
    const heightScale=height*.56;
    const key=[view,dx,dy,w,h].join('/');
    if(cachedTerrain!==key){
      use(sample,1,M,N);
      g.drawArrays(g.TRIANGLES,0,3);
      g.activeTexture(g.TEXTURE1);
      g.generateMipmap(g.TEXTURE_2D);
      cachedTerrain=key;
    }
    use(project,2,w,h);
    g.enable(g.DEPTH_TEST);
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,M*2,N-1);
    g.disable(g.DEPTH_TEST);
    g.activeTexture(g.TEXTURE2);
    g.generateMipmap(g.TEXTURE_2D);
    use(compose,0,w,h);
    g.drawArrays(g.TRIANGLES,0,3);
    if(g.getError()!==g.NO_ERROR)throw new Error('draw');
    return label;
  }
  function read(x=.5,y=.5){
    const pixel=new Uint8Array(4);
    g.bindFramebuffer(g.FRAMEBUFFER,fb);
    g.readPixels(Math.min(W-1,Math.max(0,Math.floor(x*W))),Math.min(H-1,Math.max(0,Math.floor((1-y)*H))),1,1,g.RGBA,g.UNSIGNED_BYTE,pixel);
    g.bindFramebuffer(g.FRAMEBUFFER,null);
    return pixel[3]?Math.round(pixel[3]*2500/255):null;
  }
  function destroy(){
    g.deleteFramebuffer(fb);g.deleteRenderbuffer(depth);
    textures.forEach(t=>g.deleteTexture(t));
    programs.forEach(p=>g.deleteProgram(p));
  }
  return {draw,read,destroy};
}
