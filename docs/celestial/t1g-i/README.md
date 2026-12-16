# Glacies · t1g-i

**唯一登记入口：** `atlas-orbit:t1g-i`。稳定 ID：`t1g-i`。显示名：Glacies（冰脊卫星），游戏目录中的 TRAPPIST-1g 虚构卫星。只允许轨道观察；本组件不包含着陆入口。

## 观测、推演、虚构

- **真实观测与拟合：** TRAPPIST-1g 是已确认的凌日行星；NASA 行星目录的参考质量为约 1.321 个地球、周期约 12.4 天、半长轴约 0.04683 AU。它们是该行星的参数，不是 Glacies 的数据。[NASA Exoplanet Catalog](https://science.nasa.gov/exoplanet-catalog/trappist-1-g/)；[Agol 等，凌日计时和测光分析，2021](https://doi.org/10.3847/PSJ/abd022)。
- **推演与类比：** Cassini 在真实的土卫二拍到切过撞击坑地形的冰壳裂缝，可用作形态类比而不是 Glacies 地图。[NASA/JPL · Fractured World](https://science.nasa.gov/resource/fractured-world/)。Dey 与 Raymond 模拟了 TRAPPIST-1 中假想卫星的稳定区；有稳定区不等于有卫星，潮汐寿命也依赖参数。[预印本，2025](https://arxiv.org/abs/2512.19226)。
- **纯设定与有意非物理：** Glacies、四处名胜、程序冰脊与撞击坑、无可见大气、母星圆盘的外观和背景位置均未观测。程序选择暗裂谷与相对明亮的撞击坑缘作为观察目标。不假定有喷流、液态海洋、实测大小或长期稳定公转。可见光档是画家调色；浮雕档是假色模型，不读测高、温度或成分。相机、照明、帧内大小和距离均为观察演示，不是轨道历表。

## 进、看、退

组件入口可按正确登记 ID 挂载，错误 ID 拒绝。点 Enter 进入，拖曳或方向键调整角度，滚轮抵近，选下拉档位或按 **M** 切换假色浮雕与可见光模型。可按 **Escape** 或点 Exit orbit 返回入口；退出卸载，归还触发按钮焦点，再次进入重置初始相机。八个预设包括：入轨全景、晨昏线、北侧坑缘、背面、近景浮雕、南飞越、高纬远景、暗侧浮雕。

## 协调员接线交接

- `src/celestial-observers/t1g-i/glacies.mjs`：`GLACIES`、`createGlaciesGlobe(THREE, radius, { mode='visible' })`、`mountGlaciesObserver(root, { onExit, trigger })`。生成的 Three Mesh 为独立所有权；释放 geometry、material、map/bumpMap。轨道阶段需要继续提供已有的相机、光源、原生退出和状态恢复。组件挂载返回 `destroy()` / `snapshot()`；宿主动切航或卸载时调用 `destroy()`，用户按退出才触发 `onExit`，不触碰主游戏状态。样式单独从同目录 `glacies.css` 引入。
- 共享接线建议：本分支不改 `src/scene.js`。由集成负责人在 `createOrbitStage` 给 `createGrandOrbitStage` 的 `createSatelliteMesh` 回调中按精确 ID 接入，避免把临近的 TRAPPIST-1g 或其他卫星误用本材质；按原设计接回原生星内/星图返回。无可见大气需由共享阶段在此目标明确设置。需要面板时在主图谱轨道会话挂载同 ID 的组件并在退出后卸载。合入后统一复测该入口的进入、操作观察、退出和重复进入；不要用下方组件截图替代游戏实拍。
- 路径限制：`src/celestial-observers/t1g-i/`、`tools/celestial-tests/t1g-i/`、`docs/celestial/t1g-i/`，无其他目标与共享文件。

## 可复验产品与边界

```sh
node tools/celestial-tests/t1g-i/build.mjs /tmp/glacies.html
node tools/celestial-tests/t1g-i/observer.test.mjs /tmp/glacies.html /tmp/glacies-evidence
```

测试依赖 Node、仓库锁定的 esbuild 0.24.2 和 Three 0.160.1，以及可用的 Playwright + Chromium。可设 `GLACIES_NODE_PATH` 指向已经安装 esbuild / Three 的包根目录，`CHROMIUM_PATH` 指向 Chromium 可执行文件。测试证据输出目录必须不存在或为空。构建不访问外部资源。证据是未经重新编码的组件原图，宽窄屏均为 Chromium 仿真尺寸而非实机；没有原生游戏实拍，[截图索引和构建、原图 SHA-256](evidence/INDEX.md)。

官方 `guard` 在独立工作区实跑，停在私有远端 `git fetch` 的未登录错误（`could not read Username`），未通过。候选另走 GitHub 连接器核对领单、候选提交父节点、远端树和实际变更范围；该核对不是官方 guard。完整游戏应用新组件及共享接线未验证。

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
