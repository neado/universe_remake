# 木卫三、木卫四：同一套控制下比较两种地表

这一轮只升级太阳系中**直接进入近轨**的木卫三与木卫四，沿用原路线、网格、母星背景、日照和程序地表。木卫一原来已有火山热斑、喷流等现象；木卫二已有线状构造与混沌地形，本次不改。

从太阳系星图按 G 选择这两颗卫星，进入后可切换（窄屏如看不到面板，先收起右上任务卡片）：

- **日照**：原近轨表面。
- **左照 / 右照**：用相反方向的低角度光表现同一张模型微地形，适合辨别沟脊、环脊与坑缘。不是测高产品。
- **反照率**：只看模型材质和边缘衰减，不受场景昼夜线影响。不是定标光度图。
- **地貌**：程序图例。木卫三的青色追踪亮色沟纹地形，橙色强调暗色区里的撞击痕迹；木卫四的青色指向瓦尔哈拉中心和断续环带，橙色是散布的撞击痕迹。图例直接读取原模型用来造地表的遮罩，不是给摄影影像自动分色。未识别处保持灰色，不表示其地质单元未知或不存在。

## 观测依据与界线

- [Galileo：木卫三亮色与暗色地表](https://science.nasa.gov/resource/ganymede-bright-and-dark-terrain/)：Nicholson Regio / Arbela Sulcus 的较亮地带和周围较暗、裂隙丰富的地表形成对比。[NASA 木卫三资料](https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/)还指出亮色沟纹约占全球六成；本模型不是按这个面积强行校准，也不标真实经纬、年龄或地层。
- [Galileo：木卫四瓦尔哈拉多环构造](https://science.nasa.gov/photojournal/the-valhalla-multi-ring-structure-on-callisto/)与 [Voyager 拼图](https://science.nasa.gov/photojournal/callisto-mosaic/)：亮色中央平原约 600 千米，外侧可见多个同心山脊。原模型已表现此尺度；本次只让其与随机生成的撞击痕迹易于区分，实际环宽和位置不由本模型测量。
- [Galileo 同空间尺度横向对比](https://science.nasa.gov/missions/europa-clipper/europa-clipper-resources/europa-ganymede-and-callisto-surface-comparison-at-high-spatial-resolution/)是选择这对卫星的理由：相近的观察手段揭示了撞击坑和变形地形的不同分布，不是把绿色、橙色解释成材料成分。[JPL 参数](https://ssd.jpl.nasa.gov/sats/phys_par/)列出平均半径约 2,631 km、2,410 km；不会把场景渲染单位用作测距。

## 回归

`node tools/check-galilean-observation.mjs` 验证对照面板、模式重置、远景与同名生成体范围、原有网格与日照分支。人工验证时轮流对比两颗卫星、退回星图并重新进入，检查白天模式仍是原画面。
