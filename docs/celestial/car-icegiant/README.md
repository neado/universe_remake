# 湛蓝远轨：同机位的南极云环与盘缘变暗

既有 Explore 船底座星域虚构冰巨星 `car-icegiant`。普通 G（也可使用可见的天体导览按钮）→ 湛蓝远轨冰巨星 → 原生连续飞近；Esc 或“接管”恢复追尾驾驶。仅改现有定址的近飞呈现，不添加 Atlas 近轨或登陆入口。

[Webb/NIRCam 海王星近照](https://science.nasa.gov/asset/webb/neptune-close-up-nircam/) 显示南极附近连续的高纬云带；[旅行者 2 号可见光南极影像](https://www.jpl.nasa.gov/images/pia01995-neptunes-south-polar-region/) 显示独立亮云旁可能的云影。这是两个不同的观测，不把它们合成同一仿真。这里不使用原始照片作纹理，也不重建原始云高、组成、压力、风速、绝对反照率或某天的天气。南极偏心蓝罩、纹理、尺度与细环为视觉示意。

原生的对照在同一个星球、同一组天空、相机和日照上移除一个简化的掠角变暗因子。入射角项和晨昏线不变；视线乘数为 `max(cos e,0.075)^0.52`（移除时为 1）。这是有界的教学模型，不是辐射传输或针对海王星的实测拟合。[HST 暗涡论文](https://iopscience.iop.org/article/10.3847/1538-3881/aaa6d6) 的实际数据校正说明为何必须区分视角与局部亮斑，但没有采用该论文拟合系数。正常飞行和手动天象穿行不改；专门观测时不叠加通用冰屑、极光和第二风暴层。

测试：`node --test tools/celestial-tests/car-icegiant/*.mjs`；`npm run build:explore`。
