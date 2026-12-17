// Displaced mesh and depth comparison share the *same* vertices. No
// image-based body silhouette, baked light direction or screen-space dents.
const vertex=`#version 300 es
layout(location=0) in vec3 vertex;
layout(location=1) in vec2 texcoord;
uniform mat3 spin;
uniform mat3 lightFrame;
uniform vec2 scale;
uniform vec2 offset;
uniform bool depthOnly;
out vec2 uv;
out vec3 source;
out vec3 geo;
out vec3 toSun;
out float height;
void main(){
    uv=texcoord;
    height=length(vertex)-1.;
    source=normalize(vertex);
    geo=spin*vertex;
    toSun=lightFrame*geo;
    vec3 window=depthOnly?toSun*.8:vec3(geo.xy*scale+offset,geo.z*.8);
    gl_Position=vec4(window.xy,-window.z,1.);
}`;
const pixel=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform mat3 normals;
uniform sampler2D regolith;
uniform sampler2DShadow depth;
uniform vec3 sun;
uniform float texel;
uniform int band;
in vec2 uv;
in vec3 source;
in vec3 geo;
in vec3 toSun;
in float height;
out vec4 color;
float occlusion(float mu){
    if(mu<=0.)return 0.;
    vec3 q=vec3(toSun.xy,-toSun.z)*.4+.5;
    q.z-=texel*clamp(1.1/max(mu,.1),1.,4.2);
    float s=0.;
    for(int i=0;i<5;i++) {
        float t=float(i), a=t*2.39996323;
        s+=texture(depth, q + vec3(cos(a),sin(a),0.)*texel*sqrt(t)*.86);
    }
    return s/5.;
}
vec3 palette(float f){
    vec3 c=mix(vec3(.02,.068,.18),vec3(.05,.45,.6),smoothstep(.01,.38,f));
    c=mix(c,vec3(.55,.87,.78),smoothstep(.38,.61,f));
    c=mix(c,vec3(1.,.76,.36),smoothstep(.61,.82,f));
    return mix(c,vec3(.98,.32,.15),smoothstep(.82,1.,f));
}
void main(){
    vec4 data=texture(regolith,uv);
    vec3 N=normalize(normals*(data.xyz*2.-1.));
    vec3 B=normalize(normals*source);
    float nl=dot(N,sun), nv=max(0.,N.z), m=dot(B,sun);
    float shadow=occlusion(nl)*smoothstep(-.23,-.045,m);
    float direct=max(nl,0.)*shadow;
    // A high-frequency sample locked in object space keeps fine material
    // structure in a close pass, without making the topology camera-relative.
    vec3 minerals=texture(regolith,fract(uv*vec2(9.,7.)+vec2(.18,.41))).xyz;
    float fleck=dot(minerals-.5,vec3(.59,.37,.29));
    float dust=data.a*2.-1.;
    float grain=(fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))-.5);
    if(band==1){
        float isoline=smoothstep(.45,.49,abs(fract(height*85.)-.5));
        color=vec4(palette(height*8.2+.54)*(.72+.32*nl)*(1.-.33*isoline),1.);
    }else if(band==2){
        color=vec4(palette(direct)*(.84+.1*dust+.08*nv),1.);
    }else{
        // Lommel-Seeliger / Lambert blend with an intentionally graded
        // grazing key, low cool reflected light, and shoulder compression.
        float lum=direct*(.51+.63/(max(nl,0.)+nv+.18));
        float soil=max(.055,.6+dust*.83+height*2.2+fleck*.12);
        float glint=pow(max(0.,dot(N,normalize(sun+vec3(0,0,1)))),13.)*.057*shadow;
        float rake=1.-smoothstep(-.13,.62,m);
        vec3 key=mix(vec3(.99,.78,.61),vec3(1.56,.47,.094),rake*.83);
        float rock=smoothstep(-.51,.22,dust+height*4.);
        key=mix(vec3(.39,.65,1.05),key,.16+.84*rock);
        float sky=max(dot(N,normalize(vec3(.85,.35,.11))),0.);
        float earthshine=.124*sky*sky*pow(max(.01,1.-B.z),.65);
        float air=max(.08,1.+height*9.5);
        vec3 light=(soil*lum+glint)*key+vec3(.16,.59,.66)*earthshine*air*soil;
        light+=vec3(.003,.006,.012)*soil*air*(.45+.55*nv);
        light+=key*.1*max(0.,m)*max(0.,1.-nv)*shadow;
        vec3 v=light*.78;
        vec3 film=clamp((v*(2.51*v+.026))/(v*(2.43*v+.59)+.14),0.,1.);
        color=vec4(pow(film,vec3(.49))+grain*.014,1.);
    }
}`;
const depthPixel=`#version 300 es
precision highp float;
void main(){}`;

const RES=1536, TAU=Math.PI*2;
function body(field) {
  const {width:w,height:h,h:heights,east,north,dust}=field;
  const map=new Uint8Array(w*h*4);
  const sl=new Float32Array(w), cl=new Float32Array(w);
  for(let i=0;i<w;i++){
    sl[i]=Math.sin((i/w-.5)*TAU);
    cl[i]=Math.cos((i/w-.5)*TAU);
  }
  for(let j=0;j<h;j++){
    const lat=(.5-j/(h-1))*Math.PI,K=Math.cos(lat),L=Math.sin(lat);
    for(let i=0;i<w;i++){
      const k=j*w+i, e=east[k]*.87, n=north[k]*.87, length=127.45/Math.sqrt(1+e*e+n*n);
      // Derivatives in local east and north bases, normalized into body xyz.
      map[k*4]=127.5+length*(sl[i]*(K+n*L)-cl[i]*e);
      map[k*4+1]=127.5+length*(L-n*K);
      map[k*4+2]=127.5+length*(cl[i]*(K+n*L)+sl[i]*e);
      map[k*4+3]=127.5*(1+dust[k]);
    }
  }
  // Shadow pass uses a quarter-resolution, seam-duplicated UV grid.
  const nx=w/4, ny=h/4, vertices=new Float32Array((nx+1)*(ny+1)*5);
  const indices=new Uint32Array(nx*ny*6);
  for(let j=0;j<=ny;j++){
    const lat=(.5-j/ny)*Math.PI,K=Math.cos(lat),L=Math.sin(lat);
    for(let i=0;i<=nx;i++){
      const x=i*4%w, y=Math.min(j*4,h-1), a=j*(nx+1)+i, k=a*5, r=1+heights[y*w+x];
      vertices[k]=sl[x]*K*r;
      vertices[k+1]=L*r;
      vertices[k+2]=cl[x]*K*r;
      vertices[k+3]=(i*4+.5)/w;
      vertices[k+4]=(y+.5)/h;
      if(i<nx&&j<ny){
        const t=(j*nx+i)*6,b=a+nx+1;
        indices[t]=a;indices[t+1]=b;indices[t+2]=a+1;
        indices[t+3]=b;indices[t+4]=b+1;indices[t+5]=a+1;
      }
    }
  }
  return {vertices,indices,map};
}

function program(gl,fragment) {
  const prog=gl.createProgram();
  for(const [kind,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,text);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(prog,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  return prog;
}
function texture(gl,unit) {
  const t=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return t;
}
const unit=v=>{const m=Math.hypot(...v);return v.map(x=>x/m);};
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const columns=(x,y,z)=>Array.from({length:9},(_,i)=>[x,y,z][i%3][Math.floor(i/3)]);

function pose(lon,roll,pitch,a,b,c){
  const S=Math.sin(lon), C=Math.cos(lon), T=Math.sin(roll), R=Math.cos(roll);
  const p=Math.cos(pitch), q=Math.sin(pitch);
  return [a*(C*R+S*q*T),a*(C*T-S*q*R),a*S*p,
          -b*T*p,b*R*p,b*q,
          c*(-S*R+C*q*T),c*(-S*T-C*q*R),c*C*p];
}

export function createTerrain(field) {
  const layer=document.createElement('canvas');
  // This detached WebGL canvas is composited into the live instrument's 2D
  // canvas. Keep the buffer until that copy; a browser may discard a
  // transient drawing buffer after presentation even for an offscreen layer.
  const gl=layer.getContext('webgl2',{antialias:false,alpha:true,depth:true,preserveDrawingBuffer:true});
  if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<RES)return null;
  const {vertices,indices,map}=body(field);
  const mesh=gl.createBuffer(),faces=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,faces);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const terrain=texture(gl,0);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,field.width,field.height,0,gl.RGBA,gl.UNSIGNED_BYTE,map);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const depthMap=texture(gl,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,RES,RES,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depthMap,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
  const shadowProgram=program(gl,depthPixel), mainProgram=program(gl,pixel);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  gl.clearColor(0,0,0,0);
  const count=indices.length;
  let readback=null;
  return {
    draw(ctx,{x,y,r,longitude,light,channel,flyby}){
      if(gl.isContextLost())return false;
      const w=ctx.canvas.width,h=ctx.canvas.height;
      if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
      const lon=longitude*TAU/360, angle=light*TAU/360, roll=flyby?.19:-.185, pitch=flyby?-.90:0;
      const sun=unit([Math.sin(angle),.29,Math.cos(angle)]);
      const right=unit(cross([0,1,0],sun)), up=cross(sun,right);
      const spin=pose(lon,roll,pitch,1.073,.946,1.01), lightFrame=columns(right,up,sun);
      for(const depthOnly of [true,false]){
        const prog=depthOnly?shadowProgram:mainProgram;
        const loc=name=>gl.getUniformLocation(prog,name);
        gl.bindFramebuffer(gl.FRAMEBUFFER,depthOnly?fb:null);
        gl.viewport(0,0,depthOnly?RES:w,depthOnly?RES:h);
        gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
        gl.useProgram(prog);
        gl.uniformMatrix3fv(loc('spin'),false,spin);
        gl.uniformMatrix3fv(loc('lightFrame'),false,lightFrame);
        gl.uniform1i(loc('depthOnly'),Number(depthOnly));
        if(!depthOnly){
          gl.uniformMatrix3fv(loc('normals'),false,pose(lon,roll,pitch,1/1.073,1/.946,1/1.01));
          gl.uniform3fv(loc('sun'),sun);
          gl.uniform2f(loc('scale'),2*r/w,2*r/h);
          gl.uniform2f(loc('offset'),x*2/w-1,1-y*2/h);
          gl.uniform1i(loc('regolith'),0);gl.uniform1i(loc('depth'),1);
          gl.uniform1f(loc('texel'),1/RES);
          gl.uniform1i(loc('band'),channel==='sun'?2:channel==='relief'?1:0);
        }
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
      }
      // Copy the actual depth-tested GPU draw, not a potentially stale
      // compositor snapshot of the detached WebGL canvas. Chromium may
      // present a black or previous frame when that canvas is drawn into
      // a separate 2D context, including after the first successful draw.
      if(gl.getError()!==gl.NO_ERROR || gl.isContextLost())return false;
      if(!readback || readback.length!==w*h*4)readback=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,readback);
      if(gl.getError()!==gl.NO_ERROR || gl.isContextLost())return false;
      const composed=ctx.getImageData(0,0,w,h), pixels=composed.data;
      let shaded=0;
      for(let row=0;row<h;row++){
        let src=(h-1-row)*w*4, dst=row*w*4;
        for(let col=0;col<w;col++,src+=4,dst+=4){
          const a=readback[src+3];
          if(!a)continue;
          shaded++;
          if(a===255){
            pixels[dst]=readback[src];pixels[dst+1]=readback[src+1];pixels[dst+2]=readback[src+2];
          }else{
            const cover=a/255, sky=1-cover;
            for(let k=0;k<3;k++)pixels[dst+k]=readback[src+k]*cover+pixels[dst+k]*sky;
          }
        }
      }
      if(!shaded)return false;
      ctx.putImageData(composed,0,0);
      return true;
    },
    dispose(){
      for(const p of [shadowProgram,mainProgram])gl.deleteProgram(p);
      for(const t of [terrain,depthMap])gl.deleteTexture(t);
      gl.deleteFramebuffer(fb);gl.deleteBuffer(mesh);gl.deleteBuffer(faces);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
