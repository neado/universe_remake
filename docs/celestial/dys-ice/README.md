# 寒冰前哨结晶星 · 暗洼下的双脊

此观测对应 Explore 的 `deep-approach:dys-ice`，不是 Atlas 近轨或地表路线。仅卡尔达肖夫 II · 戴森阵列中的登记行星 `dys-ice` 使用；霜岩采矿卫星和赫利俄斯冰霜卫星不共用这个控制面板。

## 游戏里复现

1. 构建 `node build-html.mjs` 和 `node tools/build-explore.mjs`。打开 `dist/explore/atlas-explore.html?system=dyson-horizon`，按 G，选择「寒冰前哨结晶星」整行，而不是附带的「跃迁」和「驾驶穿行」。
2. 等飞船开始接近冰原，切「俯看暗洼」锁定机位。依次切换「完整暗层」「减薄暗层」「移除暗层」：暗层高度降低后，旧冰脊在暗洼里先局部出露，继而继续贯穿。对照全程使用同一束光。「净画面」暂藏控制面板。用「追踪双脊」和「贴近洼地」看低角度光照下的高差。
3. Esc 或「接管」返回追尾并把焦点恢复到导览。G 重进恢复完整暗层和运动状态。再按 G，选「驾驶穿行 · 冰泉之森」，原有手动穿行保留；专属对照只隐藏虚构自动冰雾。

顶点程序按 `uDepositStage` 选择独立地表半径、法线和地形遮光，暗层覆盖率由各自的物理厚度算出，并不按屏幕暗度换色。剖面线来自同一份径向网格。无截图、外部照片或静态观测组件。运行 `node --test tools/test-dys-ice.mjs` 检查三维地形和限定范围。

## 科学边界

NASA 伽利略号记录的[木卫二暗洼](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/a-dark-spot-on-europa/)和[双脊冰原](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/high-resolution-image-of-europas-ridged-plains/)仅为形貌类比。这里是虚构行星及比较模型，暗色不证明液态水，也不确定成分或沉积机制。
