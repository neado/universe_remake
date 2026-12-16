# 蟹状星云 M1：同一遗迹的观测对照

太阳系外的蟹状星云是 1054 年所记超新星爆发的遗迹，约 6,500 光年外。外围的丝束是发射线和尘埃所显出的抛射物；中央脉冲星及其风让高能粒子发出同步辐射。观察目标是区分「壳层的细丝」「内云的连续辐射」与「中央点源」，不把颜色当成可见真色，也不把不同仪器的图拼成一张光谱图。

- [NASA / 哈勃 M1 光学观测](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/)：丝束中的发射结构、1054 年的记录和中央脉冲星。不同哈勃合成图对各元素的着色不一定相同。
- [NASA / 韦布 NIRCam 与 MIRI 分量图](https://science.nasa.gov/asset/webb/crab-nebula-deconstructed/)：外层尘丝与较连续的同步辐射分开呈现；其 [2023 年合成图](https://science.nasa.gov/asset/webb/crab-nebula-nircam-and-miri-image/)的红橙色主要用来追踪双电离硫，而不是本游戏里的氢发射示意。
- [NASA 钱德拉天文台 M1 观测](https://chandra.harvard.edu/press/crabfact.html)：X 射线下可辨认中央源、内环与喷流；本项目不把模拟投影的环倾角、尺寸、丝束坐标或游戏内的数秒演化当成天文测量。

## 三个可玩入口

1. **深空探索 → 舰桥设置 → 深空观测 → M1。** 默认合成画面保留。在「观测信号」选择氢丝、氧丝或脉冲星风。望远镜的诊断分量调用与近轨、深潜相同的程序信号，使用固定天球投影，不推进时间。回到「默认合成」复用原材质；切换目标或退出会释放临时材质和噪声纹理。
2. **主星图 → 奇观 → M1 → 近轨。** 合成、氢、氧、脉冲星风四档可点或用 F 切换；V 变换观察视角。
3. **星云深潜。** 可从近轨的「星云深潜」进入，也可从主入口的追光航线进入。观察信号在近轨与深潜间随选择继承。领航穿过三处采样区后，演化滑杆允许复看爆发、抛射与风区扩张。回放、飞行路线和采样奖励皆为游戏演示。

验收脚本：`node tools/check-crab-telescope.mjs`、`node tools/check-remnant-flight.mjs`、`node tools/check-wonder-expedition.mjs`。支持浏览器的范围需另走真入口复测。狭屏模拟不是实机验证。
