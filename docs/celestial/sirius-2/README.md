# Sirius II · 炽漠岩星

- **物理目标 ID（游戏目录）：** `sirius-2`；显示别名 **Sirius II / 天狼星 II / 炽漠岩星**。
- **唯一登记入口：** `atlas-orbit:sirius-2`。候选只含可挂载观测组件和证据，不改主图谱/探索/目录。
- **证据：** [截图索引](evidence/INDEX.md) · [构建、动作断言和图片 SHA-256](evidence/manifest.json)。

## 这次重做看什么

1. 从[近轨全貌](evidence/01-visible-disc.jpg)进入，留意夜侧的断续热源，以及亮面被山地切开的尘涡。选「赤焰断层」可以近看低地里发光的岩隙，按 H 收起界面。
2. 选[晨光掠境](evidence/04-terminator.jpg)，缓慢拖动地表。岩脊会遮挡后方坡地并改变地平线；移动光向滑条，观察坑壁投影。再切到「残月弧」，比较离开直射光后哪些地方仍然亮。
3. 用「高程图」和「近轨全貌」在同一机位区分尘层和地形。点击「环绕飞行」可自动转动经度。聚焦画布后也可用方向键旋转、加减键缩放、空格启停。单击净屏画面或再按 H 恢复界面。

以游戏内蟹状星云的亮核、深暗空腔、外围丝状结构作为层次对照：这里用局部裂谷热源、夜侧、风尘与山脊建立前后关系，而非照搬星云材质。视觉目标是定性比较，不宣称有数字化的画质提升倍数。

## 观察、推演与虚构

| 分类 | 表达 |
| --- | --- |
| **天文观测** | Sirius A 和较暗的白矮星 Sirius B 组成真实双星系统。NASA/ESA 哈勃图像中可辨认两者；这不是对 Sirius II 或其地貌的观测。见 [NASA 哈勃图像](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/) 和 [ESA/Hubble 数据页](https://esahubble.org/images/heic0516a/)。 |
| **推演与类比** | [NASA/JPL 火星风成地形](https://science.nasa.gov/photojournal/wind-at-work/)和 [NASA 火星扬尘](https://science.nasa.gov/earth/earth-observatory/dusty-differences-between-mars-and-earth-149926/)提供风蚀与悬尘形态参考；[朱诺号拍到的木卫一熔岩辉光](https://science.nasa.gov/photojournal/nasas-juno-sees-glowing-lava-on-io/)用于类比局部地热光源，未照搬其热源成因或强度。这些现象不能证明天狼星有这样的行星。 |
| **游戏虚构** | Sirius II、轨道、材质、错断谷地、撞击盆地、硅尘涡及其中的点状热源均为游戏设定或程序构造。星点、光晕、相对尺度、尘层厚度与色彩为艺术表达，不是光度标定结果。 |

### 渲染与模型界限

- 启动时在 GPU 上生成最高 2048² 的八面体球面图，分别保存高程、地表材质、热源和尘密度。正交视线在地形壳内粗查 10 步、细化 4 步，以有限差分求坡面法线，沿光向取 8 点近似地形自遮挡。步数有限，极细的山脊和阴影可能漏采。
- 悬尘取独立球壳，靠不同投影深度和偏移采样表现视差与地面减光，不是流体仿真。低角光的光斑用来强调地平线，不是对恒星位置、大小的测量。环绕动画和拖动时降采样，停稳后恢复静态分辨率。
- 「光向角」控制单一方向光在视图 XZ 平面的旋转，Y 偏量固定为 0.44 后归一化，不是双星轨道解或真实相位角。「高程图」为相对高度；「入射图」以球面与坡面两个截断入射余弦加权（56% / 44%，后者再乘地形可见度）。两者都是假色示意，不给出米、瓦或开尔文读数，不计算热惯量、大气输运或双星辐照。

## 交给共享入口协调员的接口

```js
import { id, route, mountSiriusII } from './celestial-observers/sirius-2/index.mjs';
const view = mountSiriusII(dedicatedHost, { onExit: restorePreviousAtlasView });
// Host-initiated navigation: view.destroy(), then restore the atlas state.
// Optional: view.select('dawn') / view.getView().
```

请由主图谱路由负责人匹配 **`sirius-2`** 且仅在抵达/进入观测后挂载到专用宿主。先保存游戏的镜头、选中、输入捕获和 HUD 状态；组件退出按钮或 Esc 清理组件后调用一次 `onExit`，宿主负责恢复它们。程序化导航直接调用幂等 `destroy()`（不回调），由宿主恢复。观测场景用隔离组件样式、独立 WebGL2 上下文；没有外部纹理、存档副作用、全局键监听或外部网络依赖。上下文丢失或无法启动显示可退出故障提示；浏览器重新进入初始化新的上下文。

## 复验

```sh
CHROMIUM_PATH=/path/to/chromium node tools/celestial-tests/sirius-2/verify.mjs
```

需要 Playwright（从运行环境解析）及可运行的 Chromium，生成目录内为原始 JPEG 和机器可读索引。复验会替换该目标的截图及清单，请仅在独立工作区运行。实测范围是组件测试宿主，桌面加窄屏模拟；没有声称真实手机、集成游戏、发布或集成验收通过。组件候选未接入正式游戏，正式入口的**候选组件整条原生路径**仍需协调员接线后复验。

### 未登录的复验机

GitHub 连接器有读写资格不代表终端 Git 已认证。先做只读凭据/引用检查：

```sh
gh auth status --hostname github.com
GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/neado/universe_remake.git \
  refs/heads/atlas/development refs/heads/atlas/dot-claims-v2
```

若凭据此处不可用，由已授权的操作者完成 `gh auth login --hostname github.com --git-protocol https --web` 的 GitHub 设备确认、`gh auth setup-git --hostname github.com`，再重跑两条只读检查。连接器备用流程见 [协作手册](../../../coordination/README.md#只有-github-连接器时)：重读开发线 READY/队列、旧锁、v2 账本和候选差异；其输出不等价于官方本地 guard。Git 可用后，在独立候选工作树执行 [官方 guard](evidence/INDEX.md#门禁)。

Linux 若系统 `chromium` 是指向空目录的包装器，先运行实际可执行文件的 `--version`，再将其路径作为 `CHROMIUM_PATH` 传入。若无中文或文字整体消失，移除错误的 `FONTCONFIG_PATH`，改用系统 CJK 字体与该槽独立可写的 Fontconfig 缓存复拍。不要启动前台浏览器或共用浏览器 profile。
