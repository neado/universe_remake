# Quasar 六颗卫星：正式近轨观测仪复验

开发基准：`80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`。远端 READY 为 `ATLAS-DOT-READY v2 / OPEN`。沿用 `dot-atlas-quasar-b31f2a7d` 槽 2–7 原认领，不更改开发队列、账本或旧验收记录。

## 先对照源代码，再接游戏

| 登记入口 | 交付效果及实际代码 | 旧正式路线缺项与本次处理 |
| --- | --- | --- |
| `atlas-orbit:vegad-i` | [地貌](../../src/celestial-observers/vegad-i/terrain.js) 生成放射纹、坑缘、孤峰及极坑；[渲染](../../src/celestial-observers/vegad-i/renderer.js) 绘制月面阴影与母星环；[交互](../../src/celestial-observers/vegad-i/index.js) 用相角驱动光向和同机位 A/B。 | 候选已有实现，正式路线未挂载。接入 Vega d 的 D1 近轨，适配异步就绪和 `close()`。 |
| `atlas-orbit:vegad-ii` | [GLSL](../../src/celestial-observers/vegad-ii/globe.js) 计算断带、撞击坑地形、照明及高差颜色；[观测台](../../src/celestial-observers/vegad-ii/station.js) 处理相角、变焦、标记及召回。 | 候选已有实现，正式路线未挂载。接入 D2 近轨，释放返回的清理函数。地貌图为仪器内渲染，不改变飞行模型。 |
| `atlas-orbit:carc-i` | [地形](../../src/celestial-observers/carc-i/terrain.mjs) 生成坑链与中央峰；[光学](../../src/celestial-observers/carc-i/optics.mjs) 计算坡面、遮挡和假彩；[控件](../../src/celestial-observers/carc-i/index.mjs) 改变恒星仰角与方向。 | 候选已有实现，正式路线未挂载。接入 Carina c 的 Keel I 近轨。 |
| `atlas-orbit:card-i` | [地形](../../src/celestial-observers/card-i/surface.js) 描述坑地与赤道脊；[着色](../../src/celestial-observers/card-i/render.js) 改变光源与渲染通道；[交互](../../src/celestial-observers/card-i/index.js) 提供机位、相角、拖转与放大。 | 候选已有实现，正式路线未挂载。接入 Carina d 的 Argos I 近轨。 |
| `atlas-orbit:card-ii` | [模型](../../src/celestial-observers/card-ii/model.js) 与 [渲染](../../src/celestial-observers/card-ii/render.js) 共用环光深模型；[控件](../../src/celestial-observers/card-ii/index.js) 改变环影参数、取样和图层。 | 候选已有实现，正式路线未挂载；接入 Argos II 时用嵌入布局避免双层模态，保留退出和返回焦点。 |
| `atlas-orbit:card-iii` | [地貌](../../src/celestial-observers/card-iii/terrain.mjs) 计算坑壁与喷射物；[渲染](../../src/celestial-observers/card-iii/renderer.mjs) 显示坡面光照、反照率与等高线；[模型](../../src/celestial-observers/card-iii/model.mjs) 计算参考影长。 | 候选已有实现，正式路线未挂载。接入 Argos III，修复滑杆焦点吞掉站号/X 与说明面板 Esc 穿透。 |

六项交付类型都是 **原生观测仪**。主飞行场景保持原样；原生截图中的仪器变化不得记为飞行场景升级。卫星与地貌为虚构，照明、地形、测光和影长是各仪器中有明确边界的理论或设计模型；NASA/JPL 引用仅提供真实类比。

## 正式接线和冻结构建

[精确身份检查](../../src/celestial-observers/_coordinatorAtlas6/identity.mjs) 限定星系、母体、卫星、当前近轨选中项和实际渲染网格；[仪器登记](../../src/celestial-observers/_coordinatorAtlas6/sync.mjs) 复用已有原生壳，打开后暂停飞行帧与底层输入，关闭后销毁并还焦。原先登记的近轨按键和导航未重新定义。

- 源码提交：`d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5`
- `atlas-drift.html`：`aeec4637c90fbff8db67dc863d7bbdd94b81e4d2dee4867fd47f3981a809990f`
- `explore/atlas-explore.html`：`15e5054627e4abf3f915c257e7b26bc97f0f01154221613752cabfab914a41d1`
- 双产物构建标识：`31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd`

从上述源码提交运行 `npm ci --ignore-scripts`、`node build-html.mjs`、`node tools/build-explore.mjs`。所有登记路线均为 Atlas 近轨；Explore 同步冻结用于复现，不声称六个仪器接入 Explore。旧截图及原验证保留；以本次单列原生清单和独立实测为准。

## 同机位原生差值

以下像素量均由未裁切原始 PNG 的同一区域复算；亮度码值不是物理光度，仪器的光深与影长不是实测天体参数。每个索引都可打开原图、图注汇总板、逐图清单和重放步骤。

| 目标证据 | 玩家实际操作及同区结果 | 原始全视口 |
| --- | --- | ---: |
| [Vega-D1](vegad-i/evidence/native-v1/README.md) | 针晷环谷相角 79°→39°：中央峰区暗像素 25,667→3,537，平均绝对亮度差 68.1455/255。8 组切回 A 后取样 RGB 哈希恢复。 | 16 |
| [Vega-D2](vegad-ii/evidence/native-v1/README.md) | 掠光剖面相角 78°→0°：同地貌区 RGB 平均绝对差 88.6998/255。五组高差图层有独立对照。 | 16 |
| [Keel I](carc-i/evidence/native-v1/README.md) | 中央峰仰角 7°→45°：参考杆 8.14→1.00 倍，坑底平均亮度 15.2880→112.2007。 | 16 |
| [Argos I](card-i/evidence/native-v1/README.md) | 晨昏线相位 123°→0°：同区亮度 35.444→212.885；固定相位切换高程显示，RGB 平均绝对差 66.1304/255。 | 14 |
| [Argos II](card-ii/evidence/native-v1/README.md) | 环面开角 28°→80°：同测点透光率 10.7%→34.5%。探针由明隙移入暗带，100%→6.8%。 | 16 |
| [Argos III](card-iii/evidence/native-v1/README.md) | 破晓坑心 7°→45°：影长/杆高 8.14→1.00，固定坑底区域亮度 61.534→171.3707。 | 16 |

六条正式近轨路线分别实测进入、操作、退出、G 重开复位、焦点恢复和 X 返回，并核了相邻天体的触发及显示隔离。同构建原图共 94 张。原版 guard 在六个原候选分支复跑通过。新集成分支包含六目标与两处共享登记文件，不作为单目标 guard 的输入。

## 协调员接收

先对每个目标运行 `node tools/celestial-native-proof.mjs docs/celestial/<id>/evidence/native-v1/native-proof.json`，再用各索引中的命令和操作说明，在**同一双产物**独立重放，不用旧组件图代验。重点复跑 Vega-D2 的 Esc 热键、Argos II 嵌入退出、Argos III 滑杆焦点，随后复核回到正确卫星及同区像素差。

当前状态：六项已有候选实测，**协调员独立原生复跑尚未完成**。未做真机、硬件 GPU 或全量性能回归；未改开发线或 main，未合并、发布或释放领单槽。
