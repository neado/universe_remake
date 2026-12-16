# Swan I · 双站视差

**精确入口**：主星图 → G 系外 → 天鹅座密近吸积双星（`cygnus-binary`）→ G 系内 → Swan I（`cygc-i`，母星 `cygnus-c`）→ 近轨 → Swan I · 双站视差。独立探索版没有认定为同一对象的入口，本次不改造着陆或主星/卫星造型。关闭或 Esc 恢复焦点，X 返回；重开重新标定。

两站光轴平行、同时观测，摄影视场的背景星固定。站间基线 B 在 `0–4800 km` 中可调。两镜头位置 x 分别为 `−B/2`、`+B/2`。对给定天体轴向深度 z 和横向位置 X，中心方位为 `atan2(X−x,z)`，球体角半径为 `asin(R/hypot(X−x,z))`。Swan I 的 X 由中点方位输入决定。母星视场内也有非零视差，不能当无限远固定背景。盘内、切缘与分离按同一垂直平面圆盘边界比较，仅演示遮掩；不算真实曝光、光变、阴影或轨道动力学。3.8 万 / 25.5 万 km 及 650 / 8100 km 是实验设定，8100 km 沿用游戏目录中的虚构母星半径；不是天体测量或场景单位比例。

- [NASA 新视野号观测](https://www.nasa.gov/solar-system/nasas-new-horizons-conducts-the-first-interstellar-parallax-experiment/)：将飞船在 2020 年 4 月 22–23 日拍摄的 Proxima Centauri、Wolf 359 与地面视角比较，实际显示相对背景星视位置不同。
- [NASA/JPL 好奇号的火星卫星视大小比较](https://www.jpl.nasa.gov/images/pia17351-illustration-comparing-apparent-sizes-of-moons/)：Mastcam 拍摄的火卫一和火卫二为实际观测，拼图里的地球月亮不是同一当地拍摄；两颗卫星不因成像位置接近而具有相同视大小。

定向测试：`node tools/celestial-tests/cygc-i/check.mjs`。发布前仍应使用冻结 HTML 拍摄并验证原生近轨入口，独立的组件截帧不能替代它。
