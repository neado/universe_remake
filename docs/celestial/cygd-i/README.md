# Cygnus M1 · 折断冰带

本作固定目录的虚构卫星 Cygnus M1（`cygd-i`）：`cygnus-binary` 系统、母星 `cygnus-d`、唯一正式入口 `atlas-orbit:cygd-i`。不是真实天鹅座 X-1，不是蟹状星云 M1，也不是同系统的 Cygnus M2 或 Swan I。

## 第二版 · 错开的两岸

**左为旧版，右为新版。** 从上到下是全盘、越过盘缘、横断层近景。每格边长是原图的四分之一；旧版从 `e6613022` 的 Three 组件重新拍摄，不拿旧版 CPU 示意图充当旧游戏实拍。固定相机、曝光、背景和模式；新版光向和材质一起改变。所有画面均为 **隔离 Three/WebGL 场景**，不是主图谱、手机或整机验收。

![同机位对照，旧版在左新版在右](revision/quarter-pairs.webp)

| 看点 | 旧组件 | 新组件 |
| --- | --- | --- |
| 全盘缩远仍看得见错位 | [旧全盘](revision/before-01-approach.webp) | [接近](revision/01-approach.webp) |
| 主沟、暖侧与冷侧 | [旧双光](revision/before-02-broken-belt.webp) | [新双光](revision/02-broken-belt.webp) |
| 交汇处碎崖和旧坑 | [旧断层](revision/before-05-scarp.webp) | [新断层](revision/05-scarp.webp) |
| 保持机位，只切光源 | | [暖侧](revision/03-warm.webp) · [冷侧](revision/04-cool.webp) |
| 侧看压缩、背面和远离 | | [斜掠](revision/06-grazing.webp) · [背面](revision/07-antipode.webp) · [远离](revision/08-departure.webp) |
| 同一冰带的两个端点 | | [冷侧近观](revision/09-crossing.webp) · [暖侧近观](revision/10-closepass.webp) |
| 小画布降级档 | | [390×844 浏览器画布](revision/11-compact-portrait.webp) |

除竖幅外，原图为 1152×720，不做后期修图。[逐张 SHA-256、固定机位与原始耗时](revision/report.json)。竖幅为方位 22°、仰角 14°、缩放 0.39、双光；不计为手机真机。对比表里每一帧都能从下方脚本重拍，无需下载外部图像。

### 改掉了什么

- 旧版四条平行软脊在缩图时像压纹。新版让一条宽窄变化的暗槽被横向断层错开；近看有残余支沟、冰壁台阶与因坡向而改变的碎崖明暗。旧坑被裂带截断，另一半球只留撞击地貌。
- 旧网格轮廓是标准圆球。现在低频高程直接起伏于单个可见网格，宏观法线与两束光的近地遮挡从同一高度场预烘。遮挡是固定灯光下的局部地平线近似；不模拟远处母星投影、真实光谱或内发光。细节使用带 mip 的三平面碎屑纹理与导数限宽的裂缝，随天体运动，不贴在屏幕上。
- 对照[蟹状星云深潜的复盘](../../galaxy-visual-performance.md#奇观与星云深潜的画面对照)，检查缩图、轮廓、遮挡与亮度，不把星云辉光套给无大气的卫星。原文对照图是开发机本地链接；未拿到相同构建下的蟹状星云实拍，不能据此声称胜出或给出倍数。

## 观察内容与科学边界

- **真实观测类比：** [Cassini 复查土卫四的亮色裂谷壁](https://science.nasa.gov/resource/diones-surprise/)；[Galileo 观察木卫三上交错的沟槽、亮壁和暗色槽底](https://science.nasa.gov/photojournal/ganymede-groove-lanes/)。两者是不同真实对象，没有读入影像、实测地形、采样成分或其他资产。现实中的 [Cygnus X-1 是黑洞与大质量恒星双星](https://chandra.harvard.edu/press/11_releases/press_111711.html)，并非这里的卫星系统。
- **类比推演：** 一条后形成的横断层将几支弯曲冰带错开；明亮的崖缘、暗槽和被截断的老坑是三个辨别线索。保持同一机位，分别启用暖光与冷光：颜色和墙影改变，地形位置不变。两种光都是可控照明模拟，不是用色温反推化学成分。无喷流、海洋存在、温度、年龄或真实高度的陈述。
- **纯设定：** 盘面的地貌、颜色、构图、光向及其固定对照完全属于作者演绎。未为本体添加可登陆路线、云层、生命、宇宙 X 射线颜色图或自发光裂缝。为缩放保留现有母星和原碰撞半径，贴图法线不等于碰撞实体。

## 接线与验证

候选只在 `src/celestial-observers/cygd-i/`、`tools/celestial-tests/cygd-i/`、`docs/celestial/cygd-i/`。固定基准 `c85a0a4baf34b9b0e36271736892ced74bd9c977984367381f63c1c4a881ee1f`；v2 领取记录 `01ade39ff13a5801fabe8032f93f64a48c9383ad2c0faf13b1c4ad1b310cc97d`（`dot-atlas-orbit-73e9` 槽 4）。未改共享入口、主分支、队列、其他天体或原生构建。

1. 集成负责人在主图谱近轨驱动中，用原生目标描述符的 ID、系统、父体和 `isMoon` 加上确证路线调用 `matchesCygnusM1`；仅当 `isMoon && moon === body` 命中替换主卫星网格。从工厂使用 `createCygnusM1Globe(THREE, radius)`，其 `mesh` 是合用场景半径的单个不透明、带径向起伏的球面。不依据展示名猜测，也不把候选用于母星旁卫星、星图或独立 Explore。实际槽位不使用共享场景光源来切换，不干扰邻居。
2. 为观察控件接线 `selectLighting('survey' | 'warm' | 'cool')`，UI 应写明「模拟照明」。关闭/退出后原生舞台释放材质即可触发该档位的全部专属纹理释放；独立组件可用 `createCygnusM1Observer` 的 `enter/observe/exit` 生命周期。若正式入口未接控件，不把组件的独立效果算作已集成。原生如有通用卫星大气壳，仅对 Pinned ID 显式不套用，以免虚构未经支持的大气。
3. 提前调用 `prewarmCygnusM1()`，勿在抵达关键帧冷烘。默认 512×256，缓存包含两张 RGBA、一个浮点高度场和 256² 微地貌纹理，共 1.75 MiB。每个舞台各自持有上传所需的字节与独立纹理，低配在 `createCygnusM1Globe(THREE, radius, 512, 'compact')` 或 `createCygnusM1Observer(THREE,{radius,tier:'compact'})` 选择，不绑定额外细节纹理，保留主槽、地形与光向，省去片元细裂缝。如无配置则默认 `full`。档位在创建时选定，非自动切换。
4. 正式复验：主图谱选「天鹅座双星」→ G 系内跃迁选 Cygnus M1 → 核对目标 ID 后按 V 切视角，正看和斜看断层，再比较两种标记照明 → X 退回并重进。邻居 Cygnus M2、Swan I 正常，Crab M1 不应受到影响。记录冻结构建、WebGL/页面错误、首次和重复抵达、退出后资源回收、窄屏；真实设备和 GPU 未测。当前未运行原生入口，不能标完成。

### 性能代价与复验

云端 Chromium 158、Three r160、WebGL2 SwiftShader、1152×720，01 机位预绘后取六次渲染加 1 像素同步读回中位数。各档均为一个 draw call。下表是单组件的软件代价，不能换算为玩家 GPU 帧率。

| 档位 | 三角面 | 纹理 | 中位耗时 |
| --- | ---: | ---: | ---: |
| 旧版 | 9,024 | 2 | 18.95 ms |
| 新版精细 | 20,448 | 3 | 53.95 ms |
| 新版紧凑 | 9,024 | 2 | 20.80 ms |

精细档更慢；无硬件预算时建议先试紧凑档。浏览器此次冷预烘 288 ms，紧凑档复用了同一模板。生命周期检查涵盖 Three 实材质编译、进入、切光、退出再进、资源释放、邻体拒绝与 WebGL 错误。Node 另测 4,704 个球面样点、断层两侧错位、独立上传与析构。相同场景原生入口、船体遮挡、快速输入时的帧时间均待协调方验证。

```sh
node tools/celestial-tests/cygd-i/broken-ice.probe.mjs
# 在已安装 three@0.160.1 与 playwright-core@1.56.1 的隔离工作树中执行；
# ICE_CHROME 指向独立 Chromium。也支持 ICE_LAMBDA=1 和 @sparticuz/chromium@158.0.1。
git show e661302226feb09da60d5d82a8d07cb7bfdbdd542c152ba9cdb937327818d1e0:src/celestial-observers/cygd-i/broken-ice.mjs > /tmp/cygd-i-old.mjs
ICE_CHROME=/path/to/chromium node tools/celestial-tests/cygd-i/compare.mjs /tmp/cygd-i-proof /tmp/cygd-i-old.mjs
```

### 历史证据

第一版的 [8 张 CPU 组件图及哈希](https://github.com/neado/universe_remake/blob/e661302226feb09da60d5d82a8d07cb7bfdbdd542c152ba9cdb937327818d1e0/docs/celestial/cygd-i/README.md) 在原提交和本目录 `evidence/` 保持不动。`render.mjs` 为旧 CPU 示意器，无法复现第二版 Three 材质，现以 `compare.mjs` 为准。
