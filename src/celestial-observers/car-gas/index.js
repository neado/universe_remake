import {BOUNDARY,ID,SYSTEM,MODES,SOURCES,VIEWS,exact} from './model.js';

const active=new WeakMap();
const css=`
 [data-carina-ring=car-gas]{box-sizing:border-box;position:fixed;z-index:26;left:50%;bottom:max(10px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(680px,calc(100% - 16px));padding:8px 11px;color:#eef0fa;background:#161a2bf2;border:1px solid #857b9a;border-radius:8px;font:13px/1.4 system-ui,sans-serif}
 [data-carina-ring=car-gas] :is(header,section){display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:0 0 5px}
 [data-carina-ring=car-gas] strong{flex:1;min-width:180px;color:#ead9e9}
 [data-carina-ring=car-gas] small{min-width:39px;color:#cec6dc}
 [data-carina-ring=car-gas] button{min-height:39px;touch-action:manipulation;box-sizing:border-box;padding:4px 8px;color:#f2effa;background:#2c293c;border:1px solid #88809a;border-radius:5px;font:inherit}
 [data-carina-ring=car-gas] button[aria-pressed=true]{color:#211a32;background:#ded0e8;border-color:#f9e1ee}
 [data-carina-ring=car-gas] :focus-visible{outline:2px solid #f5dcb5;outline-offset:2px}
 [data-carina-ring=car-gas] output{display:block;margin:4px 0;color:#f4e7f3}
 [data-carina-ring=car-gas] details{font-size:12px;color:#dfd4e5}
 [data-carina-ring=car-gas] a{display:inline-block;margin:2px 11px 2px 0;color:#cde9ff}
 [data-carina-ring=car-gas] p{margin:5px 0}
 [data-carina-ring=car-gas][data-quiet=true]{left:auto;right:9px;transform:none;width:auto;background:none;padding:0;border:none}
 [data-carina-ring=car-gas][data-quiet=true] :is(strong,section,output,details,[data-carina-quit],[data-carina-play]){display:none}
 [data-carina-ring=car-gas][data-quiet=true] header{margin:0}
 body:has([data-carina-ring=car-gas]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-carina-ring=car-gas][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings,#sky-pass,#sky-cue){visibility:hidden}
 @media(max-width:540px){
  [data-carina-ring=car-gas]{padding:6px;max-height:44dvh;overflow:auto}
  [data-carina-ring=car-gas] button{min-height:44px;padding:4px 6px}
 }
`;
function make(doc,tag,text){
 const e=doc.createElement(tag);if(text)e.textContent=text;return e;
}
function button(doc,key,value,text,action){
 const b=make(doc,'button',text);b.type='button';b.dataset[key]=value;b.onclick=action;return b;
}
export function syncCarinaRing(doc,scene,reset){
 const d=scene.wonderDive,old=active.get(doc);
 const valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(old&&(!valid||old.d!==d)){old.control.reset();old.panel.remove();active.delete(doc);}
 if(!valid||old?.d===d)return;
 const control=scene.wonderMeshes.find(x=>exact(SYSTEM,x.spec))?.mesh?.userData?.carinaRing;
 if(!control)return;
 if(!doc.getElementById('carina-ring-style')){
  const style=make(doc,'style',css);style.id='carina-ring-style';doc.head.append(style);
 }
 control.reset();
 const panel=make(doc,'aside');panel.dataset.carinaRing=ID;panel.dataset.quiet='false';
 panel.setAttribute('aria-label','船底座原生环面观测');
 const header=make(doc,'header'),views=make(doc,'section'),modes=make(doc,'section');
 const note=make(doc,'output');note.dataset.carinaReadout='true';note.setAttribute('aria-live','polite');
 const details=make(doc,'details');details.append(make(doc,'summary','虚构天体 · 卡西尼实拍依据'),make(doc,'p',BOUNDARY),
  make(doc,'p','卡西尼从不同方向拍摄过土星环：在向光面明亮的致密带，背光时反而可比薄带暗。这里不搬运土星的环纹。两盏等仰角模型灯只改光路，不改粒子、环面、原生行星或机位；不是校准光度。'));
 for(const [text,href] of SOURCES){const a=make(doc,'a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 let view='motion';
 const redraw=()=>{
  const mode=control.mode();
  panel.dataset.mode=mode;panel.dataset.view=view;
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  note.textContent=MODES[mode][2];
  for(const el of views.querySelectorAll('[data-carina-view]'))el.setAttribute('aria-pressed',String(el.dataset.carinaView===view));
  for(const el of modes.querySelectorAll('[data-carina-mode]'))el.setAttribute('aria-pressed',String(el.dataset.carinaMode===mode));
 };
 const park=id=>{reset();view=id;d.u=VIEWS[id][0];d.paused=true;};
 const play=button(doc,'carinaPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused){view='motion';control.reset();}redraw();});
 const quit=button(doc,'carinaQuit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();});
 const quiet=button(doc,'carinaQuiet','1','清爽取景',()=>{
  const next=panel.dataset.quiet!=='true';panel.dataset.quiet=String(next);d.carinaRingQuiet=next;
  quiet.textContent=next?'显示观测控制':'清爽取景';quiet.setAttribute('aria-expanded',String(!next));
 });
 quiet.setAttribute('aria-expanded','true');
 header.append(make(doc,'strong','船底座 / 同一组环粒为什么忽亮忽暗'),play,quit,quiet);
 views.append(make(doc,'small','机位'));
 for(const [id,[,text]] of Object.entries(VIEWS))views.append(button(doc,'carinaView',id,text,()=>{park(id);redraw();}));
 modes.append(make(doc,'small','光路'));
 for(const [id,[,text]] of Object.entries(MODES))modes.append(button(doc,'carinaMode',id,text,()=>{
  // An optics comparison never changes the committed camera. Freeze current motion first.
  reset();d.paused=true;control.setMode(id);redraw();
 }));
 modes.append(button(doc,'carinaReset','1','重置',()=>{park('wide');control.reset();redraw();}));
 panel.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
 panel.append(header,views,modes,note,details);doc.body.append(panel);
 active.set(doc,{d,panel,control});redraw();
}
