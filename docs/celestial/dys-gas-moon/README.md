# 赫利俄斯冰霜卫星：冰幕重影

**唯一入口：** `deep-approach:dys-gas-moon`，Explore → 戴森星系 → G →「赫利俄斯冰霜卫星」。母星为 `dys-gas`，不是 `dys-ice`、`dys-moon` 或太阳系的土卫二。

## 能从亮柱数出喷口吗？

1. 选择「沿缝」和「叠加」。看右边独立的一束，再看中间沿地平线分布的亮柱。
2. 切至「只留冰幕」。右侧独立源消失；中间仍有多道亮柱。切到「横看」：相同源的投影展开。
3. 看「裂缝俯视」和「停喷对照」，区分喷发带与斜照的冰崖。停喷不是时间演化或对现实喷发周期的预测。
4. 打开来源，返回巡礼，Esc 接管后按 G 重新进入：模式恢复为「叠加」。点「接管」也应回到飞船并恢复导览按钮焦点。在同系统选带环母星时，这个面板不能出现。

## 来源和边界

- [Cassini：南极虎纹与喷发区](https://science.nasa.gov/photojournal/tiger-stripes-on-enceladus-fracture-zones-and-plumes-sources/)。利用长裂缝、起伏冰壳和多组平行断裂作为形貌类比。
- [JPL PIA19061：卡西尼影像和冰幕模拟对比](https://www.jpl.nasa.gov/images/pia19061-enceladus-curtains-comparing-data-and-simulation/)。沿弯曲裂缝的弥散喷发在特定视角会显成亮柱，未必都需要点源；这也不能排除独立喷流。
- [JPL PIA19060：观察方向改变时的模拟](https://www.jpl.nasa.gov/images/pia19060-icy-curtain-eruptions-on-enceladus-create-an-illusion-of-discrete-jets-simulation/)。启发了镜位对照，并非这里的纹理素材。

此处没有使用 NASA 影像做贴图。虚构天体的照明、比例、强度与倾角均是比较模型的设定；不能据此判断化学成分、有水、海洋或燃料储量。方位按局部南极朝上展示，轨道平移时保持光照坐标一致，不是自转或喷发动力学模拟。

## 实现与复查

- `terrain.js` 自定义三条极区裂隙，经向变化的槽壁、冰脊、极外凹坑和细颗粒地表。按弧长积分 176 个发射元；它们是连续喷发带的数值采样点，**不是 176 个喷口**。独立源在另一条实际裂缝上。
- `globe.js` 在同一个三维场景中绘制变形冰壳与视线叠加的高斯扩张柱。深度测试让冰面遮挡背后的喷发。模型并非光度反演；屏幕亮度也不等于观测柱密度。
- `model.js` 和 `index.js` 控制环绕、暂停、净画面和叠加实验。巡礼只在本目标抑制不相干的自动粒子，手动驾驶穿行仍然保留。
- 定向回归：`node --test tools/celestial-tests/dys-gas-moon/ice-veil.test.mjs`。涵盖精确入口、几何锚定、投影变化、相机与飞船不穿地、真实材质参数切换及地形不变。

