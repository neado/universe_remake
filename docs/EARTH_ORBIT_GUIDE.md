# 地球近轨：在同一机位对比海陆、云场和大气边缘

太阳系星图（数字键 2）→ G → 地球。原有 Q「地球双弧深空观测阵」属于 **ELYSANTHEM 科幻轨道站**，不作为地球观测证据。模型不加载 NASA 图片、气象服务或额外贴图。

- **原景**：保留既有光照、云壳、大气与科幻轨道站。
- **海陆**：保留同一球体与机位，拆掉云、云影和大气，查看模型材质的海陆底色与极区亮部。不是反射率反演、地理配准底图或街道数据。
- **云场**：从同一模型提取已存在的云场，明亮处代表程序模型中较多的云，不给真实云量、云顶高度、温度或天气预报。
- **大气边缘**：压暗模型地表，仅把原有的大气散射壳突显出来；观察视线靠近地平线时蓝边较显眼。模型蓝边宽度不用于量大气厚度，不显示垂直温度或成分。

对照不转动镜头、不改变轨道、灯光、成员天体或虚构站。离开或切换回「原景」恢复原显示状态。窄屏可先收起任务卡片。

## 观测依据

- [NASA MODIS / Blue Marble 总览](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-2181/)：地表、海洋、海冰和云来自不同观测；云景本身也是合成结果，而非同一时刻全球照片。
- [NASA MOD09 地表反射率产品](https://modis.gsfc.nasa.gov/data/dataprod/mod09.php)：真实遥感产品单独处理大气、云与云影。游戏的拆层只帮助辨认画面贡献，不是对原始辐亮度做校正。
- [NASA ISS / Sunrise from the Station](https://science.nasa.gov/earth/earth-observatory/sunrise-from-the-station-152259/)与 [NASA 大气边缘散射说明](https://science.nasa.gov/mission/webb/science-overview/science-explainers/what-would-earths-atmosphere-look-like-from-the-james-webb-space-telescope/)：靠近切线方向可见很薄的散射层。地球可见光薄边有观测基础；程序化的显示厚度与色彩只做示意。

## 验证

`node tools/check-earth-orbit-guide.mjs` 验证真实地球近轨构造、海陆／云场／边缘的单球控制、太阳光和机位不变、科幻站独立、控件销毁与旧点击隔离。星图、下降窗口和其他星球不会装入这套控件。
