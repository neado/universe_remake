# 霜晶伴行卫星 / Ori Moon

**原生飞行主景候选，待协调员接线与独立复跑。** 不是独立观测仪，不宣称已经并入开发线或主线。[正式游戏内原图与实测数据](evidence/README.md)

在远古星门星系，按 **G → 霜晶伴行卫星 → 开始实景观测**。拖动「巡飞机位」或用方向键选角度，再按「切换实景对照」：东、西两盏虚构勘测灯在**同一**盆地上交替产生长阴影。退出使用 G（关闭照明，保留巡飞）、Esc 或「返回飞行并接管」。如果天体导览面板仍覆盖视野，先收起导览。当前星系入口可由游戏 URL 参数 `?system=ancient-gate` 直达；目标选择和观测仍需玩家操作。

## 实际画面从何而来

- 在游戏现有的 `planetBody` 网格上切换几何、材质，不再叠加独立画布。224×112 段球形网格，4 座主要盆地、6 座链坑、110 座确定种子次级环形山；有中央峰、低地、非圆形阶地、坑缘和放射状抛射毯。原几何与材质保持有效并在退出时还原。
- 两灯相对主盆地的局部水平线均为 19°，切换不旋转模型，不改相机、曝光、颜色或缩放。每个顶点分别向两个照明方向在同一份地形高程上做 7 次球面地平线采样，再与法向余弦相乘，送入主渲染器的片元着色器。坑壁系数是同一西壁顶点子集的模型均值，不是亮度实测。
- 专用飞行光学头跟随**同一真实网格**的世界位姿，母行星、天空及其他物体继续由原 Explore 场景绘制；不是预渲染背景。巡飞机位移动改变距离与方位，不改变材质。勘测曝光期间不画自身飞船外壳；渲染一帧后立刻恢复飞船可见性与原追尾相机的位置、朝向、上下方向、视野。接管后 W 仍驱动原船。
- 接线仅在隔离测试源码中：将模块注册到现有 `ancient-gate / deep-approach:ori-moon`；工厂取得飞行宿主；主渲染时调用可选的、有作用域的光学帧钩子，并在 finally 里还原。候选不改共享路径。精确差异见 [integration.patch](integration.patch)。

## 科学边界

**观测事实：** NASA 对月球南极的观测显示，低角度照明会拉长地形阴影，沙克尔顿坑的明亮边缘可邻接昏暗内部。参见 [NASA：月球南极附近的阴影](https://science.nasa.gov/resource/shadows-near-the-moons-south-pole/) 和 [NASA：沙克尔顿坑的亮缘与暗部](https://science.nasa.gov/resource/shackleton-craters-illuminated-rim-shadowed-interior/)。

**建模：** 使用表面法向与入射方向的非负内积、离散球面地平线遮挡、软化阴影与一阶间接光底色。七点遮挡、几何分辨率、抛射物颜色等是可重复的游戏近似；没有实测数字高程、光谱、完整多次散射或真实辐射标定。显示亮度用 8 位 PNG 的显示码计算，不是物理辐照度。

**虚构：** Ori Moon、母体欧罗巴 II、盆地名称/形状、灯向、19° 勘测角和所有系数均属于游戏；不模拟月球的真实太阳角度。明亮材质不等于已发现水冰。没有使用 NASA 照片作为地图或验收图。

## 重现

在候选源码根目录运行 `node --test tools/celestial-tests/ori-moon/native.test.mjs`。进入链接中的冻结版本可以直接复跑，无需 dev server。若要重建隔离源码，从候选所在克隆运行：

```sh
git bundle verify docs/celestial/ori-moon/trial-source.bundle
git fetch docs/celestial/ori-moon/trial-source.bundle refs/heads/atlas/local-trial/ori-moon-optics
git worktree add --detach ../ori-replay FETCH_HEAD
cd ../ori-replay
npm ci
node build-html.mjs
node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
```

独立浏览器（配置真实中英文字体，隔离输出与缓存；共享机器需先取得完整游戏浏览器许可），用候选中的 `tools/celestial-tests/ori-moon/capture.py`，参数依次为冻结目录、空输出目录、`--chromium <可执行程序>`。复跑不能使用测试 API 改变游戏状态。提交者只读取原生状态/相机，使用实际 G、Esc、W、点击与滑动条键盘控制。

## #55 原生画面返工
上一版证据保留。新的实际主景、三组原生同机位对比、同一坑壁的双向阴影测量、未剪断飞行原片和冻结复跑清单在[独立 V2 证据索引](evidence/visual-v2/README.md)。候选，待协调员独立复核和接线。
