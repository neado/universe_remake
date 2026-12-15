import * as THREE from 'three';

// Independent measured coordinates, not the travel geometry, mission imagery or terrain physics.
export const SANDER_VIEWS=Object.freeze({
  grazing:{ eye:[2.0,4.2,7.9], target:[6.5,.03,2.9], sun:[-.87,.24,-.43], fov:24, label:'斜光 · 测绘' },
  oblique:{ eye:[3.2,6.4,-1.9], target:[5.8,.04,3.5], sun:[-.66,.55,-.51], fov:33, label:'斜视 · 测绘' },
  map:{ eye:[0,18,.01], target:[0,-.2,0], sun:[-.66,.55,-.51], label:'正射 · 影像' },
});
export const sanderVertexGLSL=`
  varying vec2 tileUv;
  varying vec3 worldNormal;
  void main(){
    tileUv=uv;
    worldNormal=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;
export const sanderFragmentGLSL=`
  uniform sampler2D sourcePhoto;
  uniform vec3 sunDir;
  uniform float mapMode;
  varying vec2 tileUv;
  varying vec3 worldNormal;
  void main(){
    float signal=texture2D(sourcePhoto,tileUv).r;
    vec3 N=normalize(worldNormal);
    float direct=max(0.,dot(N,sunDir));
    float response=.40+direct*.61;
    // Use the orthomosaic as a grayscale appearance reference, not as an elevation map.
    float material=.43+signal*.33;
    float shade=mix(material*response,.20+signal*.60,mapMode);
    gl_FragColor=vec4(vec3(shade)*vec3(1.00,0.982,0.954),1.);
  }
`;

export function* stageSanderSurvey({ world, caloris }, [terrain, photo], meta, {flat=false}={}) {
  const {width,height}=terrain;
  const samples=new Uint8Array(world);
  if (samples.length!==4*width*height || caloris.byteLength!==4*photo.width*photo.height || width*height>65535) {
    throw new Error('Incomplete Mercury Sander tile');
  }
  const spanX=(width-1)*meta.xSpacingKm;
  const spanZ=(height-1)*meta.zSpacingKm;
  const positions=new Float32Array(width*height*3);
  const uv=new Float32Array(width*height*2);
  const indices=new Uint16Array(6*(width-1)*(height-1));
  let i=0;
  const normals=new Float32Array(width*height*3);
  const heights=new Float32Array(width*height);
  for(let row=0;row<height;row++){
    for(let col=0;col<width;col++){
      const v=row*width+col,o=4*v;
      heights[v]=flat ? -.2 : ((samples[o]*256+samples[o+1])/meta.quantUnitsPerM+meta.heightBiasM)*.001;
    }
    if((row&15)===15)yield;
  }
  for(let row=0;row<height;row++){
    const above=Math.max(0,row-1)*width,below=Math.min(height-1,row+1)*width;
    const dz=meta.zSpacingKm*(row===0||row===height-1 ? 1 : 2);
    for(let col=0;col<width;col++){
      const v=row*width+col,k=3*v,f=2*v;
      const x=col/(width-1),z=row/(height-1);
      positions[k]=(x-.5)*spanX;
      positions[k+1]=heights[v];
      positions[k+2]=(z-.5)*spanZ;
      uv[f]=x;uv[f+1]=z;
      const dx=meta.xSpacingKm*(col===0||col===width-1 ? 1 : 2);
      const nx=-(heights[row*width+Math.min(width-1,col+1)]-heights[row*width+Math.max(0,col-1)])/dx;
      const nz=-(heights[below+col]-heights[above+col])/dz;
      const d=1/Math.sqrt(1+nx*nx+nz*nz);
      normals[k]=nx*d;normals[k+1]=d;normals[k+2]=nz*d;
      if(row<height-1 && col<width-1){
        indices[i++]=v;indices[i++]=v+width;indices[i++]=v+1;
        indices[i++]=v+1;indices[i++]=v+width;indices[i++]=v+width+1;
      }
    }
    if((row&7)===7)yield;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  const image=new THREE.DataTexture(new Uint8Array(caloris),photo.width,photo.height);
  image.colorSpace=THREE.NoColorSpace;
  image.minFilter=THREE.LinearFilter;
  image.magFilter=THREE.LinearFilter;
  image.needsUpdate=true;
  const uniforms={ sourcePhoto:{value:image}, sunDir:{value:new THREE.Vector3()},mapMode:{value:0} };
  const material=new THREE.ShaderMaterial({uniforms,vertexShader:sanderVertexGLSL,fragmentShader:sanderFragmentGLSL,
    toneMapped:false,depthTest:true,depthWrite:true});
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#080a0d');
  scene.add(new THREE.Mesh(geometry,material));
  const flyCamera=new THREE.PerspectiveCamera(44,1,.06,42);
  const mapCamera=new THREE.OrthographicCamera(-1,1,1,-1,.06,42);
  let camera=flyCamera;
  return { scene,get camera(){return camera;},geometry,material,image,
    aim(preset,aspect=1){
      const {eye,target,sun,fov}=SANDER_VIEWS[preset] || SANDER_VIEWS.oblique;
      const portrait=aspect<1 ? Math.min(1.35,1+(.98-aspect)*.50) : 1;
      camera=preset==='map' ? mapCamera : flyCamera;
      if(camera===mapCamera){
        const w=spanX*.48,h=spanZ*.48;
        const fit=Math.max(h,w/aspect);
        camera.left=-fit*aspect;
        camera.right=fit*aspect;
        camera.top=fit;
        camera.bottom=-fit;
      } else {
        flyCamera.aspect=aspect;
        flyCamera.fov=fov;
      }
      camera.position.set(...eye);
      if(preset!=='map') camera.position.y*=portrait;
      camera.lookAt(...target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      uniforms.sunDir.value.set(...sun).normalize();
      uniforms.mapMode.value=preset==='map'?1:0;
    },
    dispose(){geometry.dispose();material.dispose();image.dispose();},
  };
}

// Sync facade for offline rendering and deterministic tests, never used by the in-game dialog.
export function buildSanderSurvey(...args){
  const task=stageSanderSurvey(...args);
  for(;;){const part=task.next();if(part.done)return part.value;}
}
