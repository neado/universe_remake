# 霜岩采矿卫星 · 坑底为什么有山？

这是 Explore 的 `deep-approach:dys-moon`，不是 Atlas 近轨或地表路线。只匹配卡尔达肖夫 II · 戴森阵列星系 `dyson-horizon`、母体 `dys-ice` 下的登记卫星。相邻的 `dys-gas-moon` 仍使用冰幕重影。

## 游戏里复现

1. 构建 `node build-html.mjs` 和 `node tools/build-explore.mjs`。打开 `dist/explore/atlas-explore.html?system=dyson-horizon`，按 G，选择「霜岩采矿卫星」整行，而不是「跃迁」或「驾驶穿行」。
2. 确认镜头随船接近母星与卫星。切「俯看撞击坑」锁定机位，切「中央峰与台地」→「只留台地」→「初始坑形」。第一步中央峰及其长影消失，外壁不变；第二步断续台地变成连续斜坡。用「净画面」隐藏面板，用「显示巡礼控制」恢复。
3. 切「中央峰」「坑壁台地」看低掠和斜光；恢复巡礼观察飞船继续移动。Esc 应回到追尾，焦点返回导览按钮。G 重进默认动态巡礼和完整中央峰。用「接管」退出，检查同星系的赫利俄斯冰霜卫星仍然显示冰幕而非撞击坑控件。
4. 再按 G，选择同一行的「驾驶穿行 · 星尘回落」，检查手动星尘仍存在。仅专属观测屏蔽自动星尘。

## 实现及依据

三种径向地形共用一张球面网格，内壁和中央峰由独立高度函数控制；顶点着色器按 `uReboundStage` 切换半径、法线和光线遮挡。剖面读取同一网格横切数据。颜色纹理由程序生成，三态共用，未将截图或外部照片贴入运行时。

[LRO 月面复杂撞击坑](https://science.nasa.gov/moon/lunar-craters/)与[第谷坑中央峰](https://science.nasa.gov/resource/tycho-craters-central-peak-on-the-moon/)仅提供形貌类比。三态是形态拆分，非撞击过程时序或材料实测。

运行 `node --test tools/test-dys-moon.mjs` 检查精确匹配、运动轨迹、地形差分、同系路由和手动星尘。单测不替代上述原生浏览器实测。
