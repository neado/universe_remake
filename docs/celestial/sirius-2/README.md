# Sirius II · 炽漠岩星

- **物理目标 ID（游戏目录）：** `sirius-2`；显示别名 **Sirius II / 天狼星 II / 炽漠岩星**。
- **唯一登记入口：** `atlas-orbit:sirius-2`。候选只含可挂载观测组件和证据，不改主图谱/探索/目录。
- **证据：** [截图索引](evidence/INDEX.md) · [构建、动作断言和图片 SHA-256](evidence/manifest.json)。

## 观察、推演与虚构

| 分类 | 表达 |
| --- | --- |
| **天文观测** | Sirius A 和较暗的白矮星 Sirius B 组成真实双星系统。NASA/ESA 哈勃图像中可辨认两者；这不是对 Sirius II 或其地貌的观测。见 [NASA 哈勃图像](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/) 和 [ESA/Hubble 数据页](https://esahubble.org/images/heic0516a/)。 |
| **定性类比** | 从 [NASA/JPL 的火星风成地形](https://science.nasa.gov/photojournal/wind-at-work/)借鉴台地、沟纹与沉积图样，并用局部地形坡度和低角光表现起伏。同一着色器供白光、相对高程与辐照代理使用。辐照用截断的法线－光向点积，不含物理温度标定、热惯量、大气输运或双星光度贡献。 |
| **游戏虚构** | Sirius II、其轨道和物理参数、干燥硅酸尘、裂谷、陨坑与地名来自游戏设定或程序绘制。视窗机位、绝对尺度、尘缘厚度、星点分布及颜色为艺术示意。不能把恒星的哈勃照片当作行星存在的证据。 |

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
