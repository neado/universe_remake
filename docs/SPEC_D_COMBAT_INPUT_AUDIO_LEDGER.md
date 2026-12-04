# Spec-D：战斗接入、输入音频收敛与档案迁移设计

> 状态：**详细设计草案待审阅**（2026-12-02）  
> 对应总蓝图模块：**M6 + M7 + Engine Host（Phase 5 收敛闭环）**  
> 上位依据：[MASTER_BLUEPRINT.md](MASTER_BLUEPRINT.md)（v1.1 已冻结） · [PROJECT_COMPLETION.md](PROJECT_COMPLETION.md)

---

## 1. 现状基线与核心收敛矛盾

### 现有代码基线
- **主游戏已有战斗与音频**：[main.js](file:///d:/Projects/univee-remake2/src/main.js)、[encounter-model.js](file:///d:/Projects/univee-remake2/src/encounter-model.js)（轻量射线碰撞/冷却）、[audio-feedback.js](file:///d:/Projects/univee-remake2/src/audio-feedback.js)（`ExpeditionAudio`，已具备 10 种音效与环境低频垫音）。
- **独立 3D 战斗模块**：[combat-sim.js](file:///d:/Projects/univee-remake2/src/combat/combat-sim.js)（无头确定性战术仿真核 `CombatSimulation`，支持 `theater: 'surface' | 'orbit'`、多武器、过热、闪避/翻滚、弱点扫描与追踪微导弹）、[combat-scene.js](file:///d:/Projects/univee-remake2/src/combat/combat-scene.js)、[asset-pipeline.js](file:///d:/Projects/univee-remake2/src/combat/asset-pipeline.js)。
- **探索模块独立部分**：[explore-app.js](file:///d:/Projects/univee-remake2/src/explore/explore-app.js) 自建简易 `bridgeAudio` 与独立键鼠状态。
- **本地档案**：[expedition-ledger.js](file:///d:/Projects/univee-remake2/src/expedition-ledger.js)（`LEDGER_VERSION = 1`，键名 `atlas-drift-ledger-v1`，目前遇到未知版本/未知字段直接判 `null` 清空重置）。

### 本设计必须解决的四大矛盾
1. **双战斗核冲突**：不能长期维护 `EncounterModel` 与 `CombatSimulation` 两套割裂的战斗规则与伤害算法；
2. **双轨资产体积红线冲突**：`eva-explorer.glb`（7.29 MB）+ `ex27-orion.glb`（2.32 MB）+ `fps-viewmodel.glb`（891 KB）不能打入单文件 `dist/atlas-drift.html`（总预算红线 `≤ 4 MB`）；
3. **三端输入与双音频冲突**：切视图、开抽屉、进出 PointerLock 时容易出现按键粘滞、PointerLock 未释放或双 `AudioContext` 鸣响；
4. **档案升级丢档风险**：直接改动 `LEDGER_VERSION` 会把老玩家已探索、已命名和已采集的本地存档静默重置。

---

## 2. 战斗系统整合架构（M6）

### 2.1 以 `CombatSimulation` 为单一战术核，按需动态加载
- **逻辑核统一（`surface` & `orbit`）**：
  - 将现有的 `CombatSimulation`（纯 JS 无头仿真，体积小且可被单测/探针直接验证）正式升级为主游戏的**统一战斗内核**；
  - 废弃原有简化版 `EncounterModel` 中的平行伤害计算（保留或转接其与既有测试探针兼容的接口壳，确保 `check:targeted` 历史探针过渡平滑，或同步更新探针绑定到统一适配器）。
- **分包与按需加载策略**：
  - **触发条件**：仅当 `domain === 'surface'` 进入战斗遭遇区，或 `domain === 'orbit'` 触发敌对拦截/主动切换战斗态（`combatActive = true`）时，通过动态 `import('./combat/combat-runtime.js')` 按需挂载战斗渲染与 VFX 层；
  - **独立调试入口保留**：`combat.html`（`npm run build:combat`）保留为“独立靶场/资产检验室”，直接共用同一套 `CombatSimulation` 与 `CombatVFXLayer`，不重复维护另一套逻辑。

### 2.2 资产双轨与单文件兜底（严守 ≤ 4 MB 红线）
| 战斗槽位 | 在线分块 Web (`dist/index.html`) | 离线单文件 (`dist/atlas-drift.html`) |
| --- | --- | --- |
| **`eva` (第三人称探索服)** | 按需异步加载 `eva-explorer.glb`（7.29 MB，Draco） | **禁止内联**：强制使用程序化关节模型 (`nms-player.js`) 兜底 |
| **`ex27` (ORION 轨道战机)** | 按需异步加载 `ex27-orion.glb`（2.32 MB，Draco） | **禁止内联**：强制使用过程式飞船模型 (`starfleet-craft.js`) 兜底 |
| **`fps` (第一人称武器手臂)** | 异步加载 `fps-viewmodel.glb`（891 KB） | 强制使用过程式武器手臂模型 (`fps-viewmodel.js`) 兜底 |
| **VFX & 弹道粒子** | 共享 `CombatVFXLayer`（纯代码 Shader/几何体） | 共享 `CombatVFXLayer`（0 外部资源增量） |

### 2.3 轨道与地表战斗闭环（正交挂载 `combatActive`）
- **地表战斗（`domain: 'surface'`, `combatActive: true`）**：
  - 保留 `EVA` 第三人称 (`eva_third`) 与 `FPS` 第一人称 (`fps`) 切换；
  - 支持主/副武器切换、电容弹匣装填（`R`）、磁力靴闪避冲刺、胸甲地形仪弱点扫描（`+25%` 暴击）；
  - 击毁哨兵掉落的矿石/元件直接写入统一 `ExpeditionLedger` 库存，且支持与 `crew` 队员补给交互联动（补给扣备用弹契约延续）。
- **轨道战斗（`domain: 'orbit' | 'system'`, `combatActive: true`）**：
  - 兼容旗舰（`starship-explorer`）和护航战机（`EX-27 ORION`）两套火力参数：矢量翻滚解除锁定、雷达齐射追踪微导弹、热能散热管过热控制；
  - 与 `Spec-A` 的轨道目标锁定雷达无缝合流：普通巡航时锁定小行星/行星做探索与采集；遭遇敌对无人机群或主动进入战斗演习区时，同一套准星与导弹/相位炮逻辑自动激活 `CombatSimulation` 伤害与护盾结算。

---

## 3. 统一输入独占路由（`InputRouter`）

针对目前 `main.js`、`explore-app.js`、`combat-app.js` 各自监听键鼠的现状，在宿主层建立唯一 `src/host/input-router.js`：

### 3.1 焦点模式与优先级栈
从高到低 4 级互斥优先级，高优先级激活时自动拦截并静默低优先级输入：
1. **Level 3 — 全局模态 / 抽屉态**（暂停菜单、星图抽屉、发现档案、帮助弹窗、殖民地合约面板）：
   - 自动退出 PointerLock；`Escape` 关闭当前最顶层面板；屏蔽一切移动、射击与相机旋转。
2. **Level 2 — 战斗 & 第一人称捕获态**（`rigMode === 'fps'` 或 `bridge` 主动锁定或 `combatActive`）：
   - 允许 canvas `requestPointerLock`（兼容无 PointerLock 环境下的拖拽回退）；
   - 左键/触控开火键绑定武器，右键瞄准，`R` 装填，`Z` 切枪，`Shift/Space` 闪避或矢量翻滚。
3. **Level 1 — 宇宙/星舰巡航与地表第三人称态**（`observer / ship_ext / eva_third`）：
   - 拖拽旋转视角、滚轮缩放、点击天体拾取与 `A/D/W/S` 航向/行走。
4. **Level 0 — 纯享空镜态（`cleanShotMode === true`）**：
   - 保留基本视角微调与 `[C]` / `Esc` 退出空镜，禁止误触发武器开火。

### 3.2 防粘滞与异常释放硬约束
- 切换 `domain` / `rigMode`、打开抽屉、触发 `window.blur`、`visibilitychange`（切后台）、或 `pointerlockchange` 退出锁定时，**必须立即执行 `inputRouter.releaseAll()`**：
  - 清空 `held` 按键 Set；
  - 重置 `firingHeld`、`aiming`、`turnLeft/Right` 虚拟按钮状态；
  - 清理活跃 `touchPointers` Map；
- 延续已有 `input-release-acceptance` 验证契约，暴露只读诊断快照供无头 Playwright 断言输入状态零残留。

---

## 4. 单一音频总线收敛（`AudioBus`）

- **架构合并**：彻底移除 `explore-app.js` 内联的简陋 `bridgeAudio`，全项目所有模块（主游戏、探索、舰桥、殖民地、战斗）统一注入同一个 `ExpeditionAudio` 实例（位于 `src/audio-feedback.js`）。
- **新增音效条目（扩展 `CUES` 枚举，零外部音频文件）**：
  - `phaser_beam`：舰载脉冲相位阵列的厚重高频扫频；
  - `torpedo`：量子微导弹发射的低沉推进啸声；
  - `shield_hit`：偏导护盾受击的谐振金属脉冲；
  - `dock_chime`：殖民地入港对接完成与补给提示和弦；
  - `lock_on`：目标锁定收紧短促双音。
- **状态与自动播放合规**：
  - 单一全局 `soundEnabled` 与 `volume` 滑块，所有开关按钮均由用户手势同步触发 `AudioContext.resume()`；
  - 切换 `domain` 时保持背景环境垫音平滑延续（或按静音开关即时静音清理 `#silenceActiveCues()`），杜绝多个 `AudioContext` 争抢。

---

## 5. 统一发现档案与向后兼容迁移（M7）

### 5.1 版本升级与安全迁移策略（`v1 → v2`）
针对 `src/expedition-ledger.js` 当前遇到 `version !== 1` 就直接丢弃的逻辑：
- 提升至 **`LEDGER_VERSION = 2`**，本地存储继续兼容读取 `atlas-drift-ledger-v1`（或优先读 `v2`，若不存在则读 `v1` 并就地无损迁移）：
  - **幂等迁移函数 `migrateLedger(raw)`**：
    1. 若 `raw.version === 1`：先按 v1 白名单校验旧字段（`visited`, `discoveries`, `names`, `inventory`），**100% 保留原有发现、自定义命名与货舱资源**；再补全 v2 新增命名空间默认值，内存升级为 v2（仅在下次发生合法写入或显式持久化时写回，避免只读检查副作用）。
    2. 若单个新增子字段损坏，只回退该损坏子命名空间为默认值，不连坐销毁已校验通过的 `discoveries` 与 `inventory`！

### 5.2 v2 Schema 扩展结构（保持纯本地、零网络传输）
```js
{
  version: 2,
  // === v1 继承区（完整保留） ===
  visited: string[],          // 兼容 "mars"、"sector:imperial-core"、"proc:..."
  discoveries: Array<{ id, kind, name, context, uploaded, createdAt }>,
  names: Record<string, string>,
  inventory: { carbon, ferrite, sodium, oxygen, chromatic, gold },

  // === v2 新增业务命名空间 ===
  explore: {
    scannedWonderIds: string[],    // Explore 奇观与 DSO 扫描去重记录（幂等）
    completedEncounters: string[], // 已完成轨道无线电抉择
    telemetryPoints: number,       // 科研遥测积分
  },
  fleet: {
    activeShip: "starship-explorer" | "ex27-orion",
    hullPct: number,               // 0..100
    shieldUpgrade: number,         // 护盾强化等级
    ammoReserve: number,           // 地表与轨道共享备用弹药基数
  },
  colony: {
    dockedColonyIds: string[],     // 已造访并对接的殖民地枢纽
    completedContracts: string[],  // 已交付的补给/巡逻/科研合约
  },
  combat: {
    kills: number,
    surfaceWeapon: string,
    orbitWeapon: string,
  }
}
```
- **安全校验延展**：继续对所有新增 ID、字符串和数值执行 `RESERVED_IDS`（防 `__proto__` 注入）、控制字符过滤、数组上限与有限数值区间断言；继续在 UI 明确标注“本地归档（仅本地浏览器保存，不上传网络）”。

---

## 6. 验收门槛（Gate-D）

1. **纯逻辑与迁移单元测试**：
   - 新增 `expedition-ledger.probe.mjs` 升级用例：注入真实 v1 存档 JSON，断言迁移至 v2 后 `visited / discoveries / names / inventory` 零丢失；注入损坏的 `v2.fleet` 字段，断言不影响 `discoveries` 恢复；继续覆盖 `storageUnavailable` 安全降级；
   - 跑通 `combat-sim.probe.mjs` 与主游戏整合后的战斗回归，确认无头仿真结果确定性一致。
2. **输入释放与音频独占验证**：
   - 隔离测试断言：在 `bridge` / `surface` / `combat` 按住方向键与开火键时瞬间切至星图抽屉、切 `domain` 或触发 `window.blur`，所有输入状态立即清零（`0` 粘滞）；
   - 运行期间全局 `AudioContext` 创建数 ≤ 1，静音状态切换即时生效。
3. **浏览器与双构建验收**：
   - `npm run build`（分块 Web 按需加载战斗高模）与 `npm run build:html`（单文件 `dist/atlas-drift.html ≤ 4 MB`，走过程式兜底）均 PASS；
   - 独立 Edge Headless 完成“银河选星 → 殖民地停靠 → 轨道遇敌 → 降落火星地表战斗（射杀哨兵 + 捡取晶簇 + 补给）→ 刷新页面验证 v2 档案完整恢复”端到端闭环，控制台/页面/请求错误均为 0。
