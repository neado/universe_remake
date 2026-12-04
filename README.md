# ATLAS DRIFT · 深空远征

独立重写版。本目录从空白开始重新组织 HTML、控制器、Three.js 场景、天体数据和样式，没有复制旧项目的应用源文件。当前 `node_modules` 是指向旧项目依赖目录的本机 junction，方便复用已装好的 Three.js / esbuild；其他机器需按 `package.json` 安装依赖。

## 启动

```powershell
npm install
npm run build
```

将 `dist` 作为静态网站根目录提供服务。

## 内容

- 十级尺度浏览：宇宙网、引力流域、超星系团、本星系群、银河、邻域恒星、程序恒星系、太阳系和火星地表。
- 行星轨道、可选天体、程序化火星地形、行走、扫描、中继交互、队员对话与一次性补给。
- 登陆器升空、轨道驾驶、追尾/座舱视角和返回火星观测。
- 桌面鼠标/键盘和窄屏触控布局。

## 控制

- 星图：拖动旋转；滚轮/双指缩放；单击聚焦，双击或使用“进入恒星系”按钮进入。
- 火星：WASD 行走、Q 扫描、E 交互、X 登舰、V 切换视角；右键瞄准、左键射击、R 装填。
- 轨道：W/S 油门、A/D 转向、方向键俯仰、V 切换视角、X 返回。

天体半径、距离、周期以及大尺度分布用于可视化教学演示，不代表严格的空间比例或观测数据产品。

银河视觉、按需加载与性能边界见 [docs/galaxy-visual-performance.md](docs/galaxy-visual-performance.md)。

项目完成标准、阶段验收和模型分配规则见 [docs/PROJECT_COMPLETION.md](docs/PROJECT_COMPLETION.md)；执行约定入口见 [AGENTS.md](AGENTS.md)。
