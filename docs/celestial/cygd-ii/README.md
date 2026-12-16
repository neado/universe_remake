# Cygnus M2 · 外环掩星台（cygd-ii）

**状态：独立候选组件，可复验但尚未接入原生游戏。** 正式目录身份为 Cygnus M2／母星 Cygnus d／天鹅座密近吸积双星，唯一登记入口为 atlas-orbit:cygd-ii；冻结基准和槽 2 领单见 [证据索引](./evidence/INDEX.md)。M1（cygd-i）与 Swan I（cygc-i）不经过本组件。

## 可以操作什么

透过率、法向光深和几何三个视图共享一个背景恒星扫描位置。点击环外校准、薄幕、狭缝、密环、母星盘面或出掩，可观察视场标记、剖面曲线与对应数据；切换 14°、34°、60° 查看不同仰角下的合成消光。滑杆支持方向键、Home 和 End；复位返回位置 25%、34° 与透过率。可用按钮或 Escape 离开。

## 科学来源和推演边界

- [NASA：卡西尼掩星观测](https://science.nasa.gov/resource/flickering-aldebaran-1/)和 [JPL/卡西尼环 A 的光深剖面](https://science.nasa.gov/resource/small-particles-in-ring-a/)解释一般测量思路：让已知背景源穿过被环遮挡的视线，用透过光估计不同环段的光深。项目不使用卡西尼实测值、图像或星环地图。
- [NASA：Cygnus X-1 与吸积双星](https://science.nasa.gov/svs/an-orrery-of-black-holes-and-their-companions/)只为真实天鹅座高能双星的分类参考，不是 Cygnus d、M2 或其外环的发现来源。游戏中的母星、卫星、纹理、弦长、环半径、角度和光度都是虚构或示意；所示星不对应真实背景恒星，尺寸不按比例。
- 环内透过率采用平板模型 T = exp(−τ / sin α)，其中合成 τ 为法向光深，α 为视线与环面的夹角。环隙使用较低的 τ；不透明盘面显示 0% 透过率且 τ 不定义。路径是以母星半径计的简化扫描弦 x ∈ [−2.8, 2.8]，偏距 0.47；没有绕射、散射、滤光波段换算、真实历表或掩星预报。

## 接线建议（只读交接）

1. 在共享 HUD 的集成方，从 [目录](../../../src/data/star-systems-catalog.js#L471-L479) 与 [enterOrbitMode](../../../src/main.js#L1393-L1417) 取得正式状态，以 isCygnusM2Orbit({view:state.view, systemId:state.systemSpec?.id ?? state.selectedSystemId, body:state.orbitBody}) 精确识别。要求系统 cygnus-binary、isMoon 为真、母星 cygnus-d、ID cygd-ii，避免匹配同名或出现在其他视图。
2. 从 src/celestial-observers/cygd-ii/index.mjs 引入 mountCygnusM2(host,{returnFocus,onExit}) 。宿主只挂载一次，离开当前视图时调用幂等 dispose()；不会发出退出通知，也不会抢已被宿主移走的焦点。组件内按钮或 Escape 会移除组件、归还焦点并调用 onExit；可由宿主继续近轨或调用 [returnToObservation](../../../src/main.js#L2624-L2635) 恢复原始图谱。若宿主通过捕获阶段绑定全局键，打开组件期间由宿主停用。
3. 原生集成验收：天鹅双星 → Cygnus d → Cygnus M2 → 近轨 → 外环掩星台；通过三视图、光深、滑杆和键盘真实操作；退出回原位后再进；从 M1、Swan I 和母星近轨均确认不挂载。本候选没修改任何共享入口，此流程尚未运行。

## 复验

- 在仓库根运行 node --test tools/celestial-tests/cygd-ii/probe.mjs：精确路由与邻月拒绝、环隙与盘面分类、光深与仰角、数值边界四组。
- 静态服务仓库后打开 tools/celestial-tests/cygd-ii/component.html，点击「进入 Cygnus M2」。自动复验可用 node tools/celestial-tests/cygd-ii/browser.mjs NEW_OUTPUT_DIR（需可用的 Playwright/Chromium，亦可配置 PLAYWRIGHT_CHROMIUM_EXECUTABLE），会生成八张原始组件截图和可验哈希。不依赖原生游戏，不访问外网。
- 云端 Chromium 158 的五组组件交互全过、0 页面异常；含漫游退出、焦点恢复/保留以及 390px 模拟窄屏。缓存将视场底层纹理和静态剖面分开；同角移动光标的 64 个热样本没有重算剖面，实测同步事件处理 p95 约 0.1 ms。改变仰角因透过率新算曲线，32 个热样本 p95 约 0.8 ms。此结果不是游戏帧率。
