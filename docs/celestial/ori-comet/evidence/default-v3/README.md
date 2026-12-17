# 星门掠空冰彗星：默认航线就是新版主景
**原生飞行主景 · 制作方隔离接线实测，待协调员正式接线与独立复验。** 这是正常玩家航线，不是组件预览、观测仪或特制影视页面。旧版两轮原始证据和原认领均保留。

- [十张新冻结游戏原图总览](contact-sheet.jpg) · [逐图 SHA、路线和尺寸](native-proof.json) · [同区域像素与几何实测](report/measurements.json)
- [从目录正常进入到整段飞行结束，无第二次 G 的连续录像](cold-flythrough.mp4) · [合成器时间、轨迹、产物 SHA](report/continuous-flight.json)
- [进入／切换／关闭／退出／重开／相邻航线的键鼠回放记录](report/replay.json)
- [三组 V2/V3 不按第二次 G 的同机位对照](cold-comparison/paired.jpg)（[全视口与相机矩阵](cold-comparison/controls.json)）。辅助对照，在十张新版原图之外。

## 玩家路线和结果
进入 Explore 的星门系统，按 G 打开普通天体导览，点击“星门掠空冰彗星”名称。**不用再按 G**，初次飞近就能看到分叶的崎岖彗核、三处局部活动喷口和断续尘幕。底层场景在精确的 `ancient-gate / deep-approach:ori-comet` 上挂载。实际新核 31,740 个几何顶点、7,150 个尘粒样本、3 组喷流；旧彗核和彗发隐藏，原有远场双尾保留。再按 G 仅开放对照：速度从 24 切到 42 m/s 后关闭面板，仍是同一份新版主景，喷速恢复 24 m/s。离开和切邻体才卸载；测试保留旧模型原本的可见性，及重复卸载安全性。

定格同一原生相机、同一屏幕区域 (110,140)–(640,485)，排除 HUD；24→42→24 m/s 时，同一尘幕实际绘制顶点的半径为 3.34207 → 5.29795 → 3.34207（压缩展示单位）。A/B 有 24,331 / 182,850 像素任一通道差 >8，平均差 4.1248 /255；恢复对照有 5,742 像素超出阈值，平均 1.1224 /255。背景动态并未冻结，不能把所有差值都说成喷流变化。

连续实飞由真实 Chrome 合成器采集，保留原始呈现时间戳；一次点选后没有二次 G、暂停、拖动、跳切或相机写入。从该目标首次进入到自然结束实录 34.6 秒，143 帧，采样位置累计位移 449.227 展示单位。独立回放又用 Esc 与退出按钮接管，W 位移 12.685，焦点恢复至游戏画布；重开复位，同系统相邻 `ori-belt` 无彗星的喷流读值。视频与十张原图来自同一冻结产品，独立游戏会话。软件 GPU 不代表真机帧率。

## 十张 1060 × 696 全视口原图
1. [普通导览首次入场：未开面板，默认彗核与喷流已在飞行主景](originals/00-default.png)
2. [入场全貌：从彗核发散的局部喷流与远尾](originals/01-inbound.png)
3. [中景：向阳喷口、稀薄外弧与弥散尘幕](originals/02-folds.png)
4. [同机位对照 A：24 m/s，近核致密的多股窄喷束](originals/03-narrow.png)
5. [同机位对照 B：42 m/s，宽展的断续尘幕](originals/04-wide.png)
6. [掠越彗核：颗粒群与喷口根部的遮挡](originals/05-nucleus.png)
7. [侧逆光：颗粒与扇状尘幕的透视厚度](originals/06-sunward.png)
8. [反向斜视：局部扇形喷口与尾迹纵深](originals/07-oblique.png)
9. [飞离：分离的喷口、稀薄尾迹与原生离子尾](originals/08-outbound.png)
10. [关闭速度对照后续飞：彗核与局部喷流保留，24 m/s 已恢复](originals/09-closed.png)

## 可复现的源与双产物
- 开发基线：`4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`；本目标源码（含宿主建议补丁）：`87c7f26f11695a58682f99643cef5f3b75110c9bd537627ada244a082bc7fbad`。新构建标识：`71711acc3846494ecef141954c0f353298f985909265898ec22df8e7b2eb3227`。
- [atlas-drift.html](frozen/atlas-drift.html)：`09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`。
- [explore/atlas-explore.html](frozen/explore/atlas-explore.html)：`6fb39c3495cb796bc52d3fe07ea96a9b0a1700b5c8a12e3de33dcdc7566e328a`。
- 在原候选仓库执行 `bash tools/celestial-tests/ori-comet/rebuild-entry-v3.sh <独立空目录> <匹配的 node_modules>`。脚本提取上述确切提交，把[目标接线补丁](coordination-entry.patch)施于独立源码，调用原版 Atlas 和 Explore 构建脚本。没有虚拟 loader、页面实时注入、直接发布或共享分支改动。
- 独立 Chromium 138 + Playwright 运行 `replay-entry-v3.mjs <冻结 Explore> <独立输出>` 和 `fly-entry-v3.mjs <冻结 Explore> <另一输出>`；`node --test tools/celestial-tests/ori-comet/native.test.mjs`；仓库官方 `tools/celestial-native-proof.mjs` 对本页同目录的 native-proof.json 核验。复验时区分首次默认入场和面板打开状态。
- 建议统一接线：共享宿主的可选 `{defaultOnEntry: true}` 是四项默认入场修复的同一协议，不要叠加多份宿主补丁。按精确系统和路线注册本彗星效果与相机；其余老登记不改变。待正式接线后需从开发线重建复跑；独立物理 GPU、真机手机和整个项目的性能未验。
- 科学边界：[ESA 罗塞塔的彗星活动分类](https://www.esa.int/media/guide-to-comet-activity)仅作局部喷口、细丝与弥散尘幕的形态类比。猎户星门彗星、喷口位置、喷速、展示比例与尘粒演化均为本作虚构，不是实测 67P 参数。
