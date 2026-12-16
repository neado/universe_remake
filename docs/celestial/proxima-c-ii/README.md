# Notus · 比邻星 c-II · 外轨勘测候选

- 物理 ID / 稳定别名：**proxima-c-ii** / **Notus** / **诺托斯** / **Proxima c-II**
- 固定入口：**atlas-orbit:proxima-c-ii**（半人马座 / 比邻星系 → 游戏中的 Proxima c → Notus）
- 冻结开发基准：e922ede603b417fd64eebad4d2e659b00566bafdb38081ad1c800c1092cf21df
- v2 认领：dot-atlas-orbit-73e9 / slot 3，记录 d59af6f834221aeace9178ab67ebe7d9b1f20e4015d917be2ca58f11dac46452
- 交付边界：目标组件候选；本分支没有改主入口、目录、原生路由、队列或其他天体。

## 科学边界

[Damasso 等（2020）](https://pmc.ncbi.nlm.nih.gov/articles/PMC6962037/) 用宿主星径向速度提出 Proxima c 候选，而非发现一颗有环、有卫星的冰巨星。[Suárez Mascareño 等（2025）](https://arxiv.org/html/2507.21751v1) 在 NIRPS 及历史数据联合分析中没有得到支持 Proxima c 信号的确证。Notus 本身、母星与环系的外观、卫星的冰岩断崖和撞击射纹、掩光位置都是游戏虚构。断崖的低角照明、撞击射纹和外来遮光用作物理类比，不是比邻星系的观测结论。“铜色”只作颜色描述，不是成分识别。画面未按天体大小、轨道半径或时间比例绘制。

## 组件与接线

本目录的目标是让同一虚构天体具备可互动、可复验的五段原生观测内容，而不越界改公共接线：

1. 接近：星点、母星、完整轮廓，保留常驻的“游戏虚构”标记。
2. 环面：环系在母星附近有前后遮挡，近侧卫星独立，构图为示意。
3. 断崖：冷色冰岩的断层与斜照，支持主动转轴观察。
4. 撞击盆地：一般撞击地貌类比，和断崖分开构图。
5. 掩光：可调整显示增益观察暗侧，开关标线不影响环境照度。

共享路由负责人只需对完全相等的路由值挂入该 observer：

    import { mountProximaCiiObserver } from './celestial-observers/proxima-c-ii/observer.mjs';

    const notus = mountProximaCiiObserver(orbitObserverHost, {
      route: 'atlas-orbit:proxima-c-ii',
      onExit: () => returnToExistingAtlasOrbitView(),
    });
    // 共享视图卸载或更换天体时：notus.dispose();

observerHost 不应由组件修改；组件在自己 Shadow DOM 内管理 DOM、CSS、事件及 WebGL。使用公共路由/退出 API，避免保留两个活动的观测视图。可接线后依次验收：星图选 Notus → 真实进入 → 五个分段/方向键和曝光 → Escape 返回 → 二次进入；并验证 Boreas、Proxima c 不被本观察器截获。WebGL 失效时保留文字说明，不生成假图。暂无本机触屏真机验收。

## 复验与证据

    node --test tools/celestial-tests/proxima-c-ii/model.test.mjs
    CHROMIUM=chromium node tools/celestial-tests/proxima-c-ii/browser.test.mjs

浏览器工具在隔离临时配置里只打开这个组件，输出 evidence/ 的原始 PNG 和 SHA-256 清单。未启动全游戏，也不以组件渲染代替主入口验收。[证据目录](./evidence/README.md) 与 [SHA-256 清单](./evidence/manifest.json) 记录的 8 张是实际组件浏览器原图。420 px 窄屏只验证响应式，不表示真机。云端 Chromium 158 / SwiftShader 上验证了绘制、分段、两类旋转、增益、标线、Escape 退出、重新打开，不代表全游戏验收。

## 观测相机边界优化

隔离 Chromium 158.0.8127.0 / SwiftShader 的 420×990 组件测试，探针读取真实 WebGL `drawArrays` 提交次数。相机到达横向上限后，再发送 8 次方向键和 8 次真实鼠标拖动事件。候选基准 `fdbbf8d2` 提交 16 帧无变化画面（8+8），优化后 0 帧；反向转动仍准确提交 1 帧，八张原始组件截图的 SHA-256 全部保持不变。这是重复绘制次数，不是整机帧率、延迟或耗电测试。

## 允许文件

- src/celestial-observers/proxima-c-ii/: model.mjs、observer.mjs、observer.css、shader.mjs
- tools/celestial-tests/proxima-c-ii/: model.test.mjs、harness.html、browser.test.mjs
- docs/celestial/proxima-c-ii/: 本文及 evidence/
