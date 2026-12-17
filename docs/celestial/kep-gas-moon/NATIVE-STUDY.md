# 羽流冰火山卫星 · 原生观测仪接线

这是 `deep-approach:kep-gas-moon` 里从实际巡飞打开的**原生观测仪**，不是第二条登记路线，也不是飞行主景升级。它复用已发布候选的 `model.mjs`、`ice.mjs`、`render.mjs`、`shader.mjs`、`style.mjs` 和原控件，保留旧截图展示的相位对照和 960 点源线投影。旧证据 JPG 仍只是组件图，不是这次原生验收的新证据。

## 游戏内操作

1. 在 Explore 的「开普勒海洋」星系选择「羽流冰火山卫星（虚构）」开始该月的巡飞。用该入口的观测仪按钮打开。确认宿主目标、飞行位置和观测仪弹窗均正确。
2. 选择 03「侧视成束」，打开「观测仪」。在同一机位、暂停播放、保持羽流开启的情况下点「改为侧光」。仪器显示相位从 158° 变到 90°、散射因子从 12.89 倍变为 1.00 倍，投影曲线的路径数据应保持逐字相同。还可来回改变「方位」检查源线密度曲线确实变化；它是模型的几何投影，不是亮度测量。
3. 至 04 关闭羽流可检视裂隙和模拟撞击坑；05 是月缘遮挡对照。按 Esc 或按钮退出，焦点回到观测仪按钮，原巡飞恢复进入前的暂停状态。重新打开应为机位 01。改变天体（尤其 `kep-gas` 或 `kep-22b`）不应出现这个观测仪，也不应留下 Worker、GL 或覆盖层。
4. 小型测试：`node --test tools/celestial-tests/kep-gas-moon/{model,native,native-study}.test.mjs`。模型和生命周期测试不代替同构建游戏实测及独立复验。记录读值、投影及像素变化时使用 `instrument-renderer`，不要把观测仪画面算入飞行主景。

## 宿主接线

接口为 `openNativeStudy({doc,scene,trigger,onExit,workerFactory})`，来源 `src/celestial-observers/kep-gas-moon/native-study.mjs`。宿主在精确入口提供可点的启动按钮、清空旧飞行输入，持有返回对象；每帧调用 `study.sync()`；宿主全局键盘事件先交 `study.handleKey(event)`。主动拆除可调用 `study.destroy()`，不会发用户退出通知。返回 `null` 表示入口、DOM 或目标不匹配。调用方管理外部事件／引用及 `workerFactory` 内 Blob URL。开普勒冰月是虚构天体，NASA/JPL 类比和模型边界见 [原说明](README.md)。
