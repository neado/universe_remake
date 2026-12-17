export const ID = 'sir3-ii';
export const ROUTE = 'atlas-orbit:sir3-ii';

const camera = (name, title, note, lon,lat,sun,range,mode, frame, giant) =>
  Object.freeze({name,title,note,lon,lat,sun,range,mode,frame:Object.freeze(frame),giant:Object.freeze(giant)});

// Relative, non-ephemeris geometry; positive y points up. Body and planet
// framing do not specify real separations, diameters or orbital elements.
export const VIEWS = Object.freeze({
  arrival: camera('掠境','断阶冰峡','沿冰蓝色崖壁望去，裂谷尽头是天狼星 III。',-47,20,82,1.61,0,[-.488,-1.37,1.49,.18],[.427,.222,.149,-.37]),
  disk: camera('全貌','交错的冰崖','从整个月盘辨认两组穿过古坑的亮线。',-3,9,-39,.411,0,[.065,.026,.05,.46],[-.65,.17,0,.36]),
  grazing: camera('掠光','谷底失光','让恒星光擦过崖顶，观察沟槽中的长影。',-18,15,-81,1.23,0,[.08,.05,.31,.46],[-.62,.3,0,.3]),
  crosslight: camera('逆照','阴影换边','镜头未动，反转光向；崖面明暗互换，入射方向改变。',-18,15,81,1.23,0,[.08,.05,.31,-.46],[-.62,.3,0,.3]),
  relief: camera('高程','切开的坑缘','打开剖面，沿虚线读出坑缘和断阶的相对起伏。',-22,16,-38,1.25,1,[.04,.02,-.02,.78],[-.56,.3,0,.3]),
  pole: camera('北望','极地余辉','向北转动，主断阶在月缘消失，撞击坑彼此叠压。',22,67,69,.69,0,[-.36,-.23,.34,.84],[.52,.24,.136,-.55]),
  far: camera('背面','无名环盆','转向背面。主断阶隐去，露出古老的环盆与孤立弧沟。',-145,-15,-49,.72,0,[.21,.23,-.34,-.68],[-.6,.32,0,.4]),
  south: camera('南巡','南纬阶地','俯视偏南的新坑。环形喷出物与深色旧坑底相互截断。',-11,-19,57,1.89,0,[.09,.03,.825,-.25],[-.6,.32,0,.4]),
});
export const SCIENCE = Object.freeze({
  observed:'哈勃分辨出天狼星 A 和白矮星 B。该观测没有表明 Sirius III 或 Canis II 存在。',
  inference:'卡西尼在土卫四拍到的断崖提示：对照不同光向下的崖壁和暗槽，可以区分起伏与反照率差异。',
  fiction:'Canis II、Sirius III、坑位、断阶、环照、光向、色彩和相对尺度均为游戏设定，不能当作实测地形。',
});
export function projectView(key, adjustments={}) {
  const view=Object.hasOwn(VIEWS,key)?VIEWS[key]:VIEWS.arrival;
  const clamp=(x,min,max,fallback)=>Number.isFinite(x)?Math.max(min,Math.min(max,x)):fallback;
  return {
    ...view,
    lon:clamp(adjustments.lon,-180,180,view.lon),
    lat:clamp(adjustments.lat,-86,86,view.lat),
    sun:clamp(adjustments.sun,-136,136,view.sun),
    range:clamp(adjustments.range,.28,3.8,view.range),
    mode:adjustments.mode===0||adjustments.mode===1?adjustments.mode:view.mode,
  };
}

// Preserve the origin of a zoom even when the centre of the moon lies outside
// the frame. Move the parent into view for narrower portrait viewports.
export function framing(key, state, aspect) {
  const base = VIEWS[key];
  const scale = state.range / base.range;
  const frame = [...state.frame];
  const giant = [...state.giant];
  frame[0] *= scale;
  frame[1] *= scale;
  const compact = Math.max(0, Math.min(1, (1.7 - aspect)/.7));
  if (key === 'arrival') {
    giant[0] -= .237 * compact;
    giant[1] += .19 * compact;
    giant[2] *= 1 - compact*.17;
  } else if (key === 'pole') {
    giant[0] -= .281 * compact;
    giant[1] += .256 * compact;
    giant[2] *= 1 - compact*.31;
  }
  return { frame,giant };
}

// Mirror the GPU's direct orthographic ray, spherical transform and bilinear
// texture lookup on a sparse horizontal line. Gaps are sky, not zero height.
export function profile({bytes,width}, state, frame, aspect, row, count=201) {
  const rad = Math.PI/180, height = width/2;
  const cos = Math.cos(frame[2]), sin = Math.sin(frame[2]);
  const cx=Math.cos(state.lat*rad), sx=Math.sin(state.lat*rad);
  const cy=Math.cos(state.lon*rad), sy=Math.sin(state.lon*rad);
  const y = ((.5-row)*Math.max(1,1/aspect)-frame[1])/state.range;
  const values = [];
  for(let i=0;i<count;i++) {
    const x = ((i/(count-1)-.5)*Math.max(1,aspect)-frame[0])/state.range;
    const u=cos*x+sin*y, v=-sin*x+cos*y;
    const base=1-u*u-v*v;
    if(base<-.07){values.push(null);continue;}
    const sample = z => {
      const a = cx*z-sx*v;
      const p = cy*u+sy*a, q=cx*v+sx*z, r=cy*a-sy*u;
      const tx = width*(.5+Math.atan2(p,r)/(2*Math.PI))-.5;
      const ty = height*(.5+Math.atan2(q,Math.hypot(p,r))/Math.PI)-.5;
      const l = (Math.floor(tx)+width)%width, rt = (l+1)%width;
      const t = Math.max(0, Math.floor(ty)), b = Math.min(height-1, Math.floor(ty)+1);
      const fx=tx-Math.floor(tx), fy=ty-Math.floor(ty);
      const mix = j => bytes[(j*width+l)*4]*(1-fx)+bytes[(j*width+rt)*4]*fx;
      return ((mix(t)*(1-fy)+mix(b)*fy)/255-.5)*.125;
    };
    const start=Math.sqrt(Math.max(0,base+.07));
    const dz=(start-Math.sqrt(Math.max(0,base-.095)))/19;
    let value=null;
    for(let j=0; j<=19; j++) {
      const z=start-j*dz, h=sample(z);
      if(z*z-base>h*(2+h)) continue;
      let hi=Math.min(start,z+dz), lo=z;
      for(let step=0;step<5;step++) {
        const mid=(lo+hi)*.5, hm=sample(mid);
        if(mid*mid-base<=hm*(2+hm))lo=mid;else hi=mid;
      }
      value=sample((lo+hi)*.5);
      break;
    }
    values.push(value);
  }
  return values;
}
