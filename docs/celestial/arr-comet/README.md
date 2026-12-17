# Arrakis 沙海掠空冰彗星 · 尘爆时相
唯一 ID `arr-comet`，星系 `arrakis-dune`，原生 Explore 路线 `deep-approach:arr-comet`。交付类型：**飞行主景**。保留通用彗核和双尾：观测时仅用真实 Three.js 空心尘壳与颗粒群替换通用彗发，关闭后恢复；不是仪器或贴片。

两层不同速度的示意尘埃前锋，用同一粒子释放的早/晚模型时相 A/B 对照。外锋半径由 2.15 个目录半径增至 3.698 个，内锋由 1.35 增至 2.322；等质量自由膨胀中，面柱密度按时相比 1.72 的平方反比变暗。着色器以空壳弦长近似视线柱深、模拟近边缘增亮，叠加方向不均匀的尘量；不是光谱、流体模拟或真实天体实测。目标、参数、时间单位与色彩是虚构；双前锋、各向异性及视线近似为推演。

**观测类比：**[NASA/Hubble 17P/Holmes 突发后彗发渐暗的多期照片](https://science.nasa.gov/asset/hubble/comet-17pholmes-hubble-image-series/)；[ESA/Rosetta 对 67P 瞬态尘喷发宽扇与窄羽的区分](https://www.esa.int/media/guide-to-comet-activity)。引文不表明实测到本游戏中的事件。

**正式接线：**协调员将 `src/celestial-observers/arr-comet/native.mjs` 的 `createNativeEffect` 注册进 Explore 飞行 HUD 的 `arrakis-dune/arr-comet` 条目。精确改动见 `tools/celestial-tests/arr-comet/wire-local.mjs`。候选分支不直接改共享入口。独立复现：在干净候选源码副本执行该脚本、`node build-html.mjs` 与 `node tools/build-explore.mjs`。从 Arrakis 导览图选沙海掠空冰彗星，G 开关观测，定格机位后点击“切换实景对照”，滑杆可改变巡游机位，Esc 返回飞船。源码测验：`node --test tools/celestial-tests/arr-comet/model.test.mjs`。
