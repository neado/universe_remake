import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const path=process.argv[2]??'ATLAS-DRIFT-A03-主角拍摄排练.html';
const html=readFileSync(path,'utf8');
const match=html.match(/<script>([\s\S]+)<\/script>/u);
assert(match&&!/<script[^>]+\bsrc=/u.test(html));
const expr=/new [\w$]+\(\{antialias:!0\}\)/g;
assert.equal([...match[1].matchAll(expr)].length,1);
const E=(action)=>{const listeners=new Map();return {listeners,dataset:{action},clientWidth:540,clientHeight:960,
 prepend(){},setPointerCapture(){},addEventListener(n,fn){listeners.set(n,fn);}}};
const [frame,status,camera]=[E(),E(),E()];
const w=E(),dom=E(),nodes={frame,status,camera},buttons=['interact','back','view','face'].map(E);
let now=1,callback,scene,shot;
const fake={domElement:dom,setClearColor(){},setPixelRatio(){},setSize(){},clear(){},clearDepth(){},render(s,c){scene=s;shot=c;}};
runInNewContext(match[1].replace(expr,'globalThis.__renderer'),{__renderer:fake,window:{devicePixelRatio:1.4},
 document:{getElementById:id=>nodes[id],querySelectorAll(){return buttons;}},
 addEventListener:(n,f)=>w.addEventListener(n,f),
 requestAnimationFrame(c){callback=c;},performance:{now:()=>now},
 URLSearchParams,atob,console},{timeout:30000});
const key=(code,l=true)=>w.listeners.get(l?'keydown':'keyup')({code,preventDefault(){}});
const pointer=(name,x,y)=>dom.listeners.get(name)({pointerId:8,clientX:x,clientY:y});
const step=(n=1)=>{for(let i=0;i<n;i++){now+=16.667;callback(now);}};
const click=k=>buttons.find(b=>b.dataset.action===k).listeners.get('click')();
step();const hero=scene.getObjectByName('A03 Civic Hero — same Foldtide actor');assert(hero&&hero.visible&&shot.aspect===.5625);
key('KeyV');step();assert(!hero.visible&&camera.textContent==='第一人称');
click('view');step();assert(hero.visible&&camera.textContent==='第三人称');
key('KeyW');step(65);key('KeyW',false);step(30);assert(hero.position.z<-2.3);
const head=hero.getObjectByName('UncoveredHumanHead'),g=head.rotation.y;
pointer('pointerdown',238,362);pointer('pointermove',403,318);pointer('pointerup',403,318);step(56);
assert(Math.abs(g-head.rotation.y)>.24&&hero.position.y===0);
click('face');step();assert(shot.fov===38);key('KeyC');step();assert(shot.fov===49);
key('KeyE');step(450);assert(status.textContent.includes('呼叫'));
click('interact');step(253);assert(status.textContent.includes('接驳桥'));
key('KeyE');step(322);assert(status.textContent.includes('登车'));
key('KeyE');step(35);assert(status.textContent==='车厢 · 可以拖动看窗外');
const a=hero.position.clone();step(120);assert(a.distanceTo(hero.position)>.39);
step(1300);assert(status.textContent.includes('下车'));click('interact');step(3);
assert(!status.textContent.startsWith('车厢'));key('KeyQ');step(715);assert(hero.position.z>-.04);
console.log('PASS exact single-file HTML: native third/first person, key/mouse, bridge, real board, aisle step, stop and return; render stubs only');
