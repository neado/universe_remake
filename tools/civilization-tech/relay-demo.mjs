import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { names, run, restore } from './relay.mjs';

const options = process.argv.slice(2);
const token = s => Buffer.from(JSON.stringify(s.record)).toString('base64url');
const from = options[0] === '--from' ? options.splice(0, 2)[1] : null;
let initial = run();
if (from !== null) {
  try {
    if (!from || from.length > 2048) throw Error();
    initial = restore(Buffer.from(from, 'base64url').toString());
  } catch {
    console.error('无效回访码。');
    process.exit(1);
  }
}
const show = e => console.log(
  '[班' + e.tick + ' / 余' + e.reserve + '] ' + (e.online ? '联机' : '离线') + ' · ' + e.message);
const summary = s => console.log('远汐 · 探索堡垒 | 本地临时权限' + (s.localPower ? '生效' : '关闭')
  + ' | 已交还记录 ' + s.published + ' | ' + (s.nextRotation ? '轮换恢复' : '班线未恢复')
  + ' | 新增殖民世界 ' + s.coloniesAdded);

console.log('ATLAS DRIFT / 远汐 · 独立规则演练，非正式航线');
if (options[0] === '--play') {
  const rl = createInterface({ input: stdin, output: stdout });
  console.log('精密芯送往远汐。12 格中 2 格维生、1 格救援，不得动用。');
  let s = initial;
  try {
    while (!s.outcome) {
      const choices = Object.entries(names).filter(([cmd]) => {
        try { run([...s.record.commands, cmd]); return true; } catch { return false; }
      });
      console.log(choices.map(([cmd, label], i) => (i + 1) + ' ' + label).join('  '));
      const input = (await rl.question('选择序号 > ')).trim();
      const cmd = choices[Number(input) - 1]?.[0];
      if (!cmd) continue;
      s = run([...s.record.commands, cmd]);
      show(s.events.at(-1));
      console.log('回访码：' + token(s));
    }
    summary(s);
  } finally { rl.close(); }
} else {
  const plan = from !== null ? [...initial.record.commands, ...options] : options.length ? options : ['jump', 'check', 'mark', 'tow', 'land', 'fit', 'verify'];
  try {
    const s = run(plan);
    s.events.forEach(show);
    summary(restore(JSON.stringify(s.record)));
    console.log('回访码：' + token(s));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
