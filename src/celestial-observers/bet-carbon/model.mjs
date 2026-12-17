export const ID='bet-carbon';
export const SYSTEM='betelgeuse-supergiant';
export const ROUTE='deep-approach:'+ID;
export const ANGLE=2*Math.asin(248/Math.hypot(1240,12,420))*180/Math.PI;

export const stations=[
  {label:'掩星',name:'参宿四升起',note:'从背光面寻找炽金裂谷。蓝色来自斜照，不是第二种热源。',center:[.405,.54],radius:.399,range:4.15,angle:18,roll:18,spin:[0,.12]},
  {label:'半相',name:'白昼的边界',note:'沿晨昏线对照石墨台地。受光的棱面比深谷先亮。',center:[.594,.51],radius:.447,range:3.83,angle:93,roll:156,spin:[-.73,-.62]},
  {label:'切线',name:'余烬地平线',note:'超巨星的下缘沉入石墨壳后，脉光仍沿着暗面延伸。',center:[.33,1.63],radius:1.19,range:1.52,angle:41,roll:66,spin:[.21,-.72]},
  {label:'正午',name:'壳层的褶皱',note:'向阳面几乎铺满视野。亮起的片层随入射角变换。',center:[.54,.501],radius:.652,range:2.36,angle:128,roll:20,spin:[2.84,1.16]},
  {label:'近掠',name:'双岔口',note:'贴近深裂谷，比较断壁的蓝色反光与谷底的金色热脉。',center:[.52,.52],radius:1.89,range:1.35,angle:78,roll:40,spin:[.057,.061]},
  {label:'夜航',name:'永夜弧',note:'绕到恒星投影的另一侧。黑夜中仍有零星裂谷发亮。',center:[.69,.54],radius:.263,range:7.3,angle:27,roll:184,spin:[1.3,.39]}
];
export const lenses=[
  ['合成','恒星照明、蓝色探灯反光与金色热脉合成。'],
  ['反光','关掉热脉。冷蓝是探灯的方向性反光示意。'],
  ['热脉','只增强模型中的发光裂谷，保留微弱地形参照。'],
  ['高程','相对起伏伪彩，深蓝为谷、青为坡、浅金为高地。']
];

export function project(index,width,height,spin,lens,zoom=1){
  const v=stations[index],a=Math.PI*v.angle/180,r=Math.PI*v.roll/180;
  const range=v.range,aspect=width/height,scale=Math.min(1,aspect/1.39);
  const focal=v.radius*scale*zoom*(range+Math.sqrt(range**2-1))/2;
  const distance=Math.hypot(1240,12,420)/14.5;
  const star=[Math.sin(a)*Math.cos(r),Math.sin(a)*Math.sin(r),-Math.cos(a)].map(x=>x*distance);
  const center=[v.center[0],.5+(v.center[1]-.5)*scale];
  return {width,height,center,focal,range,star,starRadius:248/14.5,spin,lens};
}
