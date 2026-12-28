# 月面比对实验室

在项目根目录用当前工作区的 V43 和展厅资源生成独立 HTML。构建使用本项目的 Three.js 和 esbuild，输出文件可直接在支持 WebGL 2 的 Edge 或 Chrome 中打开。

```powershell
node tools/moon-lab/build.mjs D:/SolarAtlasLogs/moon-preview/Atlas-Moon-Lab.html
```

输出路径需单独指定。默认将程序地形预烘焙并 gzip 压缩，打开时由独立 Worker 解压。可加 `--live` 在打开时重新计算，或用 `--cache=D:/SolarAtlasLogs/moon-preview/cache` 复用同一源码和 Three.js 版本的烘焙结果。比较两条路径时不要混用截图。

## 三个视图

- A 从 [V43 工厂](../../src/scene/photoreal-solid-surface.js) 提取原始着色器与两张程序纹理。为减少驱动展开重复计算，页面在内存中合并七组抛射计算并指定邻域上界。计算顺序的差异可能引起少量像素舍入差。
- A 的离线验证页还通过 [baseline.js](baseline.js) 把四组放射纹、四组微坑和 16 步掠射阴影改成带上限的 GLSL 循环。只接受 V43 的锚点和调用数量，源代码变化会让构建失败，不会静默套用旧压缩规则。
- B 采样 A 的合成高程、成分、年代和细节通道，并在 C 解码后复用同一张 LROC 色彩图进行目标校准。[实验材质](procedural.js) 仍保留球面位移、按屏幕覆盖范围过滤坡度、多尺度坑群和抛射场。杰克逊坑中心与直径采用 [USGS 行星地名录](https://planetarynames.wr.usgs.gov/Feature/2781) 的记录。坑形、放射纹、背面高地和暗色覆盖仍是程序推演，不能当作 LOLA 重建。
- C 调用本地工作区的 `src/gallery/moon.js`，内嵌 `assets/gallery-moon/lroc-4096.webp` 和 `lola-5760.webp`。数据来自 [NASA CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/)。单文件不需要另外复制地图。重建需要上述源码及 V43 版本，缺图时页面标记 C 不可用。

三个视图共用投影、世界光向、曝光、色调映射和四元数。不使用展厅后期辉光。原版默认姿态已对齐。合成与实测高程的单位和色标不同。B 的目标校准只共享 LROC 色彩图，不共享 C 的 LOLA 高程或材质对象。

## 复验

1. 打开三联，等三个模型都出现。确认默认右侧斜光、矿物增强、1 倍。打开地标检查配准。关闭地标并保存图像作为基准。
2. 切到滑动对照，依次检查 A/B、B/C、A/C。拖动分界线、旋转和缩放，观察分界处盘缘及同一地标的位置。选择单月，检查六个定位点与 3 倍近景。
3. 切回三联，检查左侧掠光、正面日照、自然色、反照率和高程。切换背面、启动再暂停自转。按 R 复位当前布局，复拍并核对基准。触控另测单指拖动、双指缩放和点选单月。
4. 单独记录最先可看的月面和三联完整显示的时间。页面的 `first-complete-draw` 只代表当前已选布局首次提交绘制，三联完成以实际截图为准。截图颜色差只描述所选视图的外观，不能用来推算真实地形误差。隔离 GPU 验收可复用 `result.json` 和 `measure.py`，复位截图允许一个 8 位颜色码的渲染时序差异。
