# 寒冰中继星 · 原生观测仪实拍

**候选，待协调员同构建独立复验，非飞行主景升级。** 本组来自完整 Atlas 独立集成构建，尚未合入开发线。原认领、队列和[旧版记录](../README.md)保留，旧图不计入本组。

[带图注汇总](sheet.png) · [逐图清单](native-proof.json) · [实测日志](trial.json) · [接线建议](ice-native-wire.patch) · [独立集成源码包](integration.bundle)

## 操作与实测

唯一登记路线 `atlas-orbit:dyson-ice-outpost`。Atlas「导航」搜索 `dyson-ice-outpost`，点「戴森外轨 · 寒冰中继星」行星（不是 Relay-I），点「轨道」，到近轨后点左上「寒冰中继星 · 脉冲测距仪」。焦点在测距仪，视点 1、18°、41,074 km，尚未发射。V、G、X 不传到飞行层；「读图」内 Esc 只关闭说明。

1. 按 **8** 切至「冰冠」，点「发射脉冲」。[103° 原图](09-polar.png) 中青线掠过星体，菱形标出最近点，净空 **+84 km**，往返 **411.42 ms**。
2. 聚焦信标相位滑杆，按一次方向键 **→**，再发射。[104° 原图](10-intercept.png) 中橙线止于球面首交点，叉号标出位置；直线净空 **−38 km**，回波丢失。两个镜头均为 `7/-132/79/0.369`。从全图左上角计，光路区 x=845、y=144、宽 235、高 312，不含文字、读数和按钮。至少一个通道差 ≥ 8/255 的像素共 **4,280 / 73,320**，通道绝对差均值 2.123，最大 233。见日志 `roi`，包括两张图的区域 RGB 哈希。
3. **←** 退一度再发射，恢复 +84 km 和 411.42 ms。相同光路区域的 RGBA 哈希完全一致；全屏并非逐像素相同，按键操作会改变按钮焦点框。随后拖动、滚轮变焦，机位改变而光时不变。
4. 按 Esc 退出。原生 **G** 打开的是跃迁菜单，两次 G 打开、Esc 关闭，均为系内标签，不把它改成测距仪快捷键。再次点击测距仪入口，视点、相位、未测距状态、焦点均复位。仪器「退出」按钮和 Esc 都回到原近轨、第一视角，焦点归还入口。**V** 切霜珠星舰追尾，**X** 返回原行星。
5. 同系外环牧羊巨星（`dyson-shepherd`）近轨没有本目标按钮和窗口，X 回到外环牧羊巨星。

## 旧图核对与改动

[原候选](https://github.com/neado/universe_remake/commit/5541f8afd1a2872b7560f1aeb8010b30a3044f7bbcdfc5a9737e35cbe9c91b09)并非只交了图片。[ice.js](../../../../../src/celestial-observers/dyson-ice-outpost/ice.js) 的 WebGL 着色器计算涡旋云带、环面透射、环影和极光壳，[camera.js](../../../../../src/celestial-observers/dyson-ice-outpost/camera.js) 投影双弧站。缺口是基线没有正式入口，测距主要体现在左下剖面及读数。现用原生游戏 8 个视点分别发射，逐项核对旧记录的机位、相位和读数。未把旧 PNG 当游戏素材或做逐像素相等承诺。

新 [ranging.js](../../../../../src/celestial-observers/dyson-ice-outpost/ranging.js) 算站点到信标线段的最近点和球面首交点，[echo.js](../../../../../src/celestial-observers/dyson-ice-outpost/echo.js) 用与星体相同的相机轴投影测距线、最近点或截断叉号。[index.js](../../../../../src/celestial-observers/dyson-ice-outpost/index.js) 在发射、调相、转向和缩放时更新仪器，不是静态图切换。线是仪器叠图，可标示背面路径，不代表可见光。飞行主景本身未改。

[科学来源与模型边界](../../README.md)：天王星资料只作结构类比，双程光时参照 [NASA 航天基础](https://science.nasa.gov/learn/basics-of-space-flight/chapter13-1/)。寒冰中继星、环带和中继站为游戏虚构。以半径 19,800 km 的不透明球建模，按真空往返光时计算，忽略运动、折射、散射及仪器延迟。上述差值是游戏操作实测，不是对真实天体的观测。

## 原图索引

11 张独立全视口原始 PNG，均为 1366 × 840、DPR 1。汇总板另计，图像哈希、尺寸、路线、构建见清单。

- [正式入口 · 近轨打开脉冲测距仪](01-orbit.png)
- [冰巨星与中继站的双弧](02-double-arc.png)
- [环影投射到南半球云顶](03-shadow.png)
- [北极夜侧的发光帘](04-aurora.png)
- [背光侧与被截断的脉冲](05-occultation.png)
- [沿环平面看冰粒分带](06-grazing.png)
- [放大云带中的风眼](07-storm.png)
- [跟踪双弧中继站](08-relay.png)
- [北极冰冠 · 103° 掠过球面](09-polar.png)
- [同机位 · 104° 脉冲首次撞入球面](10-intercept.png)
- [退出后 V 恢复近轨追尾](11-return.png)

## 冻结与复验

- 开发基线 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`，READY v2 OPEN。原锁 `b926d4860c84f3361647f71771da3a67657adfd65d3f70886b29287e55704fb6`，槽 2。
- 独立测试源码 `3ee1b584fd063388efa0a27a7839c9c2bba30a2d5dd90596d19f67c203a279f4`，通过随附的 Git 增量包恢复。其父提交 `8b74403dd92984ad13d5361968dd9fc5b6f50ced9d68f705cf0625068b976d8f` 生成两份 HTML；两提交仅测量脚本不同，运行代码完全相同。三行接线只在独立集成构建中应用，正式接入由协调员处理 `_coordinatorAtlas6/identity.mjs` 的本体身份和 `sync.mjs` 的导入、注册。
- [Atlas](products/atlas-drift.html) SHA-256：`699642fd302bc57219d89dc02c94e3c696291b81615a98e8654b814802925fa4`。
- [Explore](products/explore/atlas-explore.html) SHA-256：`d587a06e3e99d8032743d777038e370ddcfb83ae0cda8ba88d6ba1e0aab559d5`。
- 联合构建 `d5dce35e5d4469de0bbd55178cb3a9e177c2a023fa88d82e9c175e49a6712540`。只登记 Atlas 入口，Explore 仅冻结校验。
- Node 24.24.0、three 0.160.1、esbuild 0.24.2、Playwright 1.62.1、pngjs 7.0.0、sharp 0.35.6、独立无头 Chromium 133.0.6943.0 / SwiftShader。Fontconfig 使用 Noto Sans CJK SC 和 DejaVu Sans，抽查原图中文、英文、符号。开启减少动态效果，验证发射结果，不声称已复验实时脉冲动画、手机真机或全局回归。

在原候选分支根目录执行，需完整历史、已获取上述开发基线，外部测试环境提供 Playwright、sharp、pngjs（可用 NODE_PATH）、CHROMIUM、独立缓存和字体。下列命令在独立临时工作树复验，不将接线补丁写入原候选。

```sh
E=$(realpath docs/celestial/dyson-ice-outpost/evidence/native-v2)
T=tools/celestial-tests/dyson-ice-outpost
git bundle verify "$E/integration.bundle"
git fetch "$E/integration.bundle" HEAD
test "$(git rev-parse FETCH_HEAD)" = 3ee1b584fd063388efa0a27a7839c9c2bba30a2d5dd90596d19f67c203a279f4
RUN=$(mktemp -d)
git worktree add --detach "$RUN/src" FETCH_HEAD
cd "$RUN/src"
node tools/celestial-native-proof.mjs "$E/native-proof.json"
node --test "$T/ranging.test.mjs"
export OUTPUT="$RUN/proof" OLD_EVIDENCE="$E/.." NATIVE_DIST="$E/products"
export EXPECT_BUILD=d5dce35e5d4469de0bbd55178cb3a9e177c2a023fa88d82e9c175e49a6712540
node "$T/native-replay.mjs"
node tools/celestial-native-proof.mjs "$OUTPUT/native-proof.json"
```

测试以本地 HTTP 服务直接加载冻结 Atlas，走可见控件，不挂载测试组件、不写游戏状态。若需另查构建，在独立测试源码安装锁定依赖后执行 `node build-html.mjs`、`node tools/build-explore.mjs`，与清单中两份 SHA-256 对照。原版 guard 只适用于原候选分支，不用于独立集成工作树。校验脚本只核对文件和结构，**待协调员同构建独立复跑、正式接线和合入后重建抽测**。
