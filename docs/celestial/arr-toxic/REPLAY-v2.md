# arr-toxic / #57：复跑与接线

本单原锁、原分支、旧版源码、v1 原图不动。新版属于 **Explore 原生飞行主景，在隔离生产构建内接线**，不是组件，也未自行合入或发布。

* 实际游戏入口：打开 `evidence/native-v2/products/explore/atlas-explore.html?system=arrakis-dune`，点击「天体导览」中「翡翠毒雾外巨星」名称。未按 G 时即见新云墙，注意圆盘能随飞行保持连贯视线。G 打开控制，拖「巡飞机位」分别到 8、28、53、76%；固定相机时点「切换实景对照」再切回，云眼外壁在两种波段保持对应，但显示亮度与云中吸收强弱不同。较弱信号并非探得真实夜侧细节。
* G 收起保留默认可见云顶；重开焦点回比较键。按钮退出后画布接收焦点，用 1/W 手动接管。导览进入同星系 arr-desert 并返回 arr-toxic，应只有后者能读出本效果。
* 主景目标数据和材质：程序化三维卷入流场（目标紧致暗眼、两侧非等距云带、剪切褶皱）；光学模型仍以两种吸收系数对照，柱厚取自同一非均匀流场。1.024R 云层与 1.041R 的断续薄层在透视、照明、散射与遮挡中实际参与绘制。摄像机从约 4.34R 到 2.36R 保持与随体云壁联系，折返回程；没有改动飞行碰撞半径。`native.mjs` 只对精确目标拥有的活动实例工作。精确坐标和光学参数是虚构模拟，不是金星的观测结果。[ESA 原始 365 nm 观测](https://www.esa.int/media/ultraviolet-view-of-cloud-structures-at-venus)仅作为云层中明暗条纹、形态随尺度显现的类比；未使用参考照片作贴图。
* 关卡接线（协调员）：以 `f56f4c9e` 为开发基准，应用同目录 integration-v2.patch：NativeSixFlight 参数登记含 defaultOnEntry；cinematic-dives 调用精确作用域的跟云轨迹；explore-scene 仅在该场景使用冻结重画、专属相机及关闭遮挡眼墙的通用临近大气特效。对其他目标保持原行为。补丁只供隔离重现，不能覆盖后续共享文件。
* 冷构建：从当前候选工作树运行下列命令，使用匹配 package-lock 的 Node/npm/Three/esbuild；工作区外两个空目录。第一次为交付游戏；第二次在相同曝光、原生宿主和相机上替换为原存档的旧着色器，是可复核的程序控制，不是历史原图或新版证据。

```sh
s=98bec7c2e8c4752beb87b424ce442a62c182d32d28953ea1e2cfdfdd6da5ec69
tools/celestial-tests/arr-toxic/build-v2.sh "$s" /absolute/empty-new new
tools/celestial-tests/arr-toxic/build-v2.sh "$s" /absolute/empty-old old-shader
```

* 无头实测：独立 Chromium、Playwright、Node sharp、中英字体、独立缓存；本次启用 ANGLE SwiftShader。配置与 v1 REPLAY.md 相同，`CHROMIUM_BIN` 指向解包完毕的程序。运行前确认全局浏览器额度（新旧串行）；用**当前候选交付版本的脚本**，输出目录须为空。

```sh
node tools/celestial-tests/arr-toxic/replay-v2.cjs /absolute/empty-new/dist /out/new "$s"
ARR_TOXIC_LEGACY=1 node tools/celestial-tests/arr-toxic/replay-v2.cjs /absolute/empty-old/dist /out/old "$s"
python tools/celestial-tests/arr-toxic/compare-art.py /out/old /out/new
node tools/celestial-tests/arr-toxic/remeasure.cjs /out/new
node tools/celestial-native-proof.mjs /out/new/native-proof.json
```

* 逐张 PNG、精确机位、读值、ROI 和每帧游戏航迹见证据目录。连续视频是运行中原生产 WebGL 画布的 VP8 实录，非插帧或排列截图；HUD 不录入这段画布视频，九张 PNG 则是含界面的完整游戏视口。新旧机位锁的是随体空间位置与方向，非强行把运动行星钉在同一宇宙坐标；两版运行时游戏世界位移可不同。
* 两个门禁分别记录。功能实测和文件校验不能代替协调员的独立同版原生复跑、画质复审、合后实机与远端放槽。
