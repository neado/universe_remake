# 望远镜：半人马座 A 与草帽星系

`obs-cena` 自 `2e10dad` 加入到 `30d85ab`，都与 `obs-m104` 共用 `scope-1` 和相同视尺寸。同一台相机居中观察时，两者原生天球层的 15° PNG 完全相同（SHA-256 都以 `9ab74fe03619` 开头），不同的是星空背景、方向和标签。现在只给半人马座 A 用 [独立片元着色器](../src/explore/cena-telescope.js)（`scope-12`），不改 M104、相机、尺寸、方位和菜单。

## 形态依据

- [NASA/Hubble：Caldwell 77](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-77/) 描述半人马座 A（NGC 5128）在望远镜中近似圆形，中心有明显暗尘带。[Hubble 对活动星系 Centaurus A 的观测](https://science.nasa.gov/asset/hubble/active-galaxy-centaurus-a/) 展示扭曲的气尘盘、蓝色星团和红色恒星形成区。因此用近圆的弥散星晕、遮住中心的斜向尘带和少量不规则亮斑，不画出射电喷流。
- [NASA/Hubble：M104](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-104/) 的特征是近乎侧视的星盘、亮核球和环状尘带。沿用原图，不再把这个轮廓给半人马座 A。
- 这是程序示意，不是观测底图。方向、配色、星团位置和尺度未做测光或天球坐标标定；尘埃消光只作用于本星系的星光。没有新增外部贴图、逐帧随机数或独立渲染通道。

## 复核

1. `node tools/check-cena-telescope.mjs` 检查目录、着色器分流与接口，不代替渲染验证。
2. `npm run build:explore` 后打开 `dist/explore/atlas-explore.html?system=arrakis-dune`。从舰桥设置开启深空观测，依次选草帽星系、半人马座 A。按 U 隐藏或恢复标牌，Esc 退出，再进入半人马座 A，核对同一尘带和目标名。
3. 在独立无头 Edge 159 / D3D11、1200 × 820 上按上述路径实测（探索包 SHA-256 前缀 `649658f34793`）。过渡约 40°、稳定约 15° 均可辨识，重入后目标和形态正确，退出后选中目标清空。无页面、着色器或请求错误。
4. 重建基线的探索包（`e082846519e3`）及原生天球层（`34817ff98f07`）与第 4 批实测输入完全一致。在精确 15° 下，除半人马座 A 外 13 个目标全幅 RGBA 逐像素不变，包括 M104、M33 和 LMC。半人马座 A 两次 15° 天球层 PNG 相同（`6c16740d000c`）。对天体图案按相同投影半径归一化后取亮度样本，半人马座 A 在 40° 与 15° 下的相关系数为 0.984，和 M104 在 15° 下为 0.413；这里只衡量轮廓与明暗分布，不是科学准确度评分。

日志：`D:/SolarAtlasLogs/m104-cena-ultra-20261216/` 下 `before4/baseline-proof.json`、`after4/all.json`、`after4/verified.json` 和 `after4/q09-compare.png`。只复用了 `universe-celestial-integration-ultra-04-20261216/m33/after/` 中同哈希的天球层对照帧，未把旧版整机结果算作本次验收。目录对 LMC 的旧取证指纹覆盖整个天球函数，本次未重写该指纹。未验证移动端或帧率。
