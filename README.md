# ATLAS DRIFT · 深空远征

ATLAS DRIFT 是基于 Three.js 的天文可视化与科幻探索游戏。主图谱从宇宙网逐层进入恒星系、太阳系和行星地表。独立星舰探索版提供自由飞行、星际跃迁、奇观进近、泊位补给和远征记录。战斗版有独立入口。

## 安装与启动

使用 Node.js 和 npm。在仓库根目录运行：

```powershell
npm ci
npm run dev
```

打开 `http://localhost:3000/`。默认预览服务监听 `0.0.0.0`，可通过环境变量 `PORT` 指定端口。已有构建时用 `npm start` 启动预览。缺少 `dist/index.html` 时，预览服务会先构建主图谱。

| 命令 | 入口和产物 |
| --- | --- |
| `npm run build` | 主图谱分块网页，加上战斗和探索构建 |
| `npm run build:main` | `dist/index.html`，以 `dist/` 为静态根目录 |
| `npm run build:html` | `dist/atlas-drift.html`，可直接离线打开 |
| `npm run build:explore` | `dist/explore/atlas-explore.html`，可直接离线打开 |
| `npm run build:combat` | `dist/combat/index.html` 和离线 `dist/combat/atlas-combat.html` |

主图谱和探索版共用远征账本逻辑。要验证两版访问同一份浏览器存储，请通过**同一浏览器配置和同一 Web origin**进入两个入口。单独打开离线文件适合单版体验。

## 玩法与控制

| 模式 | 常用操作 |
| --- | --- |
| 主图谱观测 | 拖动旋转，滚轮或双指捏合缩放，点名称或天体选中。用目录或进入按钮深入目标；支持时可双击进入。尺度菜单包含 11 项，猎户臂位于银河与太阳邻域之间 |
| 主图谱自由驾驶 | 顶栏「自由驾驶」。WASD 推进与侧移，Space/Z 升降，Shift 加力，拖动转向，Esc 退出。接近可着陆目标后可按 L |
| 主图谱地表调查 | WASD 移动，Shift 疾跑，Space 跳跃，R 冲刺，Z 或 Ctrl 滑铲，Q 扫描，E 交互，X 返舰，V 切换视角，B/N 切换运动镜头或回后随，I 查看角色，T 切换浮台路线。H 查看键位 |
| 主图谱近轨 | W/S 油门、A/D 转向、↑/↓ 俯仰，V 换视角，L 尝试登陆，X 返回观测 |
| 独立星舰探索 | WASD 平移推进，Space/Z 升降，方向键转向，K 刹车。追尾视角左拖操舵、右拖环顾，窄屏可用平移摇杆。V 跃迁或触发已就绪的引力弹弓，E 扫描，H 泊位操作，L 切换登陆艇，C 切换镜头 |
| 独立战斗 | 地表 WASD 移动、Space 喷气背包、Shift 疾跑、R 更换电容；轨道 W/S 油门、A/D 转向、↑/↓ 俯仰。完整操作见战斗版「战术操作指南」 |

浏览器是否支持触控布局和输入，与目标设备上的操作验收分别记录。

## 科学表达

图谱混合观测目录中的数据锚点、压缩展示、程序生成地貌及虚构资产。太阳系「真实 AU」显示具备数据的行星轨道半长轴关系，天体半径、动画时间和其他装饰性结构仍采用独立的展示规则。近似历元初始化和交互动画适用于教学与探索。详见 [尺度与轨道参考](.agents/skills/cosmic-scales-and-orbits/references/scale-and-orbit.md)。

## 开发入口

- `src/main.js` 管理主图谱状态与 UI，`src/scene.js` 和 `src/scene/` 管理渲染与玩法场景。
- `src/explore/` 和 `src/combat/` 分别实现探索版和战斗版，`assets/` 保存素材，`tools/` 保存构建辅助、检查与 Blender 构件脚本。
- 先看 [项目状态与门禁](docs/PROJECT_COMPLETION.md)，按任务查 [知识库](docs/KNOWLEDGE_BASE.md)，协作规则见 [AGENTS.md](AGENTS.md)。
