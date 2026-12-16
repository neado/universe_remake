# Sirius III · 宽环蓝气态巨行星

目标 `sirius-3`（游戏目录名 Sirius III；简称「天狼星 III」）。远端清单只登记 `atlas-orbit:sirius-3`。本候选独立实现轨道观测组件，不接共享入口，也不修改同系统的 Canis I、II、III。

## 科学口径

| 证据等级 | 内容 |
| --- | --- |
| 观测 | [Bond 等，2017，ApJ 840:70](https://doi.org/10.3847/1538-4357/aa6af8) 用 HST 和地面测量约束天狼星 A/B 的真实双星轨道；[NASA/Hubble 天狼星影像](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/) 解释白矮星 B 的亮度反差。观察到双星不等于观察到本作行星。 |
| 物理类比 | [NASA Cassini 土星环综述](https://science.nasa.gov/mission/cassini/science/rings/) 提供颗粒薄环、结构和阴影的观测类比。组件模拟透明度随掠角变化、盘面与行星彼此遮挡、背光和环缝；简化渲染不是辐射转移、粒子动力学或天狼星系统稳定性计算。 |
| 游戏虚构 | 这颗行星及其云带、风暴、环半径和观测几何均是游戏表现。目录半径 66,000 km 是设定值，不可着陆；环与天空的比例、视点切换、位置、颜色与曝光均仅用于辨认。合成图不代表可见光观测、光谱结果或科学原图。 |

## 组件与协调员接线

- 导入 `src/celestial-observers/sirius-3/index.mjs` 的 `observerId`、`routes`、`mountObserver(host, { onExit })`。传入专用、已连接的挂载元素，由调度端订阅当前目标并决定何时显示。组件只在该 host 中创建 Shadow DOM，不改公共页面样式、URL、全局游戏存档或全局键盘事件。
- `mountObserver` 返回 `{ destroy() }`；调度端换目标或离开观测时调用，程序化销毁不触发 `onExit`。用户点击退出或在组件内按 Esc 时，组件先释放自己的 WebGL 对象及监听，再触发一次回调；调度端负责原生视角及键盘焦点恢复。请勿把组件的局部焦点当作游戏航线已恢复的证明。
- 组件提供八个视角、拖动与键盘转向。WebGL 2 不可用时显示实际错误；不会以静态示意图代替成像。
- 建议协调员在原生 Sirius 系统选择 Sirius III 后绑定登记入口；冻结整合构建后，从游戏界面进入、确认组件和行星 ID、操作观测、退出并核对原本焦点与观测上下文恢复。未绑定的候选组件本身不可能通过这个原生验收。

## 复验

在有 Chromium 和 Playwright 的环境，从仓库根目录运行：

```sh
node tools/celestial-tests/sirius-3/test.mjs
node tools/celestial-tests/sirius-3/test.mjs --capture
```

可用 `SIRIUS_CHROME` 指定 Chromium（Playwright 须可由 Node 解析）。`--capture` 会覆盖本目标的原始 PNG 和机器索引；它默认不改证据。结果只代表独立组件测试入口。参看 [证据索引](evidence/index.md)。

原版 guard 命令已尝试，停在私有仓库 `git fetch origin` 无本地 CLI 凭据，未通过。交接前用 GitHub 连接器复核当前 READY、账本领取和候选提交的完整路径范围；该核对不是原版 guard。

### 环境排障

1. CLI 与 GitHub 连接器会话分开检查：`gh auth status --hostname github.com`。如需登录，由授权用户按 `gh auth login --hostname github.com --web --git-protocol https` 的设备流程完成，再运行 `gh auth setup-git`。不要把凭据或设备码写入仓库、日志或聊天。
2. 在跑原版 `guard` 之前，先用 `GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/neado/universe_remake.git refs/heads/atlas/development refs/heads/atlas/dot-claims-v2` 检查 CLI 能实际读取两个远端引用。若仅连接器可用，按仓库手册核验 v2 并只快进追加与读回；另记连接器候选路径审核，不把两者当成 CLI 检查通过。
3. 运行 `chromium --version`，不要只检查命令是否存在。系统 Chromium 包装脚本缺真实二进制时，可在槽的独立可写临时目录安装 `@sparticuz/chromium`，设置槽内 `TMPDIR` 后等待 `node --input-type=module -e 'import c from "@sparticuz/chromium"; console.log(await c.executablePath())'` 完整退出；把返回的二进制路径传给 `SIRIUS_CHROME`，并把解压的库目录加入 `LD_LIBRARY_PATH`。
4. 不要直接用 Sparticuz 的默认字体配置：其中的路径可能指向其他临时目录，图片会无字。使用包含 `/usr/share/fonts` 和槽内可写缓存目录的独立 `FONTCONFIG_FILE`，用 `fc-list :lang=zh` 核对中文字体。浏览器探针还检查英文/中文字符的实际字形边界；最后目视确认原图文字。
