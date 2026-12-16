# 四颗恒星 · 波段观测台

在探索版的「天体导览」中，帝国主序恒星、猎户座蓝超巨星、沙丘星域主星和参宿四的卡片下面都有「恒星观测台 · 波段对照」。它是独立的观测实验，不改变系统的原有近轨材质、飞行、巡礼、跃迁、存档或任务。Kepler-22 的独立凌星测光也没有变动。

| 对象 | 可切换的视图 | 观测锚点和边界 |
| --- | --- | --- |
| 帝国主序恒星 | 450 nm 可见光球／17.1 nm 极紫外日冕 | [NASA/SDO 波段说明](https://science.nasa.gov/svs/sdo-wavelength-graphics/)。观察对流粒和黑子与日冕环的区别。两幅为对虚构 G2V 的程序示意；极紫外着色不代表人眼颜色。 |
| 猎户座蓝超巨星 | 可见光球／紫外星风 | [Puebla et al. (2016)](https://doi.org/10.1093/mnras/stv2783)以紫外、光学、X 射线光谱和模型研究真实 B0 Ia 星 ϵ Ori。游戏星为虚构 B1 Ia，并非 ϵ Ori；程序流线不代表成像或测得的方向、速度和失质量率。 |
| 沙丘星域主星 | 450 nm 与 850 nm 的同一活动区 | [NASA/Hubble 的 K 矮星研究说明](https://science.nasa.gov/missions/hubble/goldilocks-stars-are-best-places-to-look-for-life/)。以 5100 K 光球和 4400 K 冷斑作教学对照，观察近红外对比减弱。设定中的卡诺珀斯不是现实老人星，斑点并非测量。 |
| 参宿四 | 四期 ESO 实拍／光球模型／附加南部冷区／叠加尘幕 | [ESO 大变暗报道](https://www.eso.org/public/news/eso2109/)和[论文](https://doi.org/10.1038/s41586-021-03546-8)；[NASA/Hubble 紫外观测说明](https://science.nasa.gov/asset/hubble/betelgeuse-magnesium-ii-spectrum-diagram/)。观察 2019 年 1 月、12 月、2020 年 1 月、3 月四张 SPHERE 成像的南部形态变化，再分别加入示意冷区和尘幕。示意不拟合实拍，也不伪造整星光变、数字光学厚度或亮度数据。 |

右侧的 100–1500 nm 交互曲线是理想黑体 Bλ，各归一化到自己的峰值，不能用于比较总亮度、模拟紫外谱线，或替代真实恒星光谱。移动光标看同一波长处的谱形，并比较维恩峰位置。5772 K、23000 K、5100 K 和 3700 K 是本实验的太阳类比或代表性设定；不是四颗游戏对象的实测序列。K 矮星示意的活动区对比按同一视带的黑体强度比例绘制；蓝超巨星的风和帝国主星的日冕环只是对应视带能显示结构的艺术示意，不参与连续谱计算。

## 实拍授权

参宿四图像使用 ESO 的未修改 [1280 × 602 screensize JPEG](https://www.eso.org/public/images/eso2109a/)，创作署名 **ESO/M. Montargès et al.**，按 [ESO 版权说明](https://www.eso.org/public/copyright/)使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。署名与源链接直接显示在实拍下方。JPEG 保持原始像素和假色，只有自适应显示尺寸；重建画布不取用实拍像素。图片内联，使离线探索版不用连 ESO 服务器。

## 检查

- `node tools/check-stellar-observatory.mjs` 检查四个正式导览锚点、维恩峰排序、归一化、K 矮星对比方向和 ESO 原图哈希。
- `npm run build:explore`，从探索版正常「天体导览」进入每个对象，比较画面切换和波长滑块，Esc 返回；参宿四断网时仍可查看带署名的四期实拍。小屏支持弹窗独立纵向滚动，禁止影响飞船驾驶键。浏览器触控模拟和手机真机结果应分别记录。
- 有 Playwright、Chromium 与 Pillow 的隔离环境中，可运行 `python tools/check-stellar-observatory-browser.py dist/explore/atlas-explore.html --chromium /path/to/chromium --output /path/to/results`。对每个对象输出八个不同实拍状态、带中文说明的拼图和验收清单；单项可加 `--target` 和对象 ID。
