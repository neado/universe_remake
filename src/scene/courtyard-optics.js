import * as THREE from 'three';

// The surface renderer draws straight to an sRGB canvas. The glass samples
// that same frame after the rooms and metal trim, before any glass is drawn.
const vertexShader = /* glsl */ `
  varying vec3 viewPoint, viewNormal, localPoint;
  varying vec3 toOrigin;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    viewPoint = p.xyz;
    viewNormal = normalMatrix * normal;
    localPoint = position;
    toOrigin = (modelViewMatrix * vec4(position,0.)).xyz / length(modelViewMatrix[0].xyz);
    gl_Position = projectionMatrix * p;
  }
`;

// A local reflection field follows the Alpine dusk light rig in Blender.
// The two long softboxes only show along parts of the curved envelope.
const studio = /* glsl */ `
  uniform float daylight;
  float softbox(vec3 ray, vec3 axis, vec2 halfSize) {
    vec3 dir = normalize(axis);
    vec3 right = normalize(cross(vec3(0.,1.,0.),dir));
    vec2 q = abs(vec2(dot(right,ray),dot(cross(dir,right),ray)));
    vec2 edge = smoothstep(halfSize*.55,halfSize*1.20,q);
    return (1.-edge.x)*(1.-edge.y)*step(0.,dot(dir,ray));
  }
  vec3 studioLight(vec3 r) {
    float band = exp(-10.*abs(r.y-.04));
    vec3 sky = mix(vec3(.015,.064,.15),vec3(.29,.53,.94),smoothstep(-.24,.45,r.y));
    vec3 horizon = vec3(.92,.70,.56)*band;
    vec3 cards = vec3(.52,1.,1.75)*softbox(r,vec3(-1.,.16,.36),vec2(.093,.61))
               + vec3(.77,.65,1.55)*softbox(r,vec3(.98,.07,-.12),vec2(.22,.40))
               + vec3(.66,.88,1.)*softbox(r,vec3(.75,.39,.86),vec2(.55,.066))
               + vec3(1.65,1.05,.56)*softbox(r,vec3(.58,.29,-1.),vec2(.25,.16));
    return (sky + horizon*.44)*mix(.065,1.,daylight) + cards*mix(.28,1.,daylight);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 viewPoint, viewNormal, localPoint;
  varying vec3 toOrigin;
  uniform float charge;
  uniform sampler2D backdrop;
  uniform vec2 resolution;
  uniform float capture, focalPixels;
  ${studio}
  vec3 through(vec2 uv, vec2 shift, float dispersion) {
    vec2 delta = shift*dispersion;
    vec2 p = uv+shift;
    return vec3(texture2D(backdrop,p+delta).r,texture2D(backdrop,p).g,texture2D(backdrop,p-delta).b);
  }
  void main() {
    vec3 n = normalize(viewNormal);
    vec3 incident = normalize(viewPoint);
    float facing = clamp(dot(-incident,n),0.,1.);
    float rim = 1.-facing;
    vec3 ray = normalize((vec4(reflect(incident,n),0.)*viewMatrix).xyz);
    vec3 bent = refract(incident,n,1./IOR);
    vec2 uv = gl_FragCoord.xy / resolution;
    float px = focalPixels / max(2.,-viewPoint.z);
    vec2 offset = (bent-incident).xy * min(px*THICKNESS,48.) / resolution;
    vec3 light = studioLight(ray);
    vec3 film = .5+.5*cos(10.*rim + ray.y*4. + vec3(3.25,1.3,0.));
    vec3 color;
    #ifdef JEWEL
      // The lattice is already on the screen. Bend its image across the
      // actual facet normal and fold a second, attenuated ray into the tip.
      vec3 glass = through(uv,offset,.076);
      vec3 echo = through(uv,-offset*.57,.043);
      float tip = smoothstep(.41,.79,length(localPoint));
      float edge = rim*rim;
      vec3 ice = mix(vec3(.21,.46,.83),vec3(.61,.87,1.),tip);
      float sheen = .23+.45*edge+.07*tip;
      vec3 inside = max(glass,echo*.86);
      color = .42*ice + .39*inside*vec3(.98,.81,1.04)
            + sheen*light + film*(.074+.135*edge);
      color = mix(color,vec3(.87,.98,1.),.33*pow(rim,4.));
      color *= mix(.67,1.,daylight);
      // Evaluate the inner ember along the ray in shell space. A normal
      // transparent halo behind the closed depth-writing shell disappears.
      float axial = length(cross(incident,toOrigin));
      float caustic = length(cross(normalize(mix(incident,bent,.32)),toOrigin));
      float fire = 1.-smoothstep(.017,.030+fwidth(axial),axial);
      float bulb = 1.-smoothstep(.063,.092+fwidth(axial),axial);
      color += vec3(1.,.55,.22)*(.18+charge*.35)*exp(-caustic*caustic*89.);
      color = mix(color,vec3(1.,.74,.57),bulb*.70);
      color = mix(color,vec3(1.,1.,.976),fire);
    #else
      float edge = pow(rim,2.25);
      vec3 glass = through(uv,offset,.044);
      vec2 blur = vec2(clamp(px*.036,.65,2.15),.95) / resolution;
      glass = .36*glass + .16*(texture2D(backdrop,uv+offset+blur).rgb
                             + texture2D(backdrop,uv+offset-blur).rgb
                             + texture2D(backdrop,uv+offset+vec2(blur.x,-blur.y)).rgb
                             + texture2D(backdrop,uv+offset-vec2(blur.x,-blur.y)).rgb);
      float flank = smoothstep(7.6,14.45,abs(localPoint.x));
      vec3 tint = mix(vec3(.845,.939,.986),vec3(.21,.52,.82),max(flank*.92,smoothstep(.02,.8,rim)));
      float reflectance = .14 + .51*edge + flank*.14;
      light = mix(light,vec3(.10,.4,.79)*(.32+daylight*.68),flank*.37);
      float low = 1.-smoothstep(.4,1.66,localPoint.y);
      tint *= 1.-.28*low;
      #ifdef CUT
        // Keep the runtime facade close to the Blender filigreeGlass
        // balance instead of crushing it into a dark saturated blue.
        tint *= vec3(.62,.88,1.04);
        light *= vec3(.82,1.0,1.08);
        reflectance += .10;
      #endif
      #ifdef LENS
        tint *= vec3(.13,.3,.47);
        light *= vec3(.24,.46,.67);
        reflectance = .35;
      #endif
      #ifdef DOOR
        tint = vec3(.88,.971,.995);
        reflectance *= .56;
      #endif
      vec3 body = glass*tint;
      vec3 strip = max(light-vec3(.39,.57,.79),vec3(0.));
      color = mix(body,light,min(.86,reflectance)) + strip*(.46+.19*rim)
            + (.023+.085*rim)*film + vec3(.004,.021,.042);
      color += .055*vec3(.36,.84,.98)*exp(-12.*abs(localPoint.y-4.28));
    #endif
    // Distant and offscreen render targets use a cheap translucent reflection.
    if (capture<.5) color = .60*light+vec3(.03,.13,.24);
    gl_FragColor=vec4(color,mix(.52,1.,capture));
  }
`;

function screenGlass(name, uniforms, type) {
  const defines = { IOR: type==='JEWEL' ? 1.48 : type==='CUT' ? 1.51 : 1.48,
    THICKNESS: type==='JEWEL' ? 1.27 : type==='CUT' ? .49 : type==='DOOR' ? .048 : .17 };
  if (type) defines[type] = 1;
  return new THREE.ShaderMaterial({
    name, uniforms, defines, vertexShader, fragmentShader,
    transparent: true, depthWrite: true, side: THREE.FrontSide, toneMapped: false,
  });
}

// A glasshouse is lit from beneath the eaves. The full-strength hemisphere
// used for the lawn would otherwise flatten the shelves and the warm lining.
function finishSurface(material, room, daylight) {
  material.onBeforeCompile = shader => {
    shader.uniforms.daylight = daylight;
    shader.vertexShader = 'varying vec3 habitatP;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nhabitatP=position;');
    shader.fragmentShader = 'varying vec3 habitatP;\n' + studio + shader.fragmentShader.replace(
      '#include <opaque_fragment>', /* glsl */ `
      vec3 eye = normalize(vViewPosition);
      vec3 refl = inverseTransformDirection(reflect(-eye,normal), viewMatrix);
      vec3 rig = studioLight(refl);
      float grazing = 1.-abs(dot(normal,eye));
      ${room ? `
        float floorY = habitatP.y - (habitatP.y>4.60 ? 4.75 : .92);
        float x = abs(habitatP.x);
        float wash = exp(-.148*pow(abs(x-6.4),2.))+.34*exp(-.7*pow(abs(x-11.6),2.));
        float cove = .33 + .72*smoothstep(.05,2.82,floorY);
        float rack = smoothstep(4.8,5.13,habitatP.y)*(1.-smoothstep(7.48,7.75,habitatP.y));
        float line = abs(fract((floorY-.56)/.46+.5)-.5);
        float shelves = rack*smoothstep(1.7,2.38,x)*(1.-smoothstep(7.25,8.1,x));
        float spot = shelves*(.34+1.34*exp(-line*9.));
        float sconce = smoothstep(.0,.96,floorY) * exp(-1.85*abs(floorY-2.5));
        vec3 bounce = vec3(1.08,.64,.239)*(wash*cove + spot) + vec3(.018,.06,.08);
        outgoingLight = outgoingLight*.20 + diffuseColor.rgb*bounce
                      + totalEmissiveRadiance*.65 + rig*.07*metalnessFactor
                      + vec3(1.,.71,.39)*(.051*spot + wash*sconce*.23);
        outgoingLight *= .49+.51*smoothstep(-.04,.63,floorY);
      ` : `
        float shine = .11+.38*metalnessFactor+.32*grazing*grazing;
        vec3 metal = mix(vec3(.67,.76,.98),diffuseColor.rgb,metalnessFactor);
        outgoingLight = outgoingLight*.56 + metal*rig*shine + totalEmissiveRadiance*.45;
        vec3 p = habitatP;
        float pool = smoothstep(2.9,3.8,abs(p.x))*(1.-smoothstep(.28,.35,p.y));
        float sill = exp(-1.65*abs(p.z-6.8));
        outgoingLight *= 1.-.48*pool*(1.-smoothstep(6.7,8.9,p.z));
        outgoingLight += vec3(.01,.38,.64)*pool*sill;
        float roof = smoothstep(8.4,8.7,p.y);
        float d = length(p.xz);
        outgoingLight *= 1.-.57*roof*exp(-.105*d*d);
        outgoingLight += vec3(.02,.18,.34)*exp(-.285*d*d)*roof;
        outgoingLight += vec3(.22,.089,.044)*roof*smoothstep(7.,15.,p.x);
      `}
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => room ? 'AD_terrace_room' : 'AD_terrace_skin';
  material.needsUpdate = true;
}

export function installCourtyardOptics(model, core) {
  const size = new THREE.Vector2(1,1), origin = new THREE.Vector2(), centre = new THREE.Vector3();
  const uniforms = {
    backdrop: { value: null }, resolution: { value: size }, capture: { value: 0 },
    daylight: { value: 1 }, focalPixels: { value: 1 },
    charge: core?.getObjectByName('FiligreeStar_Diffraction').material.uniforms.uThrust ?? { value: .18 },
  };
  let lastFrame = -1;
  function capture(renderer, scene, camera) {
    if (lastFrame === renderer.info.render.frame) return;
    lastFrame = renderer.info.render.frame;
    uniforms.capture.value = 0;
    if (renderer.getRenderTarget() || !camera.isPerspectiveCamera ||
        centre.setFromMatrixPosition(model.matrixWorld).distanceToSquared(camera.position) > 150*150) return;
    renderer.getDrawingBufferSize(size);
    if (!size.x || !size.y) return;
    const old = uniforms.backdrop.value;
    if (!old || old.image.width!==size.x || old.image.height!==size.y) {
      old?.dispose();
      const map = new THREE.FramebufferTexture(size.x,size.y);
      map.minFilter = map.magFilter = THREE.LinearFilter;
      uniforms.backdrop.value = map;
    }
    uniforms.focalPixels.value = Math.abs(camera.projectionMatrix.elements[5])*size.y*.5;
    renderer.copyFramebufferToTexture(origin,uniforms.backdrop.value);
    uniforms.capture.value = 1;
  }

  const replaced = new Set(), glass = new Map();
  function glaze(mesh, type) {
    const original = mesh.material;
    replaced.add(original);
    if (!glass.has(type)) glass.set(type,screenGlass(original.name,uniforms,type));
    mesh.material = glass.get(type);
    mesh.castShadow = false;
    mesh.onBeforeRender = capture;
    mesh.renderOrder = type==='JEWEL' ? 5 : type==='CUT' ? 4 : 3;
  }
  // The GLB shares finish materials across collections. Clone a room's
  // finish only when it needs a different lighting response from the shell.
  const rooms = new Map(), finishes = new Set();
  model.traverse(node => {
    if (!node.isMesh) return;
    const mat = node.material;
    if (mat.name.startsWith('AD Crystal')) {
      glaze(node,node.name.startsWith('Pearl_shell') ? 'LENS' :
        mat.name.endsWith('Ice') ? 'DOOR' : mat.name.endsWith('Brilliant') || mat.name.endsWith('Crown') ? 'CUT' : '');
    } else if (mat.isMeshStandardMaterial && mat.name.startsWith('AD ')) {
      const room = node.name.startsWith('Airlock');
      if (room) {
        if (!rooms.has(mat)) rooms.set(mat,mat.clone());
        node.material = rooms.get(mat);
      }
      if (!finishes.has(node.material)) {
        finishSurface(node.material,room,uniforms.daylight);
        finishes.add(node.material);
      }
    }
  });
  if (core) {
    glaze(core.getObjectByName('FiligreeStar_CrystalShell'),'JEWEL');
    const gold = core.getObjectByName('FiligreeStar_PrimaryArches').material;
    gold.color.setRGB(1,.65,.25);
    gold.emissive.setRGB(1,.46,.11);
    const glow = core.getObjectByName('FiligreeStar_Diffraction');
    glow.renderOrder = 6;
    core.getObjectByName('FiligreeStar_InnerHalo').renderOrder = 6;
  }
  for (const mat of replaced) mat.dispose();
  return uniforms.daylight;
}
