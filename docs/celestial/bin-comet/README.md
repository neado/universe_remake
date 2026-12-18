# 双星掠日长尾彗星 · 核颈巡飞（#58 修订）

Explore → 天鹅座双星 → G 目录 → 双星掠日长尾彗星。默认看见双瓣核和三处模型活动区，不必先按 G。手动开 G，可定格同一巡飞机位，把双星合照切到隔离蓝光：改变照到核和尘粒的红源贡献，不动星体、相机或任何粒子。G 收起后保留主景并复位双光照；Esc 退出后可用 W 驾驶。本轮没有改任何其他天体、场景预设、全局曝光或恒星的亮度。

**观测、模型、虚构。** [ESA/Rosetta：活动坑与尘喷流](https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Comet_sinkholes_generate_jets)是离散尘源的形态类比，不是本目标的测量。模型有三个局部喷口、间歇分支、渐淡外彗发、非对称双瓣核及凹坑，24,200 个位置固定的三维散射粒子。改变红源权重后形状不变。两颗场景恒星的方向从实时世界坐标取得；软影近似、粒度、形状及材质均为虚构；非 67P 拟合，不代表天鹅座 X-1 确有这颗彗星。退出目标才释放本次效果，恢复目标原本的两根圆锥、原核与彗发。

**隔离接线。** 原槽 6，不另领。以开发线 `dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0` 在独立目录覆盖本目标三个目录，安装锁定依赖后运行 `node tools/celestial-tests/bin-comet/wire-r2.mjs`。脚本严格校验两个共享输入 SHA-256；开发线的真实接线只由协调方操作。原候选 `a937d870…` 和 [第一版取证](evidence/native/README.md)保留，不能用第一版图冒充新版。旧新对照使用 R1 已接线游戏的材质和几何；为只比较外观，在独立旧版供图复制本目标 camera.mjs，应用同一脚本的 `--matched-old`（仅照相航线），默认挂载时机、尘幕、性能代码绝不套用给旧版。未改开发线的原版双 SHA 及两种测量在新版报告列出。

**重建、测试。** `node build.mjs && node build-html.mjs && node tools/build-explore.mjs`；`node --test tools/celestial-tests/bin-comet/native.test.mjs`。原始游戏功能证据、同机位旧新、飞行录像和独占性能的说明见 [R2 证据](evidence/nucleus-r2/README.md)。GPU 复验：占用一个独立锁运行功能，性能则依次独占 /tmp 下 atlas-native-gpu-1.lock、-2.lock；两个完整客户端不与一次性能测试并跑。录制脚本依赖 Playwright Core、Sparticuz Chromium 及运行环境中的 ATLAS_BROWSER_DEPS，所有输出来自本身的游戏渲染器。
