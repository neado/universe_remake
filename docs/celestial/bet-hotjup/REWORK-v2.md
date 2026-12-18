# 赤焰热木星：从闭合外壳改为开口逸流

这是原槽位 5 的增量返工。已接入的行星云纹、风暴、主景航线、舰船尺度、紧致／伸展对照和相位定格均保留。本版只重做气体结构。目录进入就应出现紧致的晨昏弧和背星尾；按 G 打开控制，按钮切换 1.8／5.4 个模型行星半径。关闭 G 恢复紧致流、保留主景；退出目标销毁它。

**观测不等于游戏外观。** 哈勃用凌日近红外光谱识别出 WASP-107b 上层大气的氦信号；[NASA 观测说明](https://science.nasa.gov/missions/hubble/hubble-detects-helium-in-the-atmosphere-of-an-exoplanet-for-the-first-time/)。[Spake et al. 2018 原论文](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2018/05/STScI-01EVSQYCRYM89XG34TKHA7M8NC.pdf)讨论了逃逸和可能的彗形尾，而不是拍到一张这种外观的照片。该系统、弯曲方向、暖色轮廓、流束、绝对尺度与伸展倍数是虚构的玩家可视化，不推断参宿四有此行星，不给出实测颜色或质量损失率。

## 隔离重放与协调员接线

工作源仍顺推原分支。完整从开发基线 `dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0` 建立两个工作树；留一个纯基线。另一个只覆盖本分支的 `src/celestial-observers/bet-hotjup/{native,packed-wind,hold}.mjs` 及本目标测试。在隔离树运行 `node tools/celestial-tests/bet-hotjup/wire-v2.mjs .`，它只给原生配置表既有目标加 `defaultOnEntry:true`，不更改公共渲染、其他天体和画质。正式登记此选项由协调员完成。两树依次安装锁文件依赖，分别运行：

    node build-html.mjs
    node tools/build-explore.mjs
    sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
    node --test tools/celestial-tests/bet-hotjup/native.test.mjs

两产品与截图 SHA、同设备旧新测量、完整路线及未过项目均应以最终的证据目录为准，而不是以此描述代替测试。截图请在同一 Chromium / 软件 GL / 字体 / 1600×900 DPR 1 下使用 probe-v2.mjs <工作树> <输出目录>，设置 EXPECT_NEW=1 以检查新版默认入场，旧树不设置。若浏览器依赖不在工程内，设置 ATLAS_BROWSER_DEPS 指向含 playwright-core、@sparticuz/chromium 的目录。measure-performance.mjs <dist目录> <输出目录> 在独占机器上同配置连测冷／热，不把软件 GL 结果换算成 Windows 帧率。continuous-v2.mjs <工作树> <输出目录> 为原生画布不断帧截取，不补帧。原版证明核验时依清单重建 products/ 两个 HTML；冻结产物不重复入库。


## 首次准备与定格开销

开放流束的解析曲线保留在 native.mjs，通过 bake-streams.mjs 将两个完整真实三维端点预计算为同一交错 16 位顶点布局；packed-wind.mjs 是可重建的顶点、色密度与三角形索引，不是纹理、截图或视频。位置量化误差小于 0.000095 Rₚ。正式目录进入立即建立紧致态并一次上传两个端点；切换只变一个 uniform。重入复用只读 CPU 数组，退出销毁目标 mesh、材料、几何及 GPU 缓冲。没有为了减少入场统计而延后首绘。

玩家明确停住机位后，浏览器保留已绘表面。对照模式、机位、画布尺寸、可见性等改变会调用实际场景渲染器重绘，且定期重新实绘；不保存或回放截图。正常移动时决不跳帧。定格 RAF 不能解释为 GPU 吞吐量，须与正常巡飞、切换触发的实际重画分别阅读。

## 开发线的实际航线差异 · 不把建议当已接线

当前开发线有通用气态行星巡飞和这个目标的实景按钮，并含目标私有 trajectory.mjs；但 cinematic-dives.js 没有调用 wakeTrack。因此实际默认经常迎着风轴飞，尾掩在行星后；32% 又把球的近侧推到画外。早期候选曾演示的侧向航线不等于开发线已启用。为避免靠截图挑角度，建议只为该目标恢复既有 wakeTrack。协调员在隔离环境运行 `node tools/celestial-tests/bet-hotjup/wire-route-v2.mjs .`。另外保留上文 `wire-v2.mjs` 的默认入场选项；两处共享文件均不由此分支直接提交。

三组须分开：A＝开发线原样（通用气体轨道、旧材质、初始无逸流）；B＝同一开发线仅启用目标侧向航线、旧材质；C＝与 B 相同轨道，替换目标私有三维材质和定格，并启用默认逸流。旧新形态、相机、性能主要用 B/C，额外报告 A 的实际玩家体验。观察侧向航线不改变恒星方向，光轴仍来自游戏原有光源。

尾部新添低密度的短弯羽片以打散细线感，保持透出背景的间隙；晨昏窄弧的两端逐渐衰减。未把透明闭合壳、贴图替身或屏幕后期提亮重新加回来。

最后一轮实图复查发现首版侧向路线中细束靠近相同尾端，像绷紧的线。最终顶点在背星轴附近随流龄增加横向离散，不改变 1.8/5.4 Rₚ 的轴向长度；剪切速度、尾端衰减和不同尺度的流束断续彼此独立。晨昏弧不再等间距。对照试验对真实 WebGL2 实例另计 bufferData、bufferSubData、createProgram、linkProgram、名为 extension 的 uniform1f；这组诊断不插入计时轮。
