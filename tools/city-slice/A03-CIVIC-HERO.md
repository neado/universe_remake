# A03 旅客 / 原生拍摄试片
人物与折潮门共用 CC0 MakeHuman hm08 派生底网和原创服饰。许可、固定源版本和轮廓细节见 [旅客来源](traveler-v2-ASSETS.md)。
一体哑光石英织物、几何接缝不发光，单侧分金发耳畔收束并留下后侧发束分离。保留已验证的悬行位与单手握点；A03 履历中不用悬行板。

## 接入与试片
- `hero-native.mjs` 是可选拍摄呈现，保留原生站台、桥、列车和碰撞。与走路相同的实际距离驱动步相，手不贴道具，脚踏地，站住再轻转头。它不接管角色输入，不读存档。
- 在干净、隔离的源码副本中，使用 `git apply tools/city-slice/hero-a03-wiring.patch`（匹配基础 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3` 的 A03 文件）。该挂接的可选参数默认无效。它没有写入 `explore-app`、正式路由、母港飞行或共享预览，无须把 patch 放进全局版本即可试拍。
- `node --test tools/city-slice/traveler.test.mjs tools/city-slice/hero-native.probe.mjs` · `node tools/city-slice/build-hero-a03.mjs` · `node tools/city-slice/check-hero-a03-html.mjs`。
- 单文件打开即可。按 E 跟站台引导，抵达后呼叫、过桥、临门登车；靠泊后按 E 下车，Q 返回舰门。V 在本人第一人称和带角色的跟拍间切换，C 为近脸角度，拖动看窗。原生状态在登车时切换为独立车厢，角色在车厢里多走一步；不存在从站台连续跨过门槛的几何路径。独立页没有完整外部环面背景，不是成片。
- 原生路径/实文件键鼠已用同源渲染替身验证，不替代 WebGL 设备帧率或移动端触控验收。证据图为实际原生房间、模型和相机的离线渲染（静帧、光照近似），不是合成的概念画或已在浏览器抓屏。

## 编辑与复拍
`mkdir -p out`，`node tools/city-slice/bake-hero-a03.mjs out`；`blender -b -P tools/city-slice/bake-hero-blender.py -- "$PWD/out" model` 输出可编辑 Blender 和静态 GLB。桌面 Blender 用时间轴标记切到脚步、接驳桥及车厢停步；衣袖与裤腿用骨段运算生成的顶点关键形态（不是新的通用骨骼），不依赖装演示插件。GLB 为静态交换版本，不含走路；角色适配器的主源始终是 Three.js 同一个程序演员。Blender 可按 `-- "$PWD/out" actors a03-follow a03-link a03-glance a03-cabin-step a03-cabin-window` 重渲原生镜头。字幕、音轨和叙事成片不在本稿。
