import * as THREE from 'three';

// Copy the completed Earth view only during fast manoeuvres. The sky, ground and
// vessel stay in a single scene pass and the DOM instruments stay sharp.
export function createBoostView(group) {
  const size=new THREE.Vector2(), origin=new THREE.Vector2();
  const buffer=new THREE.FramebufferTexture(1,1);
  buffer.minFilter=buffer.magFilter=THREE.LinearFilter;
  const u={
    image:{value:buffer}, speed:{value:0}, surge:{value:0}, travel:{value:0},
    course:{value:new THREE.Vector3()}, tint:{value:new THREE.Color()},
    canvasPass:{value:false}, skim:{value:0}, turn:{value:0},
  };
  const material=new THREE.ShaderMaterial({
    uniforms:u,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform vec3 course;
      varying vec2 fCentre,vScreen;
      varying vec3 vFlow;
      void main(){
        vec3 forward=mat3(viewMatrix)*course;
        vec2 aim=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*forward.xy;
        fCentre=clamp(aim/max(.45,-forward.z),vec2(-.32,-.26),vec2(.32,.26));
        vScreen=position.xy;
        // Estimate ground proximity from ray elevation, including camera
        // roll. Project the yaw tangent into the same view as the runway.
        vec3 up=viewMatrix[1].xyz;
        vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        vec3 ray=vec3(vScreen/focal,-1.);
        vFlow=vec3(vec2(up.y,-up.x)*focal,-dot(up,ray));
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D image;
      uniform float speed,surge,travel,skim,turn;
      uniform vec3 tint;
      uniform bool canvasPass;
      varying vec2 fCentre,vScreen;
      varying vec3 vFlow;
      float rand(float n){return fract(sin(n*31.79+8.26)*4398.61);}
      // A filament has a bright advancing tip and a long, feathered wake.
      // Its phase resets outside the viewport, never on a visible edge.
      float rays(float angle,float distanceFromCentre,float count,float offset){
        float slot=angle*count+offset;
        float id=mod(floor(slot),count);
        float seed=rand(id+offset);
        float width=mix(.016,.105,seed*seed);
        float side=abs(fract(slot)-(.2+.60*rand(id+7.2+offset)));
        float phase=fract(rand(id+43.3)+travel*(.56+.69*seed));
        float head=.24+phase*2.52;
        float d=head-distanceFromCentre;
        float span=.17+.55*rand(id+18.8);
        float falloff=1.-smoothstep(0.,span,max(0.,d));
        float feather=width*(.18+.82*falloff);
        float px=clamp(fwidth(slot),.003,.14);
        float band=(1.-smoothstep(feather*.04,feather+.42*px,side))*feather/(feather+.31*px);
        float glint=1.-smoothstep(.0,feather*2.9,side);
        return (.75*band+.25*glint)*smoothstep(-.07,.015,d)*falloff*(.34+.66*seed);
      }
      void main(){
        if(!canvasPass) discard;
        vec2 dir=vScreen-fCentre;
        float radius=length(dir);
        float side=length(vScreen*vec2(1.,.87));
        float ground=skim*smoothstep(.06,.82,vFlow.z);
        float bend=abs(turn);
        float edge=smoothstep(.35,1.12-.23*ground-.065*bend,side);
        if(edge<.002) discard;
        vec2 uv=vScreen*.5+.5;
        float stretch=.068*speed+.064*surge+.112*ground+.034*bend;
        vec2 sweep=vFlow.xy*turn;
        vec2 stepUV=(dir*stretch+.085*sweep)*(.5*edge/9.);
        vec3 source=texture2D(image,uv).rgb;
        vec3 smear=source;
        for(int i=1;i<=9;i++) smear+=texture2D(image,uv-stepUV*float(i)).rgb;
        vec3 col=mix(source,smear*.10,.84*edge);
        vec2 curved=dir+.26*sweep*radius*radius;
        float angle=atan(curved.y,curved.x)*.159154943+.5;
        float lines=rays(angle,radius,107.,.0)+.54*rays(angle,radius,53.,13.4);
        float glow=.5+.5*sin(32.*angle+1.5*travel+sin(59.*angle));
        float streak=lines*(.51*speed+.56*surge+.24*ground+.19*bend)*smoothstep(.54,.99,side);
        vec3 rim=mix(vec3(.12,.54,.94),tint,.70);
        col*=1.-.17*edge*speed;
        col+=rim*edge*(.032+.055*glow)*speed;
        col=mix(col,mix(rim,vec3(1.),.64),min(.86,streak));
        gl_FragColor=vec4(col,edge*min(1.,speed*1.65+surge+ground+.68*bend));
      }`,
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  mesh.name='Boost peripheral motion';
  mesh.frustumCulled=false;
  mesh.renderOrder=200;
  mesh.visible=false;
  mesh.onBeforeRender=renderer=>{
    u.canvasPass.value=renderer.getRenderTarget()===null;
    if(!u.canvasPass.value)return;
    renderer.getDrawingBufferSize(size);
    if(buffer.image.width!==size.x || buffer.image.height!==size.y){
      buffer.dispose();
      buffer.image.width=size.x;
      buffer.image.height=size.y;
      buffer.needsUpdate=true;
    }
    renderer.copyFramebufferToTexture(origin,buffer);
  };
  group.add(mesh);
  return {
    mesh,
    update(velocity,boost,surge,dt,warm,skim,turn){
      mesh.visible=boost+surge+skim+Math.abs(turn)>.012;
      if(!mesh.visible)return;
      u.speed.value=boost;
      u.surge.value=surge;
      u.skim.value=skim;
      u.turn.value=turn;
      u.course.value.copy(velocity);
      u.tint.value.setHex(warm?0xffba4b:0x57ddff);
      u.travel.value+=dt*(.56+.83*boost+.41*surge+.39*skim+.27*Math.abs(turn));
    },
  };
}
