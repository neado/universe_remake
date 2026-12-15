// Keep DOM and route decisions separate. A tap queues an action, never a teleport.
export function walkHud(state) {
  const atDoor = state.atGate && !state.guide;
  const toDoor = state.guide === -1 || state.atLookout;
  const distance = toDoor ? state.toGate : state.toLookout;
  const stage = state.atGate ? 'A03 · 星舰接驳口' : state.atLookout ? 'A03 · 内壁观景台' : 'A03 · 环岸廊桥';
  const metric = state.atLookout ? '拖动画面环顾 · 原路返回舰门'
    : (toDoor ? '距舰门 ' : '距观景台 ') + distance.toFixed(1) + ' m · WASD 步行 / 拖动环顾';
  const actions = state.guide ? [['pause', '停止步行']]
    : state.atLookout ? [['gate', '走回舰门']]
    : [['platform', '走向观景台'], atDoor ? ['ship', '重新登舰'] : ['gate', '走回舰门']];
  return { stage, metric, actions };
}

export function walkCommand(scene, command) {
  const visit = scene.homeportArrival?.visit;
  if (!visit) return false;
  const state = visit.read();
  if (!walkHud(state).actions.some(([action]) => action === command)) return false;
  if (command === 'ship') return scene.reboardHomeport();
  if (command === 'pause') visit.walker.reset();
  else visit.walker.guide(command === 'platform' ? 1 : -1);
  return true;
}

export function bindWalkLook(canvas, scene) {
  let pointer = null;
  canvas.addEventListener('pointerdown', event => {
    const visit = scene.homeportArrival?.visit;
    if (!visit || pointer || event.button !== 0) return;
    pointer = { visit, id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!pointer || pointer.id !== e.pointerId || pointer.visit !== scene.homeportArrival?.visit) return;
    pointer.visit.look(e.clientX - pointer.x, e.clientY - pointer.y);
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, e => { if (e.pointerId === pointer?.id) pointer = null; });
  }
  return () => { pointer = null; scene.homeportArrival?.visit?.walker.reset(); };
}
