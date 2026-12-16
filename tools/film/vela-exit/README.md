# 片尾 · 船帆座抵达（接线提案）

**未接入、未发布。** 基准 `atlas/development@79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`。仅限独立探索版的摄制镜头；保护既有飞行、存档、相机接管以及未带参数的普通游玩。无新增天体或天体目录改动。画面对象是游戏中的船帆座脉冲星演绎，不是 M1，也不代表观测影像。

## 拍什么

前镜的列车关门提示音结束，最后一个收束音跨切至母港星舰蓄能。用真实跃迁带抵达制动，舰体置左下，航向延伸至右前方脉冲星，出口折射消退，收掉音乐而非冻结整个画面。抵达后，船、喷流和场景动画继续；只固定摄影机、44° 视角和标签显隐约两秒。在星系全景接手前切黑。竖屏 432×768 的投影计算：船体原点位于画面宽 32.5%、高 70%，脉冲星中心宽 69.1%、高 45.1%。这些是投影推算，不是成片截图。先等模型与背景可用，不承诺按墙上秒数截一刀。

## 集成负责人：仅在干净的独立排练副本中验证

本分支没有修改共享的 `explore-scene.js`。其基准文件 SHA-256 为 `23565ce6fe6fffa18be2c24201b52332b4fd5fe5ff1b9ba20513bd4add92a1df`。运行时需要先在本分支的临时工作树内复查该文件并应用同目录的补丁。若上游有其他变动请审核冲突，不要覆盖入口。以下均从仓库根执行，需 Three.js 0.160.1 和 esbuild 0.24.2：

```sh
node src/explore/warp-framing.probe.mjs
node src/explore/vela-exit-take.probe.mjs
node tools/film/vela-exit/rehearse.mjs take --baseline
git apply --check tools/film/vela-exit/wiring.patch
git apply tools/film/vela-exit/wiring.patch
node --check src/explore/explore-scene.js
for s in take anonymous other reduce click cold drag escape manual motion wheel switch reenter; do
  node tools/film/vela-exit/rehearse.mjs "$s" || exit 1
done
node tools/build-explore.mjs
```

播放：从全新会话打开 `dist/explore/atlas-explore.html?take=vela`，位于帝国核心；如在开场可按 Esc，按 1 选追尾。用 Shift+M 或点击「星图跃迁」（单独按 M 是网格），选择「船帆座脉冲星遗迹」。需要净画面时在选择后按 U；原生右上角仍留有「显示界面」恢复键。以 `systemId === 'vela-pulsar' && warpState === 'idle' && cameraMode === 'system'` 的首帧为抵达，不以选择后的固定秒数计时。仅星系提前切换时尚未结束跃迁。Esc、1、手动飞行、拖动、滚轮和再次跃迁均沿用原生退出；没有延迟回调抢回镜头。不改变既有跃迁过程对 Esc 的处理。若开启减少动态，跳过新增停镜，原生跃迁本身不在本改动范围内。

## 已验与未验

- 无 WebGL 的确定性逻辑复演：读取真实 ExploreScene 更新和原生星图、热键代码片段，绘制、GLB、GPU 编译、宿主 DOM 及键鼠事件派发不在此测试范围。原版 459 个投影，新版 952 个固定机位采样（4 种比例），基准 3 组、候选 13 组通过。
- 30 Hz 固定步进：普通与拍摄版到达均 4.900 秒。拍摄版第一个移动采样距抵达 2.033 秒，普通入口、其他目标、减少动态均无额外延时。模拟首轮模型加载未完及目标链接未完，两处独立等待上限为 4 秒与 5 秒，巡航与第二段等待重叠；同一驱动下到达为 12.767 秒，两版一致。**此项是注入超时的控制器测试，不是实测冷启动时长或性能改善。**
- 两版离线构建成功，其 HTML SHA-256 分别为 `e20114ea24246033450ad9454721ca1245df343434737707d8200810233831b5`（基准）和 `0504e0d5e37b1a993ef21116266f51e249980270333b3b80f422f2da04e34e63`（补丁后）。
- 真实浏览器未验：测试计算机的 Chromium 包装器存在但目标可执行文件缺失，未得到 WebGL 画面或真实性能数据。需在有可用 Chromium 的隔离环境运行下列 Playwright/Python 冒烟测试，再做人工构图和可读性复核：

```sh
python tools/film/vela-exit/browser.py dist/explore/atlas-explore.html /tmp/vela-take --take --chromium /path/to/chromium
python tools/film/vela-exit/browser.py dist/explore/atlas-explore.html /tmp/vela-abort --take --esc --click --chromium /path/to/chromium
python tools/film/vela-exit/browser.py dist/explore/atlas-explore.html /tmp/vela-normal --chromium /path/to/chromium
python tools/film/vela-exit/browser.py dist/explore/atlas-explore.html /tmp/vela-reduced --take --reduce --chromium /path/to/chromium
```
