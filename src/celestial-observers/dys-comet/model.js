// The measured object in these references is 81P/Wild 2, not the game object.
export const ID = 'dys-comet', SYSTEM = 'dyson-horizon';
export const SOURCES = Object.freeze([
  ['NASA · 双曝原图', 'https://science.nasa.gov/photojournal/comet-wild-2-jet-release/'],
  ['NASA PDS · 导航相机', 'https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=SDU-C-NAVCAM-2-EDR-WILD2-V3.0'],
  ['Brownlee 等 · 地形', 'https://doi.org/10.1126/science.1097899'],
  ['Sekanina 等 · 喷流模型', 'https://doi.org/10.1126/science.1098388'],
]);
export const BOUNDARY = '虚构天体。Stardust 飞越的是 81P/Wild 2，曾交替短曝与长曝；NASA 的合成图相隔约 10 秒。这里同步示意彗核和尘流的曝光差，不是实测照片。地形、喷口、色彩与尺度均为推演，不复原相机响应或物质成分。';
export const META = Object.freeze({
  id:'body:dys-comet', bodyId:ID, name:'炽阳掠空冰彗星', subtitle:'彗核与喷流 · 双曝光巡礼',
  dur:26, fovRange:[29,46], isBodyShowcase:true,
});
export const VIEWS = Object.freeze({
  wake:[.13,'远尾'], limb:[.36,'临边'], floor:[.58,'平底洼地'], ridge:[.78,'侧照崖壁'], fan:[.91,'背光尘扇'],
});
// Relative exposure on rock / optically thin dust. These are display gains,
// not a radiometric inversion of the spacecraft imaging system.
export const MODES = Object.freeze({
  short:['短曝 · 10 ms',1,1,'沿受光崖缘看向洼地：短曝保住了细节，暗淡的喷流几乎看不见。'],
  long:['长曝 · 100 ms',10,10,'看彗核轮廓外的细亮扇面。长曝显出喷流，但会让向阳崖壁过曝。'],
  composite:['双曝合成',1,10,'短曝读地形，长曝追尘流。切换角度，判断看似相交的喷流是否同源。'],
});
export function exact(system,spec) {
  return system===SYSTEM && spec?.id===ID && spec.isComet===true && !spec.parentId && !spec.procedural;
}

// All authored coordinates are nucleus-centred. A fixed relative illumination
// keeps exposure comparisons registered while the parent orbit advances.
export const LIGHT = Object.freeze([-.70,.46,.54]);
export function frame(T,toStar) {
  const light = new T.Vector3(...LIGHT).normalize();
  const target = toStar.lengthSq() ? toStar.clone().normalize() : light;
  const basis = direction => {
    const up = Math.abs(direction.y)>.995 ? new T.Vector3(0,0,1) : new T.Vector3(0,1,0);
    const x = up.cross(direction).normalize();
    return new T.Matrix4().makeBasis(x,direction.clone().cross(x),direction);
  };
  return new T.Quaternion().setFromRotationMatrix(basis(target).multiply(basis(light).transpose()));
}

// u / camera XYZ / target XYZ / vertical FOV. The same path drives flight
// and its bookmarks; changing exposures never changes the flight clock.
const KEYS = [
  [0, 21,14,143, 14,-9,-16, 46],
  [.13, 13,9,72, 11,-7,-9, 41],
  [.36, 3.2,-3.4,21, -.7,-.43,0, 36],
  [.58, -.6,.35,15.8, -.18,.17,1, 34],
  [.78, -9,-4,10.7, -.46,.12,.4, 36],
  [.85, -1,-9,14, 0,0,0, 37],
  [.91, 9,-9,8.7, -.37,.14,.05, 38],
  [1, 27,-10,6, -1,0,0, 45],
];
export function pose(T,center,toStar,u,aspect=1.55) {
  const t = Math.max(0,Math.min(1,Number.isFinite(u)?u:0));
  const j = Math.max(1,KEYS.findIndex(v=>v[0]>=t)), a=KEYS[j-1], b=KEYS[j];
  const p=(t-a[0])/(b[0]-a[0]), eased=p*p*(3-2*p);
  const [x,y,z,ax,ay,az,fov] = a.slice(1).map((v,i)=>v+(b[i+1]-v)*eased);
  const q=frame(T,toStar);
  const lookWorld = new T.Vector3(ax,ay,az).applyQuaternion(q).add(center);
  const portrait = Math.max(1,1.26/Math.max(.4,aspect));
  const camWorld = new T.Vector3(x,y,z).applyQuaternion(q).add(center).sub(lookWorld)
    .multiplyScalar(portrait).add(lookWorld);
  const camUpWorld = new T.Vector3(0,1,0).applyQuaternion(q);
  const fwdWorld = lookWorld.clone().sub(camWorld).normalize();
  const shipWorld = camWorld.clone().addScaledVector(fwdWorld,4.6).addScaledVector(camUpWorld,-2.5);
  return {camWorld,lookWorld,camUpWorld,fwdWorld,shipWorld,fov,bank:0,thrustBoost:.15,dysonComet:true};
}
