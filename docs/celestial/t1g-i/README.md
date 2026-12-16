# Glacies · 冰脊卫星 / 冰脊初照

唯一物理 ID `t1g-i`，唯一登记入口 `atlas-orbit:t1g-i`。TRAPPIST-1g 是母行星，不是本目标。该卫星是游戏虚构设定，不提供着陆。**这是独立轨道组件，未接入原生游戏。**

[远景原图](evidence/01-dawn.jpg) · [低掠与界面](evidence/02-rift-flight.jpg) · [琉璃断带无界面原图](evidence/05-glass-meridian.jpg) · [全部九张组件渲染原图与 SHA-256](evidence/INDEX.md) · [构建、输入、逐帧参数和实测清单](evidence/index.json)

## 怎么看

在独立测试页使用 `?route=atlas-orbit%3At1g-i`，点 Enter Glacies orbit 即进入。**先看 01 的晨昏线，再选 02 或 05**：这两档是掠过球形高度场的透视视角，岩脊轮廓遮住更远的沟底，并非裁切全景。用模拟光向滑块观察两侧山脊如何交换明暗。06 的暗蓝、青、金是相对高差假色，不是温度和成分。光向、视点经纬与倍率均为模型参数。

- 拖动或方向键转向，滚轮缩放。数字 1–8、前后箭头或底部航段选景。M 切换通道，R 恢复当前预设。F 进入纯画面，再按 F 或点画面恢复。Esc 或退出轨道按钮返回同一入口；归还触发控件焦点，重进恢复初始画面。
- 可见光模拟与假色地势共用一套 4096×2048 的确定性程序地貌。新版本按尺度不均匀散布撞击坑，刻蚀坑缘，以弯曲的分枝裂隙切过旧坑；沟底、侧脊和较完整的冰原分别着色。高纬混入独立平面构造，减轻经纬投影极点收束。全景按高度梯度计算光照、沿光向采样遮蔽；低掠在高度壳中求首次穿越，再二分细化。地平线、裂缝、阴影和星空都是运行时生成；没有加载美术底图。
- 视觉复核以 1600×900、DPR 1 的游戏蟹状星云画面作为视觉层级、主体尺度、近远景分离的参照；冰脊采用冷色阴面与暖色轮缘，不复制星云外观。没有将“倍数”当作可测量的验收指标。

## 科学边界

**实测与拟合**：[NASA 行星目录](https://science.nasa.gov/exoplanet-catalog/trappist-1-g/)列出 TRAPPIST-1g；[Agol 等，2021](https://doi.org/10.3847/PSJ/abd022)分析凌日与测光。这些资料描述行星和系统，不证明这里有卫星。

**类比与推演**：木卫二的[交叉裂隙](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europas-crisscrossed-ridges-and-fractures/)与[双脊地貌](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/3d-view-of-double-ridges-on-europa/)，以及卡西尼拍摄的[土卫二裂隙](https://science.nasa.gov/resource/fractured-world/)，提供「沟脊切穿古老地形、亮脊与深色谷底形成对比」的形态类比。这里只借用形态逻辑，不从颜色反推物质，也不据此断定液态海洋、潮汐活动或喷流。

**虚构与艺术处理**：卫星本身、古今顺序、坑脊分布、无明显大气、母行星的位置及云带、光源、假色标度、背景和冰的蓝色均为演示选择。深辐盆地（Harrow Basin）、琉璃断带（Glass Meridian）、蓝冠环山（Blue Crown）、远岸冰原（Far Rim）不是真实地名。没有实测高程、轨道历表、物理尺度或长期稳定性结论。

## 接线交接

1. 仅按精确 ID `t1g-i` 在原生轨道会话创建一个具有明确宽高的宿主，载入同目录 `glacies.css`，调用 `mountGlaciesObserver(root,{trigger,onExit,workerFactory})`。这条路径才是截图中的完整观察器，宿主进入时暂停自身操控，退出时恢复图谱选中目标与相机。**onExit 无参数**，宿主应使用闭包绑定原入口，不要依赖统一回调载荷。主动卸载调用幂等的 `destroy()`；仅用户退出会调用 onExit。可用 `snapshot()` 获取相机与通道快照。
2. 需 WebGL 2、模块 Worker 和 ResizeObserver。ES 模块直载时默认从同目录解析 `ice-worker.mjs`。单文件部署须随构建内联 Worker 并传入 `workerFactory`（见测试页），或提供同源 Worker 资源。首次在工作线程生成地貌，期间可立即退出；以后重用 16 MiB 的双通道地图。运行时渲染按交互触发，拖动时先降低分辨率，停止后恢复。
3. `createGlaciesGlobe(THREE,radius,{mode})` 是备选原生球体材质工厂；只提供同一地貌的贴图、凹凸图和普通网格，**不是**完整观察器，不含低掠相机与面板。首次单独调用会同步生成地图，不应在主帧内反复创建。调用方负责释放 geometry、map、bumpMap、material。只运行了网格构造和纹理检查，未验证游戏内渲染。
4. 请集成负责人统一接线，在同一冻结原生构建核对进入 → 转向/改光/切换航段 → 退出 → 恢复同一目标 → 重进，补原生截图和独立验收。未改共享接线、队列、构建配置、其他目标。允许目录仅为 `src/celestial-observers/t1g-i/`、`tools/celestial-tests/t1g-i/`、`docs/celestial/t1g-i/`。

## 复验

```sh
node tools/celestial-tests/t1g-i/build.mjs /tmp/glacies.html
node tools/celestial-tests/t1g-i/observer.test.mjs /tmp/glacies.html /tmp/glacies-evidence
```

使用 Node 24、esbuild 0.24.2、Three 0.160.1、Playwright 1.57.0，测试目录须为空或不存在。可设 `GLACIES_NODE_PATH` 指向 esbuild 与 Three 的安装根目录；Playwright 由测试文件所在目录向上解析。可指定 `CHROMIUM_PATH`，本次独立无头 Chromium 143.0.7499.0，`GLACIES_SWIFTSHADER=1` 请求软件渲染。测试页内联脚本、Worker 与样式，不依赖外网；两次构建逐字节一致。输入清单为按相对路径排序的源文件和测试文件 SHA-256，序列化为紧凑 JSON 再求摘要。不同浏览器、字体与 GPU 生成的原图可能不会逐字节复现。

- 已实测：错误入口拒绝、进入与焦点、首次生成中断、方向键、拖动、滚轮、光向、通道、还原、航段切换及回绕、纯画面与恢复、退出按钮与 Esc、重入复位、八个视角 WebGL 像素读回和差异、窄屏布局、网格构造与纹理、原图哈希。九张都是浏览器直接保存的独立 JPEG，非原生游戏实拍、非手机实机、非天文照片。
- 当前独立工作区无私库 Git CLI 会话。原版 status / next / guard 在远端 fetch 阶段均返回 `could not read Username`，**本次未通过官方 guard**。已用连接器核对开发线 OPEN、v2 单父同树链、旧锁和本槽当前未关闭领单；该核对不冒充 guard。根协调员可在已登录的独立克隆重跑并补记复核结果。
- 未测：新组件在原生游戏中的完整接线、实机触控、真实硬件驱动帧率、整站回归、正式部署。仅在组件层完成进入、观测、退出及再入，不计原生通过。

### 接线员的终端复验（Bash / Git Bash）

GitHub 连接器登录可查询和确认 v2 账本，但**不等于**独立终端里的 Git 已登录。只在你已授权的终端执行下面的命令；app 会引导登录，不要把密码、令牌或一次性配对码发送到聊天或仓库。

```sh
gh auth status --hostname github.com
# 仅在上一条显示终端未登录时运行：
gh auth login --hostname github.com --git-protocol https --web
gh auth setup-git --hostname github.com
git ls-remote --exit-code https://github.com/neado/universe_remake.git \
  refs/heads/atlas/development refs/heads/atlas/dot-claims-v2
repo=https://github.com/neado/universe_remake.git
coord="$(mktemp -d)"
job="$(mktemp -d)"
worker=dot-atlas-6b22368fa88083eaa62bc98d5a22eee7
branch="atlas/dot-work/t1g-i/$worker/slot-2"
git clone --branch atlas/development "$repo" "$coord"
git -C "$coord" pull --ff-only
git -C "$coord" worktree add --track -b "$branch" "$job" "origin/$branch"
(cd "$coord" && node tools/dot-coordination.mjs status &&
  node tools/dot-coordination.mjs next --worker "$worker" --slot 2)
(cd "$job" && node "$coord/tools/dot-coordination.mjs" guard --worker "$worker" --slot 2 --id t1g-i)
```

如系统 Chromium 只是失效的包装器，先检查 `chromium --version` 并选一个可独立启动的 Playwright Chromium 或已安装的无头 Chromium；用 `CHROMIUM_PATH` 指定可执行文件，使用全新配置文件，不连接用户的前台会话。若页面只剩背景和几何而缺字，复核 Chromium 的字体配置，清除继承的错误 `FONTCONFIG_PATH`，或给该独立运行指定指向已安装系统字体的 `FONTCONFIG_FILE` 及独立字体缓存，再检查原图。正式原生跑测还需集成负责人出具同一候选构建下的真实入口操作，通过后才记为验收。
