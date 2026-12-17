import {ID,SYSTEM,BOUNDARY,MODE,SOURCES,VIEWS,exact} from './model.js';
const active=new WeakMap();
const el=(d,k,t)=>{const n=d.createElement(k);if(t)n.textContent=t;return n;};
function paintStyle(doc){
 if(doc.getElementById('twin-transit-style'))return;
 const s=el(doc,'style',`
 [data-twin-transit]{position:fixed;z-index:26;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);
  width:min(765px,calc(100% - 18px));box-sizing:border-box;padding:8px 11px;color:#edf0f2;background:#121c28ee;
  border:1px solid #728492;border-radius:10px;box-shadow:0 10px 25px #060a12aa;max-height:calc(100dvh - 24px);overflow:auto;font:12.5px/1.39 system-ui,sans-serif}
 [data-twin-transit] header,[data-twin-transit] section{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 5px}
 [data-twin-transit] header strong{color:#e5d5b9;font-size:14px;flex:1}
 [data-twin-transit] small{display:inline-block;width:48px;color:#b2c2cf}
 [data-twin-transit] button{font:inherit;min-height:34px;color:#eaf0f6;border:1px solid #778998;border-radius:5px;padding:3px 8px;background:#233345;touch-action:manipulation}
 [data-twin-transit] button[aria-pressed=true]{background:#3d5769;border-color:#bad6ea}
 [data-twin-transit] :focus-visible{outline:2px solid #f5c97d;outline-offset:2px}
 [data-twin-transit] output{display:block;color:#cce7fa;margin-top:3px}
 [data-twin-transit] details{color:#aebfcf;font-size:11.5px;margin-top:4px}
 [data-twin-transit] details p{margin:4px 0}
 [data-twin-transit] a{color:#b5d9ee;margin-right:9px;display:inline-block}
 [data-twin-transit][data-quiet=true]{left:auto;right:11px;width:auto;transform:none;background:none;border:0;box-shadow:none;padding:0}
 [data-twin-transit][data-quiet=true] header{margin:0}
 [data-twin-transit][data-quiet=true] :is(section,output,details,strong,[data-bt-play],[data-bt-reset],[data-bt-exit]){display:none}
 [data-twin-transit][data-quiet=true] button{background:#151b23;opacity:.76}
 body:has([data-twin-transit]) :is(#cinematic-dive-hud,#scan-toast){visibility:hidden}
 body:has([data-twin-transit][data-quiet=true]) :is(.bridge-topbar,.bridge-controls,.colony-panel,.overview-mode-chip,.space-markers,.cinema-exit-hint,#ribbon-settings,#ribbon-settings > summary){visibility:hidden!important}
 @media(max-width:540px){[data-twin-transit] button{min-height:42px;padding:3px 6px}[data-twin-transit] small{width:35px}}
 `);
 s.id='twin-transit-style';doc.head.append(s);
}
function guideFocus(doc){
 const win=doc.defaultView, key=doc.getElementById('btn-colony');if(!win||!key)return;
 let tries=0;
 const next=()=>{
  if(active.has(doc)||![doc.body,key].includes(doc.activeElement))return;
  if(key.getClientRects().length&&win.getComputedStyle(key).visibility==='visible'){key.focus({preventScroll:true});return;}
  if(++tries<14)win.requestAnimationFrame(next);
 };
 win.requestAnimationFrame(next);
}
export function syncTwinTransit(T,doc,scene,reset){
 const cur=active.get(doc),d=scene.wonderDive,valid=scene.currentSystemId===SYSTEM&&d?.active&&d.systemId===SYSTEM&&d.bodyId===ID;
 if(cur&&(!valid||cur.d!==d)){
  const focused=cur.panel.contains(doc.activeElement);
  cur.art.frame.visible=false;cur.art.setMode('middle');cur.panel.remove();active.delete(doc);
  if(focused&&scene.currentSystemId===SYSTEM&&!valid)guideFocus(doc);
 }
 if(!valid)return;
 if(active.has(doc))return;
 const obj=scene.wonderMeshes.find(q=>exact(SYSTEM,q.spec)),art=obj?.mesh?.userData.twinTransit;if(!art)return;
 paintStyle(doc);art.ensure();art.setMode('middle');art.frame.visible=true;
 const panel=el(doc,'aside'),head=el(doc,'header'),viewOptions=el(doc,'section'),modeOptions=el(doc,'section'),read=el(doc,'output');
 panel.dataset.twinTransit=ID;panel.dataset.quiet='false';panel.setAttribute('aria-label','虚构双星碎岩带 · 一伴双影');
 read.setAttribute('aria-live','polite');
 let view='motion';
 function btn(key,id,text,action){const b=el(doc,'button',text);b.type='button';b.dataset[key]=id;b.addEventListener('click',action);return b;}
 const play=btn('btPlay','1','',()=>{reset();d.paused=!d.paused;if(!d.paused)view='motion';refresh();});
 const quiet=btn('btQuiet','1','清爽取景',()=>{
  d.twinTransitQuiet=panel.dataset.quiet!=='true';panel.dataset.quiet=String(d.twinTransitQuiet);
  quiet.textContent=d.twinTransitQuiet?'显示观测':'清爽取景';quiet.setAttribute('aria-expanded',String(!d.twinTransitQuiet));
 });
 quiet.setAttribute('aria-expanded','true');
 head.append(el(doc,'strong','双星碎岩带 / 一伴双影'),play,
  btn('btReset','1','复位',()=>{reset();view='field';d.u=VIEWS.field[0];d.paused=true;art.setMode('middle');refresh();}),
  btn('btExit','1','接管 [Esc]',()=>{reset();scene.stopWonderDive();}),quiet);
 viewOptions.append(el(doc,'small','镜头'));modeOptions.append(el(doc,'small','伴星'));
 for(const [k,[u,title]] of Object.entries(VIEWS))viewOptions.append(btn('btView',k,title,()=>{reset();view=k;d.u=u;d.paused=true;art.setMode('middle');refresh();}));
 for(const [k,[title]] of Object.entries(MODE))modeOptions.append(btn('btMode',k,title,()=>{
   reset();
   if(view!=='ridge'){view='ridge';d.u=VIEWS.ridge[0];}
   d.paused=true;art.setMode(k);refresh();
  }));
 const details=el(doc,'details');details.append(el(doc,'summary','虚构模型 · 伴星在真实小行星上投下影子了吗？'),el(doc,'p',BOUNDARY));
 for(const [name,url] of SOURCES){const a=el(doc,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}
 function refresh(){
  panel.dataset.view=view;panel.dataset.mode=art.mode;
  panel.querySelectorAll('[data-bt-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.btView===view)));
  panel.querySelectorAll('[data-bt-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.btMode===art.mode)));
  play.textContent=d.paused?'继续巡礼':'暂停巡礼';
  const hint={motion:'选「追踪双影」，比较一颗小伴星投下的两处阴影。',field:'在散乱的碎岩间找到一大一小两颗岩体。',pair:'一颗小伴星挡住了两个方向的星光。',limb:'伴星表面的碎块，改变了影子的轮廓。'};
  read.textContent=view==='ridge'?'固定机位 · '+MODE[art.mode][1]:'虚构碎岩带 · '+hint[view];
 }
 panel.addEventListener('keydown',e=>{if(e.key!=='Escape'&&e.code!=='Escape')e.stopPropagation();});
 panel.append(head,viewOptions,modeOptions,read,details);doc.body.append(panel);active.set(doc,{panel,d,art});refresh();
}

// Scoped observational diagnostic for standalone route tests. Native scene
// and final camera matrix are read, never moved; units are synthetic only.
export function getTwinTransitProbe(T,scene){
 const dive=scene.wonderDive,sys=scene.currentSystemId;
 if(sys!==SYSTEM||!dive?.active||dive.systemId!==SYSTEM||dive.bodyId!==ID)return null;
 const entry=scene.wonderMeshes.find(o=>exact(sys,o.spec)),belt=entry?.mesh,art=belt?.userData.twinTransit;
 if(!art?.body||!art.frame.visible)return null;
 belt.updateWorldMatrix(true,true);scene.camera.updateMatrixWorld();
 const neg=belt.matrixWorld.clone().invert(),m=new T.Matrix4(),v=new T.Vector3(),w=new T.Vector3(),ctr=new T.Vector3();
 const eye=scene.camera.getWorldPosition(new T.Vector3()),forward=scene.camera.getWorldDirection(new T.Vector3());
 const localEye=eye.clone().applyMatrix4(neg),localShip=scene.shipPos.clone().applyMatrix4(neg);
 const dir=eye.clone().add(forward).applyMatrix4(neg).sub(localEye).normalize();
 let stockY,lo=Infinity,hi=-Infinity,nearShip=Infinity,nearEye=Infinity,lit120=0,lit360=0,lit800=0,stock=0,local=0;
 for(const node of [belt.userData.rockInst,art.cluster]){
  const fine=node===art.cluster;if(!node.visible)continue;
  if(!node.geometry.boundingSphere)node.geometry.computeBoundingSphere();
  for(let i=0;i<node.count;i++){
   node.getMatrixAt(i,m);
   ctr.setFromMatrixPosition(m);node.localToWorld(ctr);
   const extent=node.geometry.boundingSphere.radius*Math.max(v.setFromMatrixColumn(m,0).length(),v.setFromMatrixColumn(m,1).length(),v.setFromMatrixColumn(m,2).length());
   v.copy(ctr).applyMatrix4(neg);
   lo=Math.min(lo,v.y-extent);hi=Math.max(hi,v.y+extent);
   v.copy(node.geometry.boundingSphere.center).applyMatrix4(m).applyMatrix4(node.matrixWorld);
   nearShip=Math.min(nearShip,v.distanceTo(scene.shipPos)-extent);
   nearEye=Math.min(nearEye,v.distanceTo(eye)-extent);
   const d=w.copy(ctr).sub(eye).length();if(w.dot(forward)<=0)continue;
   v.copy(ctr).project(scene.camera);
   if(Math.abs(v.x)>1.03||Math.abs(v.y)>1.03)continue;
   if(d<=120)lit120++;
   if(d<=360){lit360++;if(fine)local++;else stock++;}
   if(d<=800)lit800++;
  }
  if(!fine)stockY=[lo,hi];
 }
 let ray=null;
 const {innerR,outerR}=entry.spec;
 for(let d=0;d<=800;d+=.5){
  v.copy(localEye).addScaledVector(dir,d);const r=Math.hypot(v.x,v.z);
  if(r>=innerR&&r<=outerR&&v.y>=stockY[0]&&v.y<=stockY[1]){ray=d;break;}
 }
 let foreign=null, rayCover=null;
 for(const obstacle of scene.wonderMeshes){
  const s=obstacle.spec;if(s?.id===ID||s?.isAsteroidBelt||!(s?.radius>0)||!obstacle.mesh.visible)continue;
  if(s.isComet)continue;
  const center=obstacle.mesh.getWorldPosition(v),k=obstacle.mesh.getWorldScale(w);
  const radius=s.radius*Math.max(k.x,k.y,k.z);
  const clearance=Math.min(center.distanceTo(eye),center.distanceTo(scene.shipPos))-radius;
  if(!foreign||clearance<foreign.clearance)foreign={id:s.id,clearance};
  w.copy(center).sub(eye);const axis=w.dot(forward),t=w.lengthSq()-axis*axis;
  if(axis>0&&t<radius*radius){
   const enter=axis-Math.sqrt(Math.max(0,radius*radius-t));
   if(enter>=0&&(!rayCover||enter<rayCover.distance))rayCover={id:s.id,distance:enter};
  }
 }
 
 // Project the *rendered* mesh vertices, not an analytic ellipsoid proxy.
 const body=art.body,p=body.geometry.attributes.position;
 const viewProj=scene.camera.projectionMatrix.clone().multiply(scene.camera.matrixWorldInverse).multiply(body.matrixWorld);
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(viewProj);
  x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);
 }
 for(const obj of [art.body,art.moon]){
 const sphere=obj.geometry.boundingSphere.clone().applyMatrix4(obj.matrixWorld);
 nearShip=Math.min(nearShip,sphere.center.distanceTo(scene.shipPos)-sphere.radius);
 nearEye=Math.min(nearEye,sphere.center.distanceTo(eye)-sphere.radius);
 }
 const bounds={x0,x1,y0,y1,width:(x1-x0)/2,height:(y1-y0)/2};
 return {body:ID,system:sys,u:dive.u,bounds,mode:art.mode,stockY,moon:art.moon.position.toArray(),shadow:body.material.uniforms.uTwinShadow.value,stockCount:belt.userData.rockInst.count,nearestForeignSolid:foreign,foreignSolidOnCenterRay:rayCover,xyzEye:localEye.toArray(),xyzShip:localShip.toArray(),
  rockVisible:belt.userData.rockInst.visible,annulus:[innerR,outerR],outerY:[lo,hi],fov:scene.camera.fov,
  nearestShipRockSurface:nearShip,nearestEyeRockSurface:nearEye,renderedCentersInView:{v120:lit120,v360:lit360,v800:lit800},
  inViewStockWithin360:stock,inViewLocalWithin360:local,centerRaySlabIntersectionAt:ray};
}
