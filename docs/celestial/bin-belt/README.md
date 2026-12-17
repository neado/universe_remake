# 双星潮汐碎岩带 · 一伴双影

从 Explore 的虚构红蓝双星区（`cygnus-binary`）按 **G**，点“双星潮汐碎岩带”本身，而非“跃迁”。点“岩体与伴星”看两块分离的岩体，点“追踪双影”对准主岩体的赤道脊。

- “初入、正中、将离”分别把小伴星置于参考角 −9°、0°、+9°。同一颗伴星分别挡住两个方向的光，遮暖光时余下较冷的颜色，反之偏暖。
- 在“正中”和“去影对照”之间切换，**只关掉伴星遮挡**。相机、主岩体、伴星位置、地形自阴影和星光位置不变。静态色斑不能证明成分。
- “清爽取景”收起面板；“接管”或 Esc 退出，按 G 可重进。镜头包含近景和同场全景，不新增目录或 Atlas 入口。

## 依据与边界

[ESA 赫拉号：Didymos 的日食](https://www.esa.int/media/didymos-asteroid-eclipsed-by-dimorphos-moonlet) 记录了 Dimorphos 在 Didymos 上的投影；[NASA：Didymos 与 Dimorphos](https://science.nasa.gov/solar-system/asteroids/didymos/) 描述赤道脊和地表块石。两者只为形貌及单光源遮光现象的类比。这里的两颗光源、双投影、伴星相位、岩带密度和轨道均属虚构模型，非真实 Cygnus X-1 的天体或潮汐成因证据。

## 实现与复验

整组物件和机位挂在原带的运动坐标系中（半径 1600，方位 1.54 弧度，法向高度 7 场景单位）。保留 440 个原始岩石实例及其材质；仅在本观测中追加局部双岩体和 156 块小碎片。光向取两颗游戏恒星在目录初始倾角下的相对方向；为同机位实验固定于该参考时刻，不追踪全局时钟。按两个方向投影主岩体和伴星的三角形，分别缓存双通道自阴影深度和遮挡轮廓。半影是分离滤波近似，未求星盘积分。退出后隐藏局部观测组，系统卸载时释放资源。

- 单测：`node --test tools/celestial-tests/bin-belt/check.test.mjs`。
- 生成离线游戏：`node build-html.mjs`、`node tools/build-explore.mjs`，把两个独立 HTML 平放入同一个新目录。
- 原生门禁：`python tools/celestial-tests/bin-belt/native.py <冻结目录> <新输出目录> --chromium <Chromium路径>`。需要 Playwright 和 Pillow。实际 G 入口、相机位移、两色投影、同机位对照、复位、Esc 焦点、重入、显式接管、同区彗星负例和全视口原图均由此记录。软件绘制结果不能推断真机帧率。

