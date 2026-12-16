# Eos · t1e-i｜晨昏双环 · 第二版

**候选组件，不是原生接线验收。** 唯一登记入口为 `atlas-orbit:t1e-i`。系 `trappist-1` → 行星 `trappist-1e` → 卫星 `t1e-i`，导航键 `moon:trappist-1:t1e-i`，目录名 **Eos**。不占用 TRAPPIST‑1e 本身或任何其他卫星。未改公共脚本、图谱入口、队列、其他天体或部署配置。

- 工作者：`dot-atlas-6b22368fa88083eaa62bc98d5a22eee7`，槽 1。
- 开发基准：`b420d0c695a64c41194bb7972dc4c515c1a326442059b548ef0c39cfbf899a7a`。
- 已读回 v2 锁：`d87ba29bad1f5c9a4303ec1f4bfe610554aac6ce049af6d19cbfb86159e01146`。
- 候选枝：`atlas/dot-work/t1e-i/dot-atlas-6b22368fa88083eaa62bc98d5a22eee7/slot-1`。以基准到该枝的差异为补丁。

## 第二版看什么

[净景：轨道全貌](evidence/01-eos.jpg) · [净景：越过鞍部](evidence/02-saddle.jpg) · [仪表：反向照明](evidence/10-eyewall.jpg) · [全部参数与原图 SHA-256](evidence/index.json)

[第一版](https://github.com/neado/universe_remake/blob/b8fa2814c212f6839b16697fc356aa80b857a8ba1b0f4d8f4ca847f8db80874b/docs/celestial/t1e-i/evidence/01-eos.jpg)采用屏幕轮廓和局部坡向着色。第二版按 **1600 × 900、DPR 1** 对照开发基准 `80903c00` 的蟹状星云原生画面：保留其分层、远近尺度与仪表节奏，不把星云贴在卫星表面。冷暗旧盆地、浅色年轻坑和跨越坑缘的亮射纹形成一个可识别的地貌单元。背光下能逐层看见坑缘、坡面、坑底和远方母星。视觉对比是审美判断，并非可量化的画质倍数或原生性能结论。

- 同一张 2048 × 1024 固定种子高程场，提取地表法向和反照率，驱动 512 × 256 网格；实际三角面生成不规则轮廓、场景遮挡和 1536² 光源深度图。五次深度比较采样近似柔化边缘。受光模式复用同一投影；地貌和光照均为模拟，并非实测。
- 可见光通道采用风格化的 Lommel–Seeliger / Lambert 混合着色。恒星亮点、星尘、母星和反照光是独立的美术构图；光向滑杆是局部地形照明实验，不是星历联动。
- `prepare.mjs` 在模块 Worker 里生成地形和天空。宿主需要按相对路径提供模块和 Worker；若 CSP 禁用 Worker，会改用主线程计算。完整视图需要 WebGL 2。没有它则降级为固定正面简化图，不计作掠地模式或真实阴影验收。退出释放 WebGL 资源，只在同宿主存活期间用弱引用键缓存确定性地表。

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

预览页和组件不写主游戏存档。记录由宿主保留；预览只在本页存活期间保留。点击“记录”后，退出并再次进入会恢复最近保存的模式、经度、光向、倍率和轨道半径。点击“离开观测”或按 Esc 会解除监听、注销尺寸回调、撤下组件并通知宿主。被动卸载不重复触发退出。接线时固定绑定本路由，不要假定其他天体的退出事件使用相同参数；在同一冻结游戏构建中复验进入、切换观测、退出、回到同一天体、再进入。

## 如何观察

1. 初始经度 +13°，光向 −73°，倍率 1.30×。新坑压住旧坑东南缘。点右上角净景按钮或 H 隐藏仪表，轻点画面或再按 H 恢复。拖动或左右键转动岩面，滚轮或上下键调倍率。
2. 点“掠地”切到斜俯视角（绕相机水平轴约 51.6°，重新构图），沿鞍部向远处看。调光向，观察新坑边缘投在坑底的阴影。转经度至 122° 可掠过背面孤坑。
3. 用“高程”找出东经 117° 的孤坑；“全图”追踪南部双沟。展开图、球面和掠地共用固定地形。“受光”显示模型入射权重，含遮挡，不是热成像。
4. 在“轨道”中对比 35% 和 52% 希尔半径，观察理论半径、圆轨道周期和外缘判断。试算不会改写主游戏。

## 证据边界

- **观测约束**：[NASA TRAPPIST‑1 e 目录](https://science.nasa.gov/exoplanet-catalog/trappist-1-e/)给出质量约 0.692 个地球、公转周期约 6.1 天、半长轴约 0.02925 AU。资料针对行星，不能据此认定它有卫星、海洋或特定大气成分。
- **地貌类比**：[NASA 月球资料](https://science.nasa.gov/moon/facts/)说明暗色洼地与撞击盆地的关联；[NASA 第谷坑和哥白尼坑示例](https://science.nasa.gov/image-article/apod-2005-march-5-tycho-and-copernicus-lunar-ray-craters/)展示覆在其他地貌之上的明亮喷射纹。这只是构图参考，不证明 Eos 的成分、年龄或地质历史。
- **推演**：[Dey & Raymond，Orbital Stability of Moons Around the TRAPPIST‑1 Planets，预印本](https://arxiv.org/abs/2512.19226)的低倾角顺行模拟给出约 0.40–0.45 倍希尔半径的系统级外缘范围，e 处靠近下端；长期潮汐演化对卫星质量另有更严限制。取示意恒星质量 0.09 个太阳、质量换算 332946、1 AU = 149597870.7 km，按 `R_H ≈ a(m/3M)^(1/3)` 及 `P ≈ 2π√(r³/μ)` 估算，μ = 0.692 × 398600.44 km³/s²。图中标记大小不是物理尺度。“外缘以内”不等于存活保证，未模拟洛希极限、长期潮汐、共振或星历。
- **虚构**：Eos 是游戏设定，不是已发现的系外卫星。双坑、沟槽、粗糙轮廓、蓝色母星、反照率、照明、假色和视角皆为程序绘制。目录的 radius 和 phase 仅供原有游戏表现，不反推卫星大小或轨道参数。画面不是望远镜照片。

## 在独立工作树复验

```sh
gh auth status --hostname github.com
# 仅在 CLI 未认证时运行，由账户持有人在官方页面完成设备授权：
gh auth login --hostname github.com --git-protocol https --web
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' ls-remote https://github.com/neado/universe_remake.git refs/heads/atlas/development refs/heads/atlas/dot-claims-v2
```

连接器可读私库不等于命令行已登录。第二版制作环境的 CLI 未登录，使用连接器核验 v2 信号、原有锁、队列及候选枝；正式 guard 由统筹在已登录的独立工作树另行执行。第一版的 guard 结果不适用于本次重做。凭据不可用时，只按 [协作手册](../../../coordination/README.md)校验开发线 v2 + OPEN、队列、旧锁、从固定创世记录起单父同树的账本、基准包含关系及槽位；领单只能快进追加并读回。已有锁原样续用，不重新领单。任何冲突或回读失败立即只读。连接器的路径与锁审计不等价于正式 guard。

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

若找到 Chromium 包装脚本但实际二进制不存在，先用 `"$CHROMIUM_PATH" --version` 验证。此轮在项目外独立临时目录安装 `@sparticuz/chromium@158.0.1 与 playwright-core@1.66.0` 并提取无头浏览器；独占 TMPDIR、字体缓存和浏览器配置。清除错误的 FONTCONFIG_PATH，选择含 Noto CJK 的系统字体配置。查验原图中的中文和控件，不以浏览器启动即判成功。测试只为本地组件提供只读静态服务；若要重采，另在独立副本中加 `--capture`，会重写该目标的证据及索引。

## 文件范围

组件：`src/celestial-observers/t1e-i/{index,relief,scene,terrain,sky,prepare,fallback}.mjs`。测试：`tools/celestial-tests/t1e-i/{preview.html,verify.mjs}`。交接：本文件及 `evidence/` 下的原始截图和索引。

## 本轮实测 · 组件渲染

通过本地静态预览的真实控件进入 `atlas-orbit:t1e-i` 组件，依次操作照明、比例、经度、模式和轨道试算；保存后按钮退出、再入核验、键盘转向、窄屏触控模拟切页、Esc 退出、再入恢复记录并点按退出。未使用插桩替代状态切换。**不代表原生游戏已接入。** 这组图不包含原生游戏实拍；本槽没有在已接线游戏里完成进入、观测、退出或相邻天体回归，未测真机、主游戏帧耗和跨页持久化。上述项目均不作通过结论。

- 组件冻结构建 SHA-256：`c11de929f7608e6ab640a1f0853fc71248c1c66957946c95e81c901bdaba0b3b`。按 [索引](evidence/index.json) 的 inputs 顺序连接七个运行时模块与预览宿主的全部原始字节计算，无分隔符。
- 采集：Chromium 158.0.8127.0，DPR 1。Playwright 用 JPEG 95 直接截取全视口，无后期处理。图 01、02 通过组件净景模式隐藏仪表，其余图保留仪表。图 08 为 390 × 844 窄视口触控模拟。地形帧逐帧断言使用 WebGL 网格，另验证地图和轨道图引擎。未经实测的是不支持 WebGL 的降级路径及 CSP 限制 Worker 时的同步路径。
- `verify.mjs --capture` 后另跑 `verify.mjs`。实测包括悬停、净景按钮、H 键、触控恢复、鼠标拖转、变光向、掠地、受光、高程、展开图、轨道、记录、按钮退出与焦点恢复、重入及 Esc 退出。未做全游戏帧率承诺。

| 组件原图 | CSS 像素 | SHA-256 |
|---|---|---|
| [目视全貌，母星与双坑同框](evidence/01-eos.jpg) | 1600 × 900 | `9a05ce5edee9b99a63ba5c9021446ed9ee601474a6561db4aaee94575ab28ad2` |
| [双坑边缘与鞍部，掠射光近察](evidence/02-saddle.jpg) | 1600 × 900 | `5058e187da8d41b35b005680f8e1ef0fbc416051a609e6b0db290c71857b3e40` |
| [背面孤坑的相对高程与等值线](evidence/03-far-basin.jpg) | 1600 × 900 | `0fa401828a8ed2810dc32c4dd1ca7c5d5fcfd92a2dc2a26da103682dc352e420` |
| [全域展开，南部双沟与多个撞击坑](evidence/04-map.jpg) | 1600 × 900 | `79c7bf3663236b4d1cb593511d88c95a1ba4b2022b45f2f30f0bd41113c894f5` |
| [坡面入射权重，假色而非温度](evidence/05-incidence.jpg) | 1600 × 900 | `3dc968beb73af2403a06e5364e20683559170800ed17fc249079eb5497bb6e52` |
| [卫星轨道试算，半径超出顺行参考外缘](evidence/06-trial.jpg) | 1600 × 900 | `8bf40c53f982421d25426cf743e163f40fea200c39d32b08ee69191657bad54b` |
| [拖转至西侧，暖色窄光缘](evidence/07-limb.jpg) | 1600 × 900 | `1fe163860d4f2671613c3d29eae40e9397aff5fc29947bb69eb5f254f5bbb94c` |
| [窄屏触控模拟，双坑地形对照](evidence/08-portrait.jpg) | 390 × 844 | `521e88f08eb21566eca9d95d6fba97d16223dc6c3610128fca36be5661536cab` |
| [掠地模式 · 背面掠光山脊与孤坑](evidence/09-scarp.jpg) | 1600 × 900 | `2102911067bf65888f3e85d1ea99ae512fa75319500cd8ac84d4311c175141ad` |
| [目视模式 · 反向照明下的年轻坑缘与射纹](evidence/10-eyewall.jpg) | 1600 × 900 | `65f8a90f7a90888bb7816121b6567b31e4b8064e44501347d3b4dfaade0924a3` |
