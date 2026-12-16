# Rigil I · 斜撞盆地观察

Rigil I（`acen-i`）在本作目录是半人马座 α 系统中围绕 `alpha-cen-ab` 展示的**虚构卫星**，不是已观测的天体，也不是 `proxima-b-i`。只有 `atlas-orbit:acen-i` 路径在此候选范围。保留目录 ID、母星、轨道半径、碰撞球、登陆和存档设定，不拓展已有路径。

## 画面和证据边界

- **观测仅用于类比。** [LROC 对 Messier 的原始观测](https://lroc.im-ldi.com/images/85)展示低角度撞击时可能出现的不对称喷出毯；[NASA 对月球撞击坑的概述](https://science.nasa.gov/moon/lunar-craters/)说明明亮射纹、阶地和中央峰。不能看到双翼形就反演唯一的撞击角。两项仅作参考链接，无图像、地图、品牌素材或数据文件被复制。
- **推演。** 先观察完整弧面，再沿主坑附近斜飞：西、东掠射照明交换坑壁明暗，但喷出物的高反照率位置不随光方向移动。主坑非同心均匀圆环；上游物质较少，浅琥珀色沉积集中在侧翼，旧坑磨蚀更暗。
- **虚构。** 主坑形状、半径、方位、蚀沟、颜色、光源姿态、材料与一切地貌均为风格化模型；无针对 Rigil I 的观测、成分测量、真实大气或照明预测。暗沟不是发光裂缝。预设的反向光是标注的模拟实验，而非游戏恒星的实时光向。

## 交接与原生复验

候选限 `src/celestial-observers/acen-i/`、`tools/celestial-tests/acen-i/`、`docs/celestial/acen-i/`。基准 `e922ede603b417fd64eebad4d2e659b00566bafdb38081ad1c800c1092cf21df`，锁 `909969b365fc4ca96dd2e9013a44f7765ec4d261fa1e3f35bc42ca4a0be8ff0b`，worker `dot-atlas-orbit-73e9`、slot 4。未接线、未形成冻结原生安装包、未发布。

1. 由集成负责人在 `AtlasScene.createOrbitStage` 用已解析的目标 `body.id`、`rawBody/systemSpec` 的真实系统 ID 和 `parentBody.id` 构造路由判定。仅当 `isMoon && moon === body` 且 `resolveRigilI({ id, systemId, parentId, route, procedural })` 命中，再从近轨 `createSatelliteMesh` 工厂返回 `createRigilOrbitGlobe(THREE, radius).mesh`。不要在缺少原生身份时仅以名称或字符串前缀兜底。默认保持当前恒星照明，避免给无观测大气套通用厚壳；不动主图对其他卫星、母星、存档或地表的处理。
2. 工厂返回单不透明球体、无外部资源；贴图是 deterministic sRGB 反照率和 mipmapped 法线，默认 512×256。默认材质的 CPU 预烘模板只留一份（两图合计 1 MiB）；每个舞台获得独立上传副本，非默认分辨率不缓存。复测首次抵达；可在已有预热机会单独调用 `prewarmRigilOrbitTextures()`，只算 CPU 字节，不创建 Three 对象。不要把第一次烘焙搬到抵达的关键帧。球体仍使用场景半径，凹槽是法线变化不是地形碰撞。共用舞台拒绝离开后残留材质；Three 材质的 `dispose` 事件会释放两张 DataTexture。需要调整首幕地标位置时，只对目标用 `BASIN` 本体方向做入场姿态；不要共用固定世界光照。
3. 正式验收以冻结主图谱进行：进入半人马座 α → G 打开跃迁 → Rigil I → 核对 `.is-current`、第一人称与追尾（V）、从另一个角度观察主坑与明暗边界 → X 回星图 → 重进；近邻 Toliman II、Proxima b-i 作不变核对。模拟窄屏不是移动真机。记录哈希、动作、光向、视口、JS/WebGL 错误及基线/候选；交图前不能标记集成验收通过。组件图中的反向光可用观察控件明确标成模拟对照；未接原生控件前不要声称已实现游戏内按钮。

## 贴图性能复验

Node v24.24.0 云端同条件的构造小测（Three 桩、同任务、前后各 9 次，未量 GPU）。旧版 `de8b5c0` 首次约 335 ms，随后 8 次中位约 206 ms；当前首次约 246 ms，随后中位约 0.33 ms。首次仍有烘焙成本；近轨实际交还操控时间须单独测。仅测试相同球体的纹理 CPU 构造，不可解读为游戏帧率提升。

离开时每舞台经 Three 材质 `dispose` 事件释放本舞台两张 GPU 纹理；CPU 模板不含 Three 对象。验证同时挂载、独立写入上传字节、释放一份不影响另一份套件，重复构造纹理 SHA-256 与基准一致。8 张 CPU 图在优化后全部重出，SHA-256 比对相同，无需替换原图。

```sh
node tools/celestial-tests/acen-i/rigil-i.probe.mjs --bench
```

## 组件证据（不是 Three/WebGL 或原生游戏实拍）

同地形采样器的独立 CPU 光照渲染，Node v24，640×416 八幅。每幅是独立姿态/光向，不包含假的 UI，不证明引擎接线；实际原生证据、浏览器帧率、硬件/移动设备均未测。可复现：

```sh
node tools/celestial-tests/acen-i/rigil-i.probe.mjs
node tools/celestial-tests/acen-i/render.mjs terrace | ffmpeg -v error -i pipe:0 -frames:v 1 -f image2pipe -c:v mjpeg -q:v 3 pipe:1 > terrace.jpg
```

组件断言实际执行通过。覆盖路由及同系统非目标、球面接缝、坑底/坑边/喷出物存在、法线有限且归一、逆向光预设、指定半径、贴图色域与释放契约。Three 资源契约使用示例桩，没有驱动或浏览器参与。

| 原图 | 对照 | SHA-256 |
| --- | --- | --- |
| [atlas.jpg](evidence/atlas.jpg) | 全貌：矿质渐层、主坑与旧撞击痕 | `926f86db9d1c5953d4ea4df6f643d80698e6f33d63e72ae14044c9c480850b54` |
| [ejecta.jpg](evidence/ejecta.jpg) | 较高照度：辨认不对称的双翼扇 | `7b6b66e75c5cc5bf378863e84072c3db931aa2f11dd2bc078535120b2f69ca1d` |
| [terrace.jpg](evidence/terrace.jpg) | 内坑：硬阴影、阶地、暗底与小范围中央隆起 | `75ad579f8f9dc542d91af9f01e35828d81253ee30ab3315a65d8de6b3b11c5f8` |
| [raking-west.jpg](evidence/raking-west.jpg) | 模拟西侧掠射光：西侧坡面受光 | `f1a773b9f1e375fc7024440c22448fc3d5ce25a943e9cd99c823fc1f2e0fb755` |
| [raking-east.jpg](evidence/raking-east.jpg) | 同机位、模拟反向光：亮暗换边，浅色喷出物不发光 | `873df3f266113c59f5dbcbf073ee509f98e1a41190a98614f5c5733e33889942` |
| [rim.jpg](evidence/rim.jpg) | 侧向：坑缘移动到盘面边缘 | `fe6ad43483d73e1a6e00a76cb68fc7a86a95323e03996a16c899b9d5bc72e84f` |
| [antipode.jpg](evidence/antipode.jpg) | 背面：主要辨认旧撞击坑，不复制主坑 | `ff4083b1c6936790fe11a6f4362cea98846f5ea495d65a2bdf2747078eb53085` |
| [crescent.jpg](evidence/crescent.jpg) | 低照度：保留弧面辨识和明显明暗界线 | `ffea16778fc16743822d45da648980c631398006fa8d20c54ed05706ab39f2c2` |
