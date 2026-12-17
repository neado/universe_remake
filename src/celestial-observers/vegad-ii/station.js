import {
  ACESFilmicToneMapping, PerspectiveCamera, Scene, WebGLRenderer,
  MathUtils, Raycaster, Vector2,
} from 'three';
import { makeVegaD2Globe, direction, target } from './globe.js';

export const stations = [
  // Title, observation, subcamera longitude, latitude, distance / R, phase,
  // illumination bearing in the camera plane, false-colour height mode.
  ['双弦断带', '先找到贯穿暗色高地的两组亮带，再沿斜带向北，定位带有放射纹的撞击坑。', 3, 10, 3.82, 32, 152, false],
  ['弦眼撞击坑', '沿坑壁寻找阶地和中央峰。偏向一侧的亮纹是模型中的抛射物，不是光束。', -26, 22, 1.69, 59, 16, false],
  ['错切交点', '顺着较窄的一组沟槽越过宽带。切穿关系是这里判断先后的线索。', 1, 2, 1.45, 55, 117, false],
  ['掠光剖面', '让光线擦过平行沟槽，比较向光坡和背光坡。调整光照，检验亮边是否跟着移动。', 30, 14, 1.83, 78, 115, false],
  ['南侧遗盆', '转到背面寻找双层残环。残环穿过暗区，在浅色沟带下逐渐消失。', 126, -23, 2.42, 27, -25, false],
  ['高差图谱', '假色表示相对起伏：深蓝低洼，青绿居中，赭黄隆起。不是观测波段，也不代表温度。', 111, -26, 1.7, 41, 172, true],
  ['北极坑原', '从高纬俯视密集坑群。比较暗原和明亮条带上的小坑轮廓，找出保存更完整的一侧。', -106, 68, 2.03, 49, 60, false],
  ['薄弦余照', '在弧形晨昏线旁寻找断续的亮边。减小相位角，观察同一地貌如何从阴影中浮现。', -50, -13, 3.49, 122, 24, false],
];

const clamp = MathUtils.clamp;
const wrap = lon => MathUtils.euclideanModulo(lon+180, 360)-180;
const two = n => String(n).padStart(2,'0');
const key = 'atlas.vegad-ii.pin.v1';
const coords = (lon,lat) => Math.abs(lat).toFixed(1)+'° '+(lat<0?'S':'N')+'　'+Math.abs(lon).toFixed(1)+'° '+(lon<0?'W':'E');
const markup = `
  <header>
    <div class="brand"><svg width="34" height="34" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="20" cy="20" r="14"/><path d="M5 29L35 11M6 17L34 25M16 5L22 1" /></svg>
      <div><b>ATLAS DRIFT</b><small>ORBITAL FIELD NOTES</small></div></div>
    <div class="line"></div><span class="scope">织女星系　/　Vega d　/　卫星 II</span>
    <button data-do="leave">退出观测　×</button>
  </header>
  <main>
    <div class="info">
      <div class="meta">VEGA-D2　/　虚构冰卫星</div>
      <div class="head"><strong></strong><h1></h1></div>
      <p class="copy"></p>
      <nav aria-label="选择观测站"></nav>
      <div class="journey"><button data-do="back" aria-label="上一站">←</button><span></span><button data-do="next" aria-label="下一站">→</button></div>
      <section class="log">
        <small>FIELD MARK　/　观测标记</small>
        <output>点击月面，记录一处地貌</output>
        <button data-do="recall" disabled>回到标记　↗</button>
      </section>
      <div class="footnote">实测背景：织女星碎屑盘<br>地貌推演：冰壳断裂与撞击<br>虚构设定：母星、卫星及全部地形</div>
    </div>
    <div class="view">
      <canvas aria-label="Vega-D2 三维观测，方向键转动，加减键缩放" tabindex="0"></canvas>
      <div class="pin" hidden></div>
      <div class="read"><i></i><span></span></div>
      <div class="tag"></div>
      <div class="bar" hidden><div></div>低　　　相对高差　　　高</div>
      <div class="guide">拖动旋转　/　滚轮变焦　/　点选标记</div>
    </div>
  </main>
  <footer>
    <div class="switch"><button data-do="visible">反射光</button><button data-do="height">高差假色</button></div>
    <label>距离 <input name="dist" aria-label="相机距离" min="1.22" max="5.5" step=".01" type="range"><span></span></label>
    <label>相位角 <input name="phase" aria-label="相位角" min="0" max="156" step="1" type="range"><span></span></label>
    <button data-do="reset">复位</button>
  </footer>`;

/** Mount on a dedicated host. Return an idempotent cleanup callback. */
export function mountVegaD2(host, { onExit = () => {}, initial = 0 } = {}) {
  if (!Number.isInteger(initial) || !stations[initial]) throw new RangeError('unknown station');
  const root = host.shadowRoot ?? host.attachShadow({mode:'open'});
  root.innerHTML = '<style>'+css+'</style>'+markup;
  const $ = s => root.querySelector(s);
  const canvas = $('canvas');
  const renderer = new WebGLRenderer({canvas, antialias:true, alpha:true});
  const scene = new Scene(), camera = new PerspectiveCamera(38,1,.01,15);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  const globe = makeVegaD2Globe(1);
  scene.add(globe);
  const ctrl = new AbortController();
  const on = (node,type,fn) => node.addEventListener(type,fn,{signal:ctrl.signal});
  const range = name => $('input[name='+name+']');
  const action = name => $('[data-do='+name+']');
  const raycaster = new Raycaster();
  let lon, lat, dist, phase, bearing, height, index, pin, drag, frame, closed = false;
  try {
    const xy = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(xy) && xy.length===2 && xy.every(Number.isFinite)
        && Math.abs(xy[0])<=180 && Math.abs(xy[1])<=90) pin=xy;
  } catch { /* storage may be denied in sandboxed embeds */ }
  $('nav').innerHTML = stations.map(([title],i)=>
    '<button aria-label="'+title+'" data-stop="'+i+'">'+two(i+1)+'</button>').join('');
  function render() {
    frame = undefined;
    if (closed) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w/h;
    camera.fov = MathUtils.radToDeg(2*Math.atan(Math.tan(19*Math.PI/180)/Math.min(1,w/h)));
    camera.updateProjectionMatrix();
    const normal = direction(lon,lat);
    camera.position.copy(normal).multiplyScalar(dist);
    camera.lookAt(0,0,0);
    const q = MathUtils.degToRad(phase), b = MathUtils.degToRad(bearing);
    globe.material.uniforms.uLight.value.set(Math.cos(b)*Math.sin(q),Math.sin(b)*Math.sin(q),Math.cos(q))
      .applyQuaternion(camera.quaternion);
    globe.material.uniforms.uRelief.value = height ? 1 : 0;
    renderer.render(scene,camera);
    $('.read span').textContent = coords(lon,lat);
    $('.tag').textContent = height?'RELIEF　/　相对高差':'VIS　/　反射光模拟';
    $('.bar').hidden = !height;
    for (const [name,value,label] of [['dist',dist,dist.toFixed(2)+' R'],['phase',phase,phase+'°']]) {
      range(name).value = value;
      range(name).nextElementSibling.textContent = label;
    }
    for (const f of ['height','visible']) action(f).setAttribute('aria-pressed', String((f==='height')===height));
    if (pin) {
      action('recall').disabled=false;
      $('output').textContent=coords(...pin);
      const p = direction(...pin);
      const show = p.dot(camera.position)>1;
      p.project(camera);
      $('.pin').hidden=!show || Math.abs(p.x)>.97 || Math.abs(p.y)>.97;
      $('.pin').style.left=(p.x+1)*50+'%';
      $('.pin').style.top=(1-p.y)*50+'%';
    }
    canvas.dataset.render = String(Number(canvas.dataset.render||0)+1);
  }
  function redraw() {
    if (!closed && frame===undefined) frame=requestAnimationFrame(render);
  }
  function select(n) {
    index = MathUtils.euclideanModulo(n,stations.length);
    const [title,desc,x,y,d,s,b,relief] = stations[index];
    lon=x; lat=y; dist=d; phase=s; bearing=b; height=relief;
    $('h1').textContent=title;
    $('.copy').textContent=desc;
    $('.head strong').textContent=two(index+1);
    $('.journey span').textContent='观测站　'+two(index+1)+' / '+two(stations.length);
    root.querySelectorAll('[data-stop]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    redraw();
  }
  function point(e) {
    const rect=canvas.getBoundingClientRect();
    raycaster.setFromCamera(new Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
    const hit=raycaster.intersectObject(globe)[0];
    if (!hit) return;
    const v=hit.point.normalize();
    pin=[MathUtils.radToDeg(Math.atan2(v.x,v.z)),MathUtils.radToDeg(Math.asin(clamp(v.y,-1,1)))];
    try { localStorage.setItem(key,JSON.stringify(pin)); } catch { /* in-memory pin */ }
    redraw();
  }
  on(canvas,'pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,lon,lat,moved:false};
  });
  on(canvas,'pointermove',e=>{
    if (!drag || !e.isPrimary) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    drag.moved=true;
    const scale=45*(dist-1)/Math.min(canvas.clientWidth,canvas.clientHeight);
    lon=wrap(drag.lon-dx*scale); lat=clamp(drag.lat+dy*scale,-89.9,89.9); redraw();
  });
  on(canvas,'pointerup',e=>{ if (e.isPrimary) { if (drag && !drag.moved) point(e); drag=null; } });
  on(canvas,'lostpointercapture',()=>{drag=null;});
  on(canvas,'wheel',e=>{ e.preventDefault(); dist=clamp(dist+Math.sign(e.deltaY)*.17,1.22,5.5); redraw(); });
  on(range('phase'),'input',e=>{phase=e.target.valueAsNumber;redraw();});
  on(range('dist'),'input',e=>{dist=e.target.valueAsNumber;redraw();});
  on(root,'click',e=>{
    const el=e.target.closest('button');
    if (!el) return;
    if (el.dataset.stop!==undefined) return select(+el.dataset.stop);
    switch (el.dataset.do) {
      case 'back': return select(index-1);
      case 'next': return select(index+1);
      case 'reset': return select(index);
      case 'leave': return leave();
      case 'visible': height=false; break;
      case 'height': height=true; break;
      case 'recall': if (pin) { [lon,lat]=pin; phase=32; dist=1.68; } break;
    }
    redraw();
  });
  on(root,'keydown',e=>{
    if (e.key==='Escape') return leave();
    if (e.target!==canvas) return;
    switch (e.key) {
      case 'ArrowLeft': lon=wrap(lon-5); break;
      case 'ArrowRight': lon=wrap(lon+5); break;
      case 'ArrowUp': lat=clamp(lat+5,-89.9,89.9); break;
      case 'ArrowDown': lat=clamp(lat-5,-89.9,89.9); break;
      case '+': case '=': dist=Math.max(1.22,dist-.2); break;
      case '-': dist=Math.min(5.5,dist+.2); break;
      default: return;
    }
    e.preventDefault(); redraw();
  });
  const observer = new ResizeObserver(()=>{
    if (closed) return;
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    redraw();
  });
  observer.observe(canvas);
  select(initial); canvas.focus({preventScroll:true});
  function dispose() {
    if (closed) return;
    closed=true;
    ctrl.abort(); observer.disconnect(); cancelAnimationFrame(frame);
    globe.geometry.dispose(); globe.material.dispose(); renderer.dispose();
    root.replaceChildren();
  }
  function leave() { dispose(); onExit({id:target.id,marker:pin}); }
  return dispose;
}

const css = `
  :host{display:block;height:100%;min-height:480px;box-sizing:border-box;color:#e5edf3;
    background:#080e16;font:15px "Noto Sans CJK SC",sans-serif;line-height:1.5;--gold:#edc286;
    --muted:#9aafbc;--line:#2b3945;--mono:"DejaVu Sans Mono",monospace}
  *{box-sizing:border-box} [hidden]{display:none!important}
  button{color:inherit;background:transparent;border:none;cursor:pointer;font:inherit;padding:7px 10px}
  button:hover:not(:disabled),button:focus-visible{color:var(--gold);background:#1d2a35}
  button:disabled{cursor:default;color:#6e8090}button:focus-visible,canvas:focus-visible{outline:1px solid var(--gold);outline-offset:-2px}
  header,footer,.brand,.head,.journey,.read,.switch,label{display:flex;align-items:center}
  header,footer{padding:0 3.3%;gap:28px;background:#0c131d}
  header{height:76px;border-bottom:1px solid var(--line)}
  .brand{gap:14px;color:var(--gold)}.brand b{font:700 16px sans-serif;letter-spacing:3px;color:#eef5fa}
  .brand small{display:block;font-size:9px;margin-top:4px;letter-spacing:1.95px}
  .line{flex:1;height:1px;background:var(--line)}.scope{color:var(--muted);font-size:14px}
  header button,footer>button{border:1px solid #425363;border-radius:5px;padding:8px 15px;font-size:14px}
  main{height:calc(100% - 156px);display:grid;grid-template-columns:clamp(290px,28%,395px) 1fr}
  .info{display:flex;flex-direction:column;justify-content:center;padding:7% 10% 7% 12%;background:#0c131d;
    border-right:1px solid var(--line);overflow:auto}
  .meta,small,.tag,.read,.bar,.guide{font:12px var(--mono),"Noto Sans CJK SC",sans-serif;letter-spacing:1.1px}
  .meta{color:var(--gold);font-size:14px}.head{margin:18px 0 14px;gap:15px}
  .head strong{font:italic 30px Georgia,serif;color:var(--gold)}h1{margin:0;font-size:clamp(25px,2.2vw,37px);font-weight:500}
  p{margin:0;line-height:1.85;color:#c4d2db;min-height:100px;font-size:15px}
  nav{display:flex;gap:4px;justify-content:space-between;margin-top:10px}
  nav button{flex:1;padding:9px 0;border-top:2px solid #425360;color:var(--muted);font:12px var(--mono)}
  nav button[aria-pressed=true]{border-color:var(--gold);color:var(--gold)}
  .journey{justify-content:space-between;font-size:13px;color:var(--muted);margin-bottom:6%}
  .journey button{color:#e5edf3;font:24px sans-serif;padding:7px 5px}
  .log{border-block:1px solid var(--line);padding:20px 0;display:grid;gap:9px}
  small{color:#90c4c8}output{font:14px var(--mono),"Noto Sans CJK SC",sans-serif}
  .log button{padding:0;justify-self:start;color:var(--gold);font-size:13px}.log button:disabled{color:#8497a7}
  .footnote{color:var(--muted);font-size:13px;line-height:1.9;margin-top:7%}
  .view{position:relative;overflow:hidden;background:radial-gradient(ellipse at 30% 40%,#101b28,#02050a 67%)}
  canvas{width:100%;height:100%;display:block;touch-action:none;outline:none;cursor:grab}
  canvas:active{cursor:grabbing}canvas:focus-visible{outline:1px solid #45606d;outline-offset:-1px}
  .pin{position:absolute;width:22px;height:22px;border:2px solid #ffd18d;outline:1px solid #172330;border-radius:50%;
    transform:translate(-50%,-50%);pointer-events:none;box-shadow:0 0 0 5px #0004}
  .read,.tag,.guide,.bar{position:absolute;pointer-events:none;background:#050a12ba;border-radius:3px;color:#c8d9e4;padding:7px 10px}
  .read{top:18px;left:18px;gap:10px}.read i{width:6px;height:6px;border-radius:50%;background:#92d5cb}
  .tag{right:18px;top:18px}.guide{bottom:18px;right:18px}.bar{left:18px;bottom:18px}
  .bar div{height:5px;background:linear-gradient(90deg,#20447c,#6ec7ba,#ffa53a);margin-bottom:4px}
  footer{height:80px;border-top:1px solid var(--line);justify-content:space-between}
  .switch{border:1px solid #435362;border-radius:5px;overflow:hidden}
  .switch button{font-size:14px;padding:9px 18px}.switch [aria-pressed=true]{background:#edc286;color:#18232e}
  label{gap:12px;color:var(--muted);font-size:14px;white-space:nowrap}
  input{accent-color:var(--gold);width:clamp(85px,14vw,240px)}
  label span{font:13px var(--mono);width:64px;color:#edf4f8}
  @media(max-height:690px) and (min-width:821px){.info{padding:10px 8%;justify-content:flex-start}.footnote{margin-top:8px}.log{padding:10px 0}.head{margin:6px 0}.journey{margin-bottom:0}.copy{min-height:0}}
  @media(max-width:820px){
    header{height:56px;gap:12px}.brand{gap:6px}.brand b{font-size:13px}.scope,.brand small,.footnote,.log small,.guide,.journey{display:none}
    header button,footer>button{font-size:12px;padding:6px 9px}
    main{height:calc(100% - 163px);display:flex;flex-direction:column-reverse}
    .view{flex:1;min-height:170px}.info{padding:10px 14px;display:grid;grid-template-columns:1fr 1fr;gap:4px;overflow:visible}
    .meta{font-size:11px;align-self:center;grid-column:2;grid-row:1;text-align:right}.head{grid-column:1;grid-row:1;gap:8px;margin:0}
    .head strong{font-size:18px}h1{font-size:18px}p{font-size:13px;min-height:0;line-height:1.55}
    p,nav,.log{grid-column:1/-1}nav{margin:4px 0 0}.log{display:flex;align-items:center;justify-content:space-between;border:0;padding:0}
    output,.log button{font-size:12px}.tag,.read,.bar{font-size:10px;letter-spacing:0;padding:5px}
    .tag{top:10px;right:8px}.read{top:10px;left:8px}.bar{left:8px;bottom:6px}
    footer{height:107px;display:grid;grid-template-columns:1fr auto;gap:3px 9px;padding:6px 14px}
    .switch{justify-self:start}.switch button{font-size:12px;padding:6px 12px}
    footer>button{grid-column:2;grid-row:1}label{font-size:12px;grid-column:1/-1;gap:8px}label input{flex:1}
    label span{width:55px;text-align:right;font-size:12px}
  }
`;
