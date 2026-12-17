export const identity = Object.freeze({
  id:'card-i', name:'Argos I', parent:'carina-d', system:'carina',
  route:'atlas-orbit:card-i', kind:'fictional'
});

// Positions are fractions of frame width/height; the last number is the
// dimensionless projected radius. Camera angles are in degrees.
export const views = [
  {
    title:'双环之间', tag:'CONTEXT', caption:'视线穿过多环巨星的环面。前景的浅色卫星是 Argos I，斜光下可见一圈突起的赤道脊。',
    moon:[.63,.518,.296], small:[.5,.48,.335], host:[.965,.19,.298,.28,19],
    lon:-15,lat:15,roll:-19,phase:56
  },
  {
    title:'赤道侧影', tag:'EDGE ON', caption:'转到赤道面附近，两端伸出细薄的脊缘。环粒堆积是这道脊的一种可能解释，不是测量结论。',
    moon:[.676,.474,.376],small:[.5,.47,.37],host:[.22,1.45,.48,.15,-7],
    lon:76,lat:1,roll:3,phase:85
  },
  {
    title:'北极盆地',tag:'POLAR VIEW',caption:'从北极方向俯瞰，赤道脊退到轮廓边缘。不同直径的撞击坑在高纬度区叠压。',
    moon:[.666,.489,.328],small:[.5,.47,.34],host:[.263,.87,.108,.6,-32],
    lon:-69,lat:78,roll:35,phase:42
  },
  {
    title:'撞击坑壁',tag:'CLOSE PASS',caption:'迎光的坑壁与背光的坑底相邻。拖动球面，沿着弧形坑缘追踪较小的次生凹陷。',
    moon:[.83,.65,.665],small:[.68,.57,.582],host:[.18,-.35,.32,.14,12],
    lon:-15,lat:25,roll:21,phase:83
  },
  {
    title:'掠过晨昏线',tag:'TERMINATOR',caption:'光线几乎贴着脊面掠过。试着调低相位角，观察局部明暗如何随入射方向改变。',
    moon:[.70,.495,.39],small:[.54,.47,.397],host:[.82,.72,.445,.43,34],
    lon:164,lat:-23,roll:59,phase:123
  },
  {
    title:'虚拟高程',tag:'RELIEF',caption:'假彩色显示合成地形：深蓝为低处，青色为中间带，橙色表示起伏较高的区域。没有实测海拔。',
    moon:[.651,.492,.36],small:[.5,.48,.38],host:[1.15,-.28,.35,.25,16],
    lon:-105,lat:-33,roll:-26,phase:61,relief:true
  },
  {
    title:'环前凌越',tag:'TRANSIT',caption:'在前景调暗卫星，辨认后方星环的断隙。前后景为构图示意，不能据此反求卫星轨道。',
    moon:[.533,.519,.106],small:[.41,.49,.132],host:[.775,.46,.337,.38,-25],
    lon:172,lat:42,roll:11,phase:149
  },
  {
    title:'南侧远眺',tag:'FAR HEMISPHERE',caption:'倾斜视线越过南半球，观察另一侧的长脊与密集小坑。转回首景，可比较同一地形的不同投影。',
    moon:[.645,.487,.315],small:[.48,.46,.349],host:[.98,.97,.27,.58,-33],
    lon:133,lat:-53,roll:-62,phase:27
  }
].map(v=>Object.freeze({...v,small:Object.freeze(v.small),moon:Object.freeze(v.moon),host:Object.freeze(v.host)}));
Object.freeze(views);

export const clamp = (v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const wrap = deg=>((deg%360)+360)%360;
export function pose(index) {
  if (!Number.isInteger(index)||index<0||index>=views.length) throw RangeError('Invalid Argos I view');
  const {lon,relief=false}=views[index];
  return {...views[index],lon:wrap(lon),index,zoom:1,relief};
}
