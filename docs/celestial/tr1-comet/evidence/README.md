# TRAPPIST-1 外缘冰彗星：风暴过境后的离子尾断连

**隔离原生飞行主景实拍，不是观测仪或组件帧。** 开发线基准 `dcb5dcc1`。待协调员将 [两处目标接线](coordination.patch) 合入开发线，并用同一冻结版本独立复跑。此候选没有推开发线或 main。

[A/B 同机位与测量区](matched-pair.jpg) · [10 张同构建原图汇总](contact-sheet.jpg) · [持续真实飞行 MP4](flythrough.mp4) · [逐图尺寸、SHA、路线](native-proof.json) · [区域差值](measurements.json) · [原始回放遥测](replay.json) · [连续飞行遥测](capture.json)

### 玩家怎么复现
在 [冻结 Explore](frozen/explore/atlas-explore.html) 本地附 `?system=trappist-seven` 打开，按 G → 全部 → 水瓶座外缘冰彗星。普通导览即出现有层理的非球形彗核、冷色等离子细丝和偏向一侧的暖尘扇。无需再次按 G；[不打开对照到自然结束的视频](flythrough.mp4) 连续 87.2s，138 帧，飞船轨迹 258.54 游戏单位。软件渲染录制，非真机帧率证明。

G 打开对照，拖动进度到 49% 并切换：近核段保留，远段断开并上移，**尘扇不变**。程序移动实际上传的粒子几何，首个远段顶点背星坐标 **3.35004 → 6.15004 → 3.35004 核半径**。比较[原图 A](frames/03-narrow.png) / [原图 B](frames/04-wide.png) / [恢复图，不作独立场景计数](control/restored.png)。同相位、同一持相相机、同一原图矩形 `(620, 260, 1045, 352)`（右/下不含，避开 HUD）：32,315/39,100 像素任一通道差 >8，RGB 平均绝对差 65.038/255；回到原状态残差 0.864/255。

已测唯一登记路线 `deep-approach:tr1-comet`：普通首次入场、G 对照、关闭保留主景并恢复默认、G 重开、按钮/Esc（开闭面板）退出、焦点回 CANVAS、W 实际位移 3.388 游戏单位、同系统 tr1-h 不串线、离开后重进。无额外观测仪路线。**未测**：协调员独立重放与开发线重建、移动真机/不同 GPU、全游戏回归。

### 来源边界
TRAPPIST-1 与七颗行星是真实系统，彗星不是已发现天体。[NASA/Webb](https://science.nasa.gov/universe/exoplanets/webb-measures-the-temperature-of-a-trappist-1-exoplanet/)；[NASA/STEREO 的恩克彗星尾断离观测](https://science.nasa.gov/svs/comet-vs-sun/)是原理类比，不是此处图像。双状态、材质、颜色、风暴、断口大小均为推演/虚构；不模拟真实 MHD，也不作定量预测。素材均为程序几何渲染。

### 复验
[源码与隔离接线重建](SOURCE.txt)；冻结构建 `bae2c00de1ecf74136339ba1e6201d1b3f319701fdc918cbe3e369aec82ea17a`。Atlas `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`；Explore `0928e73018a59d35a416e2569c65bdf6d28b5f5691b886379022a90843dc2daa`。在目标分支运行：

```sh
node --test tools/celestial-tests/tr1-comet/native.test.mjs
node tools/celestial-native-proof.mjs docs/celestial/tr1-comet/evidence/native-proof.json
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 6 --id tr1-comet
```

浏览器实测驱动在 `tools/celestial-tests/tr1-comet/replay.mjs`、`fly.mjs`：参数均为冻结 Explore HTML 和私有空输出目录。指定可用独立 Chromium，安装 Playwright，并在独占浏览器许可内启动；不要复用输出目录。脚本只用真实按键和控件更改游戏，遥测只读。
