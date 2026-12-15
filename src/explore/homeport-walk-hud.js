// Keep DOM and route decisions separate. A tap queues an action, never a teleport.
export function walkHud(state) {
  const transfer = state.transfer;
  const { rail } = state;
  if (transfer.trip) {
    const destination = transfer.trip === 'out' ? 'B07 湖岸' : 'A03 星舰泊位';
    const arrived = rail.phase === 'returned';
    return {
      stage: (arrived ? '到站 · ' : '环轨 → ') + destination,
      metric: arrived ? '列车已停稳' : '行程 ' + Math.floor(100 * rail.progress) + '% · 拖动环顾',
      actions: arrived ? [['off', '下车']] : [],
    };
  }
  if (transfer.station === 'b07') {
    const desk = ['lookout', '走向线路板'], door = ['door', '走回站台'];
    const { booked, seen, atDesk, atDoor, guide } = transfer;
    const actions = guide ? [['pause', '停止步行']]
      : atDoor && booked ? [['return', '上车 · 返回 A03'], desk]
      : atDesk && !seen ? [['inspect', '核对冰料去向'], door]
      : atDesk && !booked ? [['reserve', '预约回程'], door]
      : atDesk ? [door] : atDoor ? [desk] : booked ? [door, desk] : [desk, door];
    const stage = atDesk ? 'B07 · 冰料线路板' : atDoor ? 'B07 · 湖岸站台' : 'B07 · 湖岸换乘厅';
    const metric = booked ? '已预约 A03 · 在站台登车'
      : seen ? '已核对：冰料 → H02 环带温室 · 在板前预约回程'
      : atDesk ? '查看 07 线的冰料去向' : '线路板在右侧 · 距柜台 ' + state.toLookout.toFixed(1) + ' m';
    return { stage, metric, actions };
  }
  if (state.atLookout && !state.guide) {
    const waiting = rail.phase === 'arriving';
    const ready = rail.phase === 'ready';
    const action = ready && transfer.armed
      ? state.atTrain ? ['board', '登车 · B07'] : ['link', '沿廊桥走到车门']
      : ready ? ['select', '选择 B07 班次'] : ['select', '呼叫 B07 列车'];
    return {
      stage: state.atTrain ? 'A03 · 环轨车门' : 'A03 · 内壁观景台',
      metric: waiting ? '列车正在进站' : ready ? '列车已停稳 · 下一站 B07' : 'B07 湖岸换乘厅 · 07 线冰料去向',
      actions: [...(waiting || rail.phase === 'departing' ? [] : [action]), ['gate', '走回舰门']],
    };
  }
  const atDoor = state.atGate && !state.guide;
  const toDoor = state.guide === -1;
  const distance = toDoor ? state.toGate : state.toLookout;
  const stage = state.guide === 2 ? 'A03 · 登车廊桥' : state.atGate ? 'A03 · 星舰接驳口' : state.atLookout ? 'A03 · 内壁观景台' : 'A03 · 环岸廊桥';
  const metric = state.guide === 2 ? '距车门 ' + state.toTrain.toFixed(1) + ' m · 拖动环顾'
    : (toDoor ? '距舰门 ' : '距观景台 ') + distance.toFixed(1) + ' m · WASD 步行 / 拖动环顾';
  const actions = state.guide ? [['pause', '停止步行']]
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
  else if (command === 'link') visit.walker.guide(2);
  else if (command === 'platform' || command === 'gate') visit.walker.guide(command === 'platform' ? 1 : -1);
  else return visit.transferCommand(command);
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
