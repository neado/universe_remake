# 辐射霜裂卫星 | 原生飞行主景候选
[两组同机位开关对比](fixed-camera.jpg) · [12 张原生图图注汇总](contact.jpg) · [连续普通飞越（不按第二次 G）](flyby.mp4) · [画面与路线实测](replay-report.json) · [校验清单](native-proof.json)
 
正式登记路线仅为 `deep-approach:vela-moon`。进入 Vela 系，在航行指南点选该卫星。不要打开第二次 G：普通飞越已显示错列的双断崖、带坑岩地与局部辐照霜光。G 用于保持镜头，两档对照只切换霜层辐照发光，不改换球体几何、不改变相机。退出或换天体应释放材质、几何与焦点。游戏内机位及图注详见索引。

同一画幅 1120×720，固定 ROI `(330, 185, 750, 480)`，坐标从左上计。22% 与 47% 的同位变动（每像素 RGB 最大通道差 >8）：22,143 / 68,068 像素；47% 平均绝对色阶差 21.517/255。背景粒子等仍在变化，22% 原样重复与撤销后残差均值为 1.820 和 3.325/255。读取到真实 W 飞行位移 3.6613 场景单位。控制回读及两个 heldCamera 完整姿态见 JSON。画面只属于虚构的游戏月球，不是实测遥感。

冻结源码：`0d25034dd4085651d0023452c1dc03332204436e0af19981c0fb062fe9f3d4b2`（[单提交 Git 包](frozen-source.bundle)，前置源码 df5c0831）。[Atlas 产物](products/atlas-drift.html) SHA-256 `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`；[Explore 产物](products/explore/atlas-explore.html) SHA-256 `a91bf613fe6389e4240cde34af539fcab0c07024bd309835afcf2fb19f2507e4`，整组 `29054ca465c9257b7115a2280170172b2d48fe44065646893d588ba01c311735`。在相同源码安装项目依赖后用 node build-html.mjs、node tools/build-explore.mjs 构建。不需改开发分支：冻结产物可直接供 Playwright 重放。对照测试：`CHROMIUM=<chromium> node tools/celestial-tests/vela-moon/replay.mjs <Explore绝对路径> <新目录> new`；把模式改成 movie 录制自动飞越。校验：`node tools/celestial-native-proof.mjs docs/celestial/vela-moon/evidence/native-proof.json`。采集用桌面无头软件 WebGL。极近距离可见脊线三角网格采样痕迹；画面未达到无痕细分。不代表显卡帧率、移动端或全局回归；需协调员接入本附带的专用映射并在相同双构建独立复跑。不是已合并版本。

1. [Guide: Vela system and survey moon](frames/01-guide.png)
2. [First entry: radiation-excited fault frost; no compare key](frames/02-cold.png)
3. [Natural approach across cratered crust](frames/03-mid.png)
4. [Closer ordinary flyby without instrument UI](frames/04-pass.png)
5. [Held approach: localized emission on](frames/05-emissive.png)
6. [Identical camera: reflected light alone](frames/06-reflectance.png)
7. [Closer fracture: localized emission on](frames/07-emissive.png)
8. [Same close camera: reflected light alone](frames/08-reflectance.png)
9. [G closes comparison and restores excited state](frames/09-default-again.png)
10. [Reopened control: departure-side surface](frames/10-depart.png)
11. [W returns to piloted flight](frames/11-manual.png)
12. [Neighbor route: moon surface hook absent](frames/12-neighbor.png)

**连续飞越**：从指南选中开始一直录到自动结束，不开 G。按收到的顺序封装 132 帧，全程 71.26 秒；原始时间戳有一次逆序，故用逐帧接收时间；同一毫秒到达的连续帧在容器中相隔 1 毫秒，原顺序、帧数与总时长不变。详细记录见时间清单。不剪接、不插帧，软件绘制帧率不代表玩家显卡性能。[逐帧原始校验和／时间](flyby-timing.json)与[路线状态](flyby-states.json)。原图核视显示 `断带霜盐·辐照下的盐冰微光`、`开始实景观测 [G]`、`返回飞行并接管 [Esc]`；中英与按键均可读，Fontconfig 使用 Noto Sans CJK Regular。

[证据文件 SHA-256 总表](SHA256SUMS)
