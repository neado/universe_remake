// Text-only route replay. Fixture delivery is not a live B07 integration.
import { initial, inspect, restore, step } from './h02.mjs';

let state = initial;
const near = { x: -0.6, z: 0 };
function act(label, event, feet) {
  const result = step(state, event, feet);
  state = result.state;
  const view = inspect(state, feet);
  console.log(label, view.message, view.gauge, result.effect ? '【雨幕经过一次】' : '');
}

act('B07 核对', { type: 'seen' });
act('货车靠站（测试输入）', { type: 'receipt', from: 'B07', to: 'H02', cargo: 'ice' });
act('走到窗边', { type: 'arrive' }, near);
act('划过触槽', { type: 'divert' }, near);
state = restore(JSON.stringify(state));
act('再访', { type: 'divert' }, near);
