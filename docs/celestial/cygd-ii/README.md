# Cygnus M2 · 外环掩星台（cygd-ii）

**状态：独立候选组件，可复验但尚未接入原生游戏。** 正式目录身份为 Cygnus M2／母星 Cygnus d／天鹅座密近吸积双星，唯一登记入口为 atlas-orbit:cygd-ii；冻结基准和槽 2 领单见 [证据索引](./evidence/INDEX.md)。M1（cygd-i）与 Swan I（cygc-i）不经过本组件。

## 本影版
[10 张新组件画面与 2 张前后对照](./evidence/umbra/INDEX.md) · [掠环净景](./evidence/umbra/10-clean-grazing.jpg) · [同机位对照](./evidence/umbra/11-paired-wide.jpg)。原有截图记录旧版，不是本版验收。

## 可以操作什么

透过率、法向光深和几何三个视图共享一个背景恒星扫描位置。点击环外校准、薄幕、狭缝、密环、母星盘面或出掩，可观察视场标记、剖面曲线与对应数据；切换 14°、34°、60° 查看不同仰角下的合成消光。滑杆支持方向键、Home 和 End；复位返回位置 25%、34° 与透过率。也可直接在视场上拖动、按「连续扫星」自动穿越一条弦（可暂停），切换「全景」或「净景」。按钮或 Escape 均可离开。

## 科学来源和推演边界

- [NASA：卡西尼掩星观测](https://science.nasa.gov/resource/flickering-aldebaran-1/)和 [JPL/卡西尼环 A 的光深剖面](https://science.nasa.gov/resource/small-particles-in-ring-a/)解释一般测量思路：让已知背景源穿过被环遮挡的视线，用透过光估计不同环段的光深。项目不使用卡西尼实测值、图像或星环地图。
- [NASA：Cygnus X-1 与吸积双星](https://science.nasa.gov/svs/an-orrery-of-black-holes-and-their-companions/)只为真实天鹅座高能双星的分类参考，不是 Cygnus d、M2 或其外环的发现来源。游戏中的母星、卫星、纹理、弦长、环半径、角度和光度都是虚构或示意；所示星不对应真实背景恒星，尺寸不按比例。
- 环内透过率采用平板模型 T = exp(−τ / sin α)，其中合成 τ 为法向光深，α 为视线与环面的夹角。环隙使用较低的 τ；不透明盘面显示 0% 透过率且 τ 不定义。路径是以母星半径计的简化扫描弦 x ∈ [−2.8, 2.8]，环面偏距 0.47；母星盘面遮挡使用投影距离 √(x² + (0.47 sin α)²) ≤ 1，不再错用环面径向距离；没有绕射、散射、滤光波段换算、真实历表或掩星预报。

## 接线建议（只读交接）

1. 在共享 HUD 的集成方，从 [目录](../../../src/data/star-systems-catalog.js#L471-L479) 与 [enterOrbitMode](../../../src/main.js#L1393-L1417) 取得正式状态，以 isCygnusM2Orbit({view:state.view, systemId:state.systemSpec?.id ?? state.selectedSystemId, body:state.orbitBody}) 精确识别。要求系统 cygnus-binary、isMoon 为真、母星 cygnus-d、ID cygd-ii，避免匹配同名或出现在其他视图。
2. 从 src/celestial-observers/cygd-ii/index.mjs 引入 mountCygnusM2(host,{returnFocus,onExit}) 。宿主只挂载一次，离开当前视图时调用幂等 dispose()；不会发出退出通知，也不会抢已被宿主移走的焦点。组件内按钮或 Escape 会移除组件、归还焦点并调用 onExit；可由宿主继续近轨或调用 [returnToObservation](../../../src/main.js#L2624-L2635) 恢复原始图谱。若宿主通过捕获阶段绑定全局键，打开组件期间由宿主停用。
3. 可选：在不影响操控的加载阶段调用同一模块的 `prepareCygnusM2(document)`，把返回值以 `preload` 选项传给 `mountCygnusM2`。一次性转移三张默认视图画布，未消费可调用 `preload.release()`；首次烘焙为同步计算，勿在飞行主循环调用。每种构图只缓存最多三个仰角的背景。卸载取消扫星并释放缓存。
4. 原生集成验收：天鹅双星 → Cygnus d → Cygnus M2 → 近轨 → 外环掩星台；通过三视图、光深、滑杆和键盘真实操作；退出回原位后再进；从 M1、Swan I 和母星近轨均确认不挂载。本候选没修改任何共享入口，此流程尚未运行。

## 复验

- 在仓库根运行 node --test tools/celestial-tests/cygd-ii/probe.mjs：精确路由与邻月拒绝、环隙与盘面分类、光深与仰角、数值边界与投影逆算五组。
- 静态服务仓库后打开 tools/celestial-tests/cygd-ii/component.html，点击「进入 Cygnus M2」。自动复验可用 node tools/celestial-tests/cygd-ii/browser.mjs NEW_OUTPUT_DIR（需可用的 Playwright/Chromium，亦可配置 PLAYWRIGHT_CHROMIUM_EXECUTABLE），会生成十张组件截图和可验哈希。额外以 `M2_PREVIOUS_SOURCE` 指向原候选 `cece9b08` 的 `src/celestial-observers/cygd-ii/index.mjs` 本地原文件可生成两张同机位对照。不依赖原生游戏，不访问外网。
- 本次云端 Chromium 158 的七组检查均通过，含两处盘面遮挡时净景像素一致、环隙恢复、直接指向、播放与暂停、退出与重入、焦点控制、390 px 模拟窄屏和同机位对照。[本版耗时与证据](./evidence/umbra/capture.json)只代表组件，不代表原生游戏帧率。
