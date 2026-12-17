# Horizon II / ghalo-ii / 外环掠影

- 同一物理 ID、固定观测路由：**atlas-orbit:ghalo-ii**。
- 游戏目录中的英文名称：**Horizon II**。母星：**吸积尘环巨星**（gargantua-halo）。星系：gargantua。相近的 **Horizon I**（ghalo-i）不是别名，不由此组件接管。
- 冻结开发基准：4ac3a1ce0b878af986387d423ddfd4ac0c3251925de564eb38ee5ca90a4c40f6。
- V2 槽 3 认领记录：1d4741822626c1b76f4cc8ad382da2e8de495923006b43e53a4c9eb2778bcdc9。

**最新候选**：[第二版同机位对照和十张图](./second/README.md) · [全景近掠终点](./second/09-approach.png)。点击「近掠」启动有限运镜，暂停时恢复静态分辨率。系统开启减少动态效果时可直接定格；点击「全景」收起侧栏，再点「还原」恢复。

## 世界设定、示意和实测边界

**Horizon II、吸积尘环巨星、卡冈图雅及其位置关系是游戏虚构。** 冰岩折脊、撞击坑和掩光画面为手工参数化的示意，不来自图像测量。母星周围的金色环与黑洞背景吸积盘是不同的几何对象；背景黑影并非事件视界的原始测量。前景亮度、母星环尺度、黑洞阴影、距离和波长均为美术表现。没有模拟地表辐射剂量、轨道稳定性、时间膨胀、光谱、Kerr 光线追踪或自旋估计。

参照：

- [NASA Goddard 的黑洞吸积盘可视化](https://science.nasa.gov/svs/black-hole-with-accretion-disk-visualization/) 展示弯曲光路可使盘的远侧出现在阴影上下方。这里的「弯光示意」是定性对照，不是对 NASA 数据的重算。
- [James 等的自旋黑洞与《星际穿越》可视化论文](https://iopscience.iop.org/article/10.1088/0264-9381/32/6/065001/meta) 区分光路计算、视觉可读性和创作取舍。该论文不证明游戏目标存在。
- [EHT 对真实 M87* 的观测](https://eventhorizontelescope.org/press-release-april-10-2019-astronomers-capture-first-image-black-hole) 与游戏星系无关；这里没有使用其照片、数据或测得参数。

## 观测交互

沿三体同框、近掠冰痕、母星环、掩光和定性弯光五个档位读取同一目标。用画布指针或方向键转动卫星，以显示增益检查暗侧；弯光可与平盘基线对照。所有档位常驻“游戏虚构”。显卡失效时保留文字档位和退出，不用图占位冒充真实渲染。

## 集成方接线

只在公共路由确认完全匹配时，给这个观察器已挂载、可测宽高的容器；用宿主真实返回星图回调，不修改公共地图状态：

    import { mountGhaloIiObserver } from './celestial-observers/ghalo-ii/observer.mjs';

    const observer = mountGhaloIiObserver(observationHost, {
      route: 'atlas-orbit:ghalo-ii',
      onExit: () => returnToPreviousAtlasView(),
    });
    // 集成界面换天体或销毁时调用：observer.dispose();

不占用共享 WebGL 上下文；独立 Shadow DOM、ResizeObserver 和局部键盘监听由组件清理。管理器不应同时挂载本观察器和旧通用界面。退出、二次进入、邻近两个 ID 的原生分流需要主游戏验收。本候选未修改公共接线。

## 云端复验

    node --test tools/celestial-tests/ghalo-ii/model.test.mjs
    CHROMIUM=/path/to/headless-chromium node tools/celestial-tests/ghalo-ii/browser.test.mjs /tmp/horizon-ii-evidence

[首版原始浏览器画面索引](./evidence/README.md) · [SHA-256 及测量清单](./evidence/manifest.json)。

截图来自加载候选生产组件的隔离 Chromium 浏览器；不是全游戏、天文观测、真机、VR 或最终级别验收。移动端尺寸是响应式模拟。实际画布在 1920×1080、2× DPR 测试中为 759,278 像素，按实测 CSS 尺寸不设上限时为 2,715,452 像素，约减少 72%。相机转到边界后 8 次继续转动均不触发 GPU 重绘，反向一次触发一次。这里测的是提交次数和像素数，不等于 FPS、功耗或原生游戏性能。

仅改动本目标三个目录：src/celestial-observers/ghalo-ii/、tools/celestial-tests/ghalo-ii/、docs/celestial/ghalo-ii/。
