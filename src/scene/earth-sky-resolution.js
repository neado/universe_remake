import { FramebufferTexture, LinearFilter, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector4 } from 'three';

// Limit the cost of the distant landscape and cloud ray marches separately
// from the ship and near-field geometry. Units are fractions of native pixels
// along each axis. A slow link, one dropped frame or a tab switch cannot
// change tiers. Recover more slowly than we reduce the workload.
const scales=[1,.72,.56,.475];
const down=[.046,.060,.088,Infinity];
const up=[0,.022,.029,.036];
export function updateSkyBudget(budget,seconds,worldScale,moving=true) {
  if (!(seconds>0)) return;
  const level=budget.level;
  const overloaded=(!moving || worldScale<=.76 || level>0) && seconds>down[level];
  budget.slow=overloaded ? budget.slow+Math.min(.085,seconds) : 0;
  // Ignore occasional missed vsyncs while climbing back up the ladder.
  budget.fast=seconds<up[level] ? budget.fast+seconds : Math.max(0,budget.fast-5*seconds);
  if (budget.slow>.48 || (level && budget.fast>3)) {
    budget.level+=budget.slow>.48 ? 1 : -1;
    budget.fast=budget.slow=0;
  }
}

export function earthSkyResolution(scene,dome,ambient,sun) {
  const stage=new Scene();
  // Borrow the lights without reparenting them. This keeps the shader key
  // identical to the main pass, including the directional shadow count.
  stage.children.push(ambient,sun,dome);
  const viewport=new Vector4(), size=new Vector2(), origin=new Vector2();
  const budget={level:0,slow:0,fast:0,width:0,height:0};
  const sampler={value:null};
  const screen=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    name:'EarthSkyResolve',depthWrite:false,transparent:true,toneMapped:false,
    uniforms:{sky:sampler},
    vertexShader:'varying vec2 st; void main(){ st=uv; gl_Position=vec4(position.xy,1.,1.); }',
    // The default framebuffer already contains display-encoded RGB.
    // Resolve in display space. Limit the sharpening to the four local
    // neighbours so cloud edges cannot acquire a bright or dark halo.
    fragmentShader:`
      varying vec2 st; uniform sampler2D sky;
      void main(){
        vec2 d=1./vec2(textureSize(sky,0));
        vec3 c=texture2D(sky,st).rgb;
        vec3 a=texture2D(sky,st+vec2(d.x,0.)).rgb;
        vec3 b=texture2D(sky,st-vec2(d.x,0.)).rgb;
        vec3 e=texture2D(sky,st+vec2(0.,d.y)).rgb;
        vec3 f=texture2D(sky,st-vec2(0.,d.y)).rgb;
        vec3 hi=max(max(a,b),max(e,f)),lo=min(min(a,b),min(e,f));
        vec3 contrast=c-(a+b+e+f)*.25;
        float range=length(hi-lo);
        float sharp=mix(.29,.035,smoothstep(.11,.44,range));
        vec3 rgb=clamp(c+contrast*sharp,min(c,lo),max(c,hi));
        gl_FragColor=vec4(rgb,1.);
      }`,
  }));
  screen.visible=screen.frustumCulled=false;
  screen.renderOrder=dome.renderOrder;
  scene.add(screen); // normal scene disposal owns the texture, material and mesh
  function render(renderer,camera,worldScale) {
    budget.width=budget.height=0;
    if (!budget.level || !dome.visible || (!dome.userData.fullReady && !dome.material.defines.EARTH_ORBIT) ||
        renderer.getRenderTarget() || !renderer.autoClear || !renderer.autoClearColor ||
        renderer.getScissorTest() || renderer.xr?.isPresenting) return false;
    renderer.getDrawingBufferSize(size);
    const factor=Math.max(scales[budget.level]/worldScale,348/Math.min(size.x,size.y));
    if (factor>=.95) return false;
    const w=Math.floor(size.x*factor), h=Math.floor(size.y*factor);
    if (sampler.value?.image.width!==w || sampler.value.image.height!==h) {
      sampler.value?.dispose();
      const tex=sampler.value=new FramebufferTexture(w,h);
      tex.minFilter=tex.magFilter=LinearFilter;
    }
    // A regular render target would link another linear-output variant of
    // both shaders. Use a smaller viewport on the same framebuffer, then
    // copy on the GPU before the main clear. No CPU readback or frame reuse.
    stage.environment=scene.environment;
    stage.fog=scene.fog;
    renderer.getViewport(viewport);
    const shadow=renderer.shadowMap, auto=shadow.autoUpdate, needs=shadow.needsUpdate;
    const ratio=renderer.getPixelRatio();
    // Ray footprint must follow the actual sky viewport, including the
    // adaptive downscale. All visible passes share this uniform.
    const pixel=dome.material.uniforms.pixel;
    const originalPixel=pixel.value;
    try {
      shadow.autoUpdate=shadow.needsUpdate=false;
      renderer.setViewport(0,0,(w+.01)/ratio,(h+.01)/ratio);
      pixel.value=originalPixel*size.y/h;
      renderer.render(stage,camera);
      renderer.copyFramebufferToTexture(origin,sampler.value);
    } finally {
      pixel.value=originalPixel;
      renderer.setViewport(viewport);
      shadow.autoUpdate=auto;
      shadow.needsUpdate=needs;
    }
    const info=renderer.info.render, calls=info.calls, triangles=info.triangles;
    try {
      dome.visible=false;
      screen.visible=true;
      renderer.render(scene,camera);
      if (renderer.info.autoReset) {
        info.calls+=calls;
        info.triangles+=triangles;
      }
      budget.width=w;
      budget.height=h;
    } finally {
      screen.visible=false;
      dome.visible=true;
    }
    return true;
  }
  return {budget,render};
}
