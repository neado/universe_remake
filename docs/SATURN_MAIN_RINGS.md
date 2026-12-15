# 土星正式场景 · 向阳与背阳环面

太阳系星图、土星近轨与土星作为卫星母星的视角使用同一套环半径与光学剖面。
D/C 薄环在 B 主环内侧，B/A 之间是清楚的卡西尼缝，A 环有恩克、凯勒缝；F 环保留一线细亮边。近轨反面不会只把整圈一起调暗：高密度 B 环遮住更多透射光，相较之下薄 C 环、部分 A 环更亮。环投到云顶的阴影也沿用这一剖面；视角未分辨的窄缝淡出，避免伪造可见刻线或掉帧闪烁。

环半径参照 NASA/JPL，光学厚度、颜色、F 环丝宽、相位响应与对比度是适合游戏的近似。不是原始影像、某一时刻的卫星观测，也不声称在所有角度坡度相同。共享太阳方向驱动表现；预览只是选定的示范角度。沿用原土星云层、独立掩星演示与其他天体，不调整导航和日期。

## 远景窄环与掠角采样

- 正式环面和云顶环影使用同一个径向滤波函数。两侧用相同宽度的平滑阶跃相减，即使过渡区重叠，窄环和窄缝的峰值也会自然下降，无需再乘一次衰减。这里保持的是单个环带或缝隙在裁切前的径向覆盖积分，不代表屏幕亮度恒定。
- 首屏「星环之海」保留独立设计的半径和层次，只复用上述滤波函数。环粒纹理按各自频率和像素的径向覆盖宽度分别降低对比度，减少掠角时的点阵纹；不增加纹理采样或改变几何。
- 回归：`node tools/check-saturn-main-rings.mjs` 检查 6 个环带、2 条窄缝在 25–4800 km/像素的 8 档尺度下的峰值和覆盖积分，并检查非土星路径。用 `node tools/check-light-chase.mjs` 复核引导流程。实机对照从首屏点「飞向环面」，观察 58% 镜位右上方亮带，再从太阳系星图选中土星，确认细外环和暗缝没有变成实心宽线。
- 对照基线 `407e0e5`：Edge / WebGL 2 实测离线、HTTP、390×844 触屏模拟及近轨切换。独立 GPU 采样把首屏冰环密度与原始精细剖面的 64 点像素均值比较，径向像素宽度从 0.001 到 0.128 个土星半径，8 档各 4096 点，合计均方根误差从 0.0512 降至 0.0368。此项只评估采样误差，不是整图画质或帧率评分。

## 参考资料

- [NASA Saturnian Rings Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html)
- [JPL Cassini arrival guide, rings table](https://www.jpl.nasa.gov/news/press_kits/cassini-arrival.pdf#page=10)
- [NASA/Cassini: A Full Sweep of Saturn’s Rings](https://science.nasa.gov/photojournal/a-full-sweep-of-saturns-rings/)
- [NASA/Cassini: Colorful Threads and Shadows](https://science.nasa.gov/resource/colorful-threads-and-shadows/)
