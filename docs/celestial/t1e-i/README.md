# Eos · t1e-i｜双坑的晨昏线

**候选组件，不是原生接线验收。** 唯一登记入口为 `atlas-orbit:t1e-i`。系 `trappist-1` → 行星 `trappist-1e` → 卫星 `t1e-i`，导航键 `moon:trappist-1:t1e-i`，目录名 **Eos**。不占用 TRAPPIST‑1e 本身或任何其他卫星。未改公共脚本、图谱入口、队列、其他天体或部署配置。

- 工作者：`dot-atlas-6b22368fa88083eaa62bc98d5a22eee7`，槽 1。
- 开发基准：`b420d0c695a64c41194bb7972dc4c515c1a326442059b548ef0c39cfbf899a7a`。
- 已读回 v2 锁：`d87ba29bad1f5c9a4303ec1f4bfe610554aac6ce049af6d19cbfb86159e01146`。
- 候选枝：`atlas/dot-work/t1e-i/dot-atlas-6b22368fa88083eaa62bc98d5a22eee7/slot-1`。以基准到该枝的差异为补丁。

## 交给协调员的接线接口

仅在该路由被用户选中并主动进入观测后调用。宿主提供独立的、已设尺寸的挂载容器（建议最少 360 × 660 CSS 像素）、暂停底下的实时飞行控制与键盘捕获；退出时恢复原位视角、输入和焦点。不要把组件预览地址当成原生入口。

```js
import { target, mountEosObserver } from './celestial-observers/t1e-i/index.mjs';
const session = mountEosObserver(container, {
  route: target.route,
  record: savedEosView,     // 可选。上一次记录的五项观测状态
  onRecord: ({ record }) => { savedEosView = record; },
  onExit: ({ route, record }) => restoreAtlas(route, record),
});
// 若宿主主动切走：session.destroy()；模拟用户退出：session.exit()。
```

预览页和组件不写主游戏存档。记录由宿主保留；预览只在本页存活期间保留。点击“记录”后，退出并再次进入会恢复最近保存的模式、经度、光向、倍率和轨道半径。点击“离开观测”或按 Esc 会解除监听、注销尺寸回调、撤下组件并通知宿主。被动卸载不重复触发退出。

## 如何观察

1. 先找出近侧一大一小的双坑。将经度调到 −12°，倍率推到 2.15×，光向从 −47° 转到 −76°，观察两个坑缘之间的低鞍。拖动或左右键可转动岩面，滚轮或上下键调倍率。
2. 用“高程”找出背面东经 117° 的孤坑；“全图”可追踪南部双沟，切回目视时保持经线。球面、轮廓着色和展开图共用一个固定种子的高程场；岩面不随时间闪烁。明暗依赖局部坡向。“受光”的色阶只代表经大尺度昼夜掩膜处理的入射权重，不是测得的热辐射。
3. 在“轨道”中对比 35% 和 52% 希尔半径，观察理论半径、圆轨道周期和外缘判断。这个试算不会替星图改写轨道、引力、气候或着陆权限。

## 证据边界

- **观测约束**：[NASA TRAPPIST‑1 e 目录](https://science.nasa.gov/exoplanet-catalog/trappist-1-e/)给出质量约 0.692 个地球、公转周期约 6.1 天、半长轴约 0.02925 AU。资料针对行星，不能据此认定它有卫星、海洋或特定大气成分。
- **推演**：[Dey & Raymond，Orbital Stability of Moons Around the TRAPPIST‑1 Planets，预印本](https://arxiv.org/abs/2512.19226)的低倾角顺行模拟给出约 0.40–0.45 倍希尔半径的系统级外缘范围，e 处靠近下端；长期潮汐演化对卫星质量另有更严限制。取示意恒星质量 0.09 个太阳、质量换算 332946、1 AU = 149597870.7 km，按 `R_H ≈ a(m/3M)^(1/3)` 及 `P ≈ 2π√(r³/μ)` 估算，μ = 0.692 × 398600.44 km³/s²。图中标记大小不是物理尺度。“外缘以内”不等于存活保证，未模拟洛希极限、长期潮汐、共振或星历。
- **虚构**：Eos 是游戏设定，不是已发现的系外卫星。双坑、沟槽、粗糙轮廓、蓝色母星、反照率、照明、假色和视角皆为程序绘制。目录的 radius 和 phase 仅供原有游戏表现，不反推卫星大小或轨道参数。画面不是望远镜照片。

## 在独立工作树复验

```sh
gh auth status --hostname github.com
# 仅在 CLI 未认证时运行，由账户持有人在官方页面完成设备授权：
gh auth login --hostname github.com --git-protocol https --web
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' ls-remote https://github.com/neado/universe_remake.git refs/heads/atlas/development refs/heads/atlas/dot-claims-v2
```

连接器可读私库不等于命令行已登录。此槽初次 guard 在 Git fetch 因无登录凭据失败，不能算通过。凭据不可用时，只按 [协作手册](../../../coordination/README.md)校验开发线 v2 + OPEN、队列、旧锁、从固定创世记录起单父同树的账本、基准包含关系及槽位；领单只能快进追加并读回。已有锁原样续用，不重新领单。任何冲突或回读失败立即只读。连接器的路径与锁审计不等价于正式 guard。

```sh
# 在已认证、非浅克隆、已检出本候选枝的独立工作树执行：
worker=dot-atlas-6b22368fa88083eaa62bc98d5a22eee7
git fetch origin
node tools/dot-coordination.mjs status
node tools/dot-coordination.mjs next --worker "$worker" --slot 1
node tools/dot-coordination.mjs guard --worker "$worker" --slot 1 --id t1e-i
# 外部提供 Playwright，CHROMIUM_PATH 可指定可用的 Chromium 可执行文件。
node tools/celestial-tests/t1e-i/verify.mjs
```

若找到 Chromium 包装脚本但实际二进制不存在，先用 `"$CHROMIUM_PATH" --version` 验证。此轮在项目外独立临时目录安装 `@sparticuz/chromium@138.0.2` 并提取无头浏览器；独占 TMPDIR、字体缓存和浏览器配置。清除错误的 FONTCONFIG_PATH，选择含 Noto CJK 的系统字体配置。查验原图中的中文和控件，不以浏览器启动即判成功。测试只为本地组件提供只读静态服务；若要重采，另在独立副本中加 `--capture`，会重写该目标的证据及索引。

## 文件范围

组件：`src/celestial-observers/t1e-i/{index,relief,scene}.mjs`。测试：`tools/celestial-tests/t1e-i/{preview.html,verify.mjs}`。交接：本文件及 `evidence/` 下的原始截图和索引。

## 本轮实测 · 组件渲染

通过本地静态预览的真实控件进入 `atlas-orbit:t1e-i` 组件，依次操作照明、比例、经度、模式和轨道试算；保存后按钮退出、再入核验、键盘转向、窄屏触控模拟切页、Esc 退出、再入恢复记录并点按退出。未使用插桩替代状态切换。**不代表原生游戏已接入。** 这组图不包含原生游戏实拍；本槽没有在已接线游戏里完成进入、观测、退出或相邻天体回归，未测真机、主游戏帧耗和跨页持久化。上述项目均不作通过结论。

- 组件冻结构建 SHA-256：`e669911d1c0649d0d7eb7bf69e1d044607f807fe7c5c707879529c734811d31d`。不依赖打包器，实际交付的三个模块与测试宿主页按 [索引](evidence/index.json) 中 inputs 顺序连接原始字节计算，无分隔符。
- 采集浏览器：Chromium 138.0.7204.0，Playwright 直接截图为 JPEG，未裁切、重绘、调色或后期叠字。第 8 张为窄视口模拟，不是真机。

| 组件原图 | CSS 像素 | SHA-256 |
|---|---|---|
| [目视全貌，母星与双坑同框](evidence/01-eos.jpg) | 1360 × 820 | `598c928f39d192464462d670f472d86ebaf01f33f1115ed920a809028a7aa9b4` |
| [双坑边缘与鞍部，掠射光近察](evidence/02-saddle.jpg) | 1360 × 820 | `8dd0579d7576f430598cbfc11ab738961a3e92e686f21ffe86f2d255c13f38d1` |
| [背面孤坑的相对高程与等值线](evidence/03-far-basin.jpg) | 1360 × 820 | `ac1e96f9121d07246cd1bb605f9ff8f17c58bdc13e600b93f8496e3f409373fb` |
| [全域展开，南部双沟与多个撞击坑](evidence/04-map.jpg) | 1360 × 820 | `fce7701641b6634909e773d6d7ccbb061ec9e27048e6ef2716bae0e55297629b` |
| [坡面入射权重，假色而非温度](evidence/05-incidence.jpg) | 1360 × 820 | `1c7f9f7d3ff8c52c9316ea674a662a8137bc5e343823985e1e36dd7ad36bea5a` |
| [卫星轨道试算，半径超出顺行参考外缘](evidence/06-trial.jpg) | 1360 × 820 | `076dfe3e1bddf34a641cf64930fefbff9d58628ec8dda889f0b314b4c0fb7014` |
| [拖转至西侧，暖色窄光缘](evidence/07-limb.jpg) | 1360 × 820 | `1cd4af60cc44f8688925da8548ae31b104f71e5b7722117ff72edb6bbff96d04` |
| [窄屏触控模拟，双坑地形对照](evidence/08-portrait.jpg) | 390 × 844 | `1fc19b17cba9ae2375f3e14bf78feb7746eb670ccc18ed1b3c2b755a9cab97e7` |
