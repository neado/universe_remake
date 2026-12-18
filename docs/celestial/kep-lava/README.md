# 灼壳超级水星（虚构）｜熔管天窗
**原生飞行主景，待协调接线与重放。** 在 Kepler Oceanica 打开目录，选择灼壳超级水星。无需 G，航线便从半球轮廓下潜至连续天窗，再抬高越过岸阶。棕黑色玄武质地壳被局部削低，连通熔面从坑底露出；完整岩桥遮住同一熔池。用 G 定格并切换高／低熔面，岸阶应出露，最深区域仍发光；关闭 G 留下新地貌，回到高熔位。只有退出目标才卸载。该操作**不是**更改全屏颜色或测温滤镜。

**观测、类比、虚构。** [NASA 的 LRO 月坑照片](https://science.nasa.gov/svs/peeking-into-lunar-pits/)显示部分坑向地下拓宽；塌陷熔岩管是解释之一，不意味着其中至今有活动岩浆。[USGS/HVO 的 Halemaʻumaʻu 熔岩湖实拍](https://www.usgs.gov/media/images/zoomed-photo-halemaumau-crater-lava-lake-kilauea-volcano)记录过液面下降后露出凝固的高水位环。这里仅借鉴“坚实天窗遮挡”和“退落后岸壁出露”两种地形关系。本天体、地下连续储层、熔位、图案、色彩和观测航线均为游戏推演，并非 Kepler-22 系统的观测或真实地质比例；半径差为演示而夸大，不是热学模拟。明亮熔面带局部浮壳，抬升或退落的是独立 3D 曲面，槽壁和围岩不动。

## 协调接线／本地重放
基线 `dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0`。仅目标模块、测试与文档属于候选；不修改开发线共享文件。在**一次性独立工作树**从该基线覆盖本分支的三个目标目录。用与该基线相同的依赖（见仓库锁文件）：
```sh
node --test tools/celestial-tests/kep-lava/model.test.mjs
node tools/celestial-tests/kep-lava/wire-local.mjs .
node build-html.mjs && node tools/build-explore.mjs
node tools/celestial-tests/kep-lava/replay.mjs . /path/to/raw
```
脚本以唯一文本锚点在隔离文件中注册默认进场装载、巡飞样条、相机横滚和停帧回调；若共享文件有并发变更则须人工审阅再接，勿提交生成的共享文件。游戏原生 `mountNativeFlight` 按当前目标/系统/路线管理生命周期；材质只装在当前天体并在离开时释放。原始飞行证明须用正常目录及玩家控件。录像可设 `LAVA_CONTINUOUS=1`；设置 `LAVA_MATCH_EPOCH=1` 只用于跨构建同历元比图。用相同根/依赖在另一全新独立工作树应用 `wire-local.mjs . --stock-reference` 保留原生库存星球，只接入同一摄影路径/定格控件，不加载新地壳或熔池；以 `LAVA_OLD_REFERENCE=1 LAVA_MATCH_EPOCH=1` 重拍。两个版本不共用截图。Playwright 使用 playwright-core、@sparticuz/chromium；ATLAS_BROWSER_DEPS 指向安装目录。并发测试持两枚全局 GPU 锁之一。哈希证明须把自己冷构建的 dist 下两份 HTML 复制到 evidence/native/products 的同名相对路径后运行工具；不提交巨型 HTML。

[主景证据、按图测量和录像](evidence/native/README.md)。

共享接线对应 `src/explore/native-six-flight.js`（默认装载、G 操作和关闭恢复）、`cinematic-dives.js`（只在 kep-lava 调用三维航线）、`explore-scene.js`（定格、相机、游戏目录及航线标题）。184 个实例岩块位置按固定种子选在天窗壁，不会随高低熔位切换。热斑来自有限视深的单层曲面，不模拟地下隧道内游走。航线关闭原库存球体及附属于它的木卫一类比羽流，退出后恢复；不把硫羽的成分当作本目标的观测。
