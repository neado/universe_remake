# Cygnus M1 · 折断冰带

本作固定目录的虚构卫星 Cygnus M1（`cygd-i`）：`cygnus-binary` 系统、母星 `cygnus-d`、唯一正式入口 `atlas-orbit:cygd-i`。不是真实天鹅座 X-1，不是蟹状星云 M1，也不是同系统的 Cygnus M2 或 Swan I。

## 观察内容与科学边界

- **真实观测类比：** [Cassini 复查土卫四的亮色裂谷壁](https://science.nasa.gov/resource/diones-surprise/)；[Galileo 观察木卫三上交错的沟槽、亮壁和暗色槽底](https://science.nasa.gov/photojournal/ganymede-groove-lanes/)。两者是不同真实对象，没有读入影像、实测地形、采样成分或其他资产。现实中的 [Cygnus X-1 是黑洞与大质量恒星双星](https://chandra.harvard.edu/press/11_releases/press_111711.html)，并非这里的卫星系统。
- **类比推演：** 一条后形成的横断层将几支弯曲冰带错开；明亮的崖缘、暗槽和被截断的老坑是三个辨别线索。保持同一机位，分别启用暖光与冷光：颜色和墙影改变，地形位置不变。两种光都是可控照明模拟，不是用色温反推化学成分。无喷流、海洋存在、温度、年龄或真实高度的陈述。
- **纯设定：** 盘面的地貌、颜色、构图、光向及其固定对照完全属于作者演绎。未为本体添加可登陆路线、云层、生命、宇宙 X 射线颜色图或自发光裂缝。为缩放保留现有母星和原碰撞半径，贴图法线不等于碰撞实体。

## 接线与验证

候选只在 `src/celestial-observers/cygd-i/`、`tools/celestial-tests/cygd-i/`、`docs/celestial/cygd-i/`。固定基准 `c85a0a4baf34b9b0e36271736892ced74bd9c977984367381f63c1c4a881ee1f`；v2 领取记录 `01ade39ff13a5801fabe8032f93f64a48c9383ad2c0faf13b1c4ad1b310cc97d`（`dot-atlas-orbit-73e9` 槽 4）。未改共享入口、主分支、队列、其他天体或原生构建。

1. 集成负责人在主图谱近轨驱动中，用原生目标描述符的 ID、系统、父体和 `isMoon` 加上确证路线调用 `matchesCygnusM1`；仅当 `isMoon && moon === body` 命中替换主卫星网格。从工厂使用 `createCygnusM1Globe(THREE, radius)`，其 `mesh` 是合用场景半径的单不透明球。不依据展示名猜测，也不把候选用于母星旁卫星、星图或独立 Explore。实际槽位不使用共享场景光源来切换，不干扰邻居。
2. 为观察控件接线 `selectLighting('survey' | 'warm' | 'cool')`，UI 应写明「模拟照明」。关闭/退出后原生舞台释放材质即可触发专属两张纹理释放；独立组件可用 `createCygnusM1Observer` 的 `enter/observe/exit` 生命周期。若正式入口未接控件，不把组件的独立效果算作已集成。原生如有通用卫星大气壳，仅对 Pinned ID 显式不套用，以免虚构未经支持的大气。
3. 可在现有目标预热阶段提前调用 `prewarmCygnusM1()`，不构造任何 Three/GPU 对象。默认缓存只保留 1 MiB 两张 CPU RGBA 模板，上传字节每个舞台各有独立副本，其他分辨率不缓存。Node v24.24.0 同一组件测量：首次 512×256 冷烘约 297 ms；9 次已预烘后构造中位约 0.58 ms，测量借助 Three 测试替身，**不是游戏 FPS 或 GPU 时间**。不应让冷烘发生在抵达关键帧。
4. 正式复验：主图谱选「天鹅座双星」→ G 系内跃迁选 Cygnus M1 → 核对目标 ID 后按 V 切视角，正看和斜看断层，再比较两种标记照明 → X 退回并重进。邻居 Cygnus M2、Swan I 正常，Crab M1 不应受到影响。记录冻结构建、WebGL/页面错误、首次和重复抵达、退出后资源回收、窄屏；真实设备和 GPU 未测。当前未运行原生入口，不能标完成。

### 可复现的组件测试

```sh
node tools/celestial-tests/cygd-i/broken-ice.probe.mjs
node tools/celestial-tests/cygd-i/render.mjs 05-fault | ffmpeg -v error -i pipe:0 -frames:v 1 -f image2pipe -c:v mjpeg -q:v 3 pipe:1 > 05-fault.jpg
```

组件探针实跑 PASS：4,704 个球面位置，检查接缝、有限且归一法线、断裂与老坑实际存在，入口/重复进入/观测/退出状态、正反目标隔离、色域及纹理复现、双开释放独立。探针烘焙色图 SHA-256 `93111089f53ec97ebb34cd9731963b803c47507fa0fe9601eecc64e517eef7ff`；正切法线图 `a71b740c1b23664cbb7ef0c43ea80451424066552dcf8bb74e436f7efa4da0b2`。

## 组件原图索引（非原生游戏实拍）

下面是相同颜色/法线采样器和照明定义的 704×448 **CPU 软件组件**渲染 JPEG。未从 Three、WebGL 或冻结游戏构建截图。标题描述的是取景，不代表已跑正式跃迁或退出。暖光和冷光一组刻意同构图，让玩家辨认明暗位置改变，不是复制图。

| 原图 | 取景内容 | SHA-256 |
| --- | --- | --- |
| [01-approach.jpg](evidence/01-approach.jpg) | 远距离接近 · 双照明下仍能辨认冰带 | `cdfeb0f044949729c24bd6d3ea4c80994302a28e4533ced15fa5460edc2682fd` |
| [02-survey.jpg](evidence/02-survey.jpg) | 双照明总览 · 明脊、暗槽、老坑 | `bac1987377a8f42cb1415afaa65f5c2af41ece1850e21ce9450934aea3f43ff2` |
| [03-warm.jpg](evidence/03-warm.jpg) | 同机位偏西暖光 · 比较坡壁受光方向 | `747fb6984a826d1c84ebcb17f5f2c1bfeae40f8a13081e7e4d2af20be9db2d03` |
| [04-cool.jpg](evidence/04-cool.jpg) | 同机位偏东冷光 · 阴影换边而地貌不动 | `662e752c7146bf5410395b8619311d2de7bfb59b6451eebb6c8376ee9cef3692` |
| [05-fault.jpg](evidence/05-fault.jpg) | 断层近景 · 主冰带跨越横断层时错开 | `d343b8fbe48191cb5f77bafe9d5435f1ea88cedde5dd3a64bcd431ddacf8bb77` |
| [06-oblique.jpg](evidence/06-oblique.jpg) | 侧向取景 · 冰带在盘缘压缩，露出未覆盖区域 | `a9f1480412066bcc4abbe11c1b4bc00acb6127e7f6df70b7274ea301da210202` |
| [07-back.jpg](evidence/07-back.jpg) | 背面 · 不重复主冰带，留存较旧的坑与低纹理地形 | `da9ee25a08fe107c04d23b93531cfa78977818ead5fa768d46da345b087ef813` |
| [08-departure.jpg](evidence/08-departure.jpg) | 离场角度 · 缩小盘面检查大尺度标记仍可辨认 | `ca9d32e0da60bb7777f94edc9c2d993c3a61f5007ecc15777311f827857b4bf9` |
