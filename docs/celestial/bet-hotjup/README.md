# 赤焰热木星 · 背星风逸散包层
**飞行主景，非仪器**。从参宿四星系目录选中赤焰热木星，按 G，点击「切换实景对照」：下风端从 1.8 个模型行星半径延展至 5.4 个；向阳端、行星云层和母星不切换。沿新的背星风侧翼航线从昼面低掠至高纬，视线始终不随模型切换而变。在同一巡飞刻度观察视差和星球背面的遮挡。G 重开复位；Esc 返回驾驶。颜色用于标出模拟气体，不是望远镜拍摄的光谱。

* **实测类比**：[Keck 的 WASP-69b 观测说明](https://keckobservatory.org/wasp-69b/)和 [NASA 概述](https://science.nasa.gov/universe/exoplanets/discovery-alert-a-planet-with-a-tail/)描述了对另一颗近星气巨星的氦吸收测量及对拖尾逃逸气体的解释，并非本游戏天体的观测。
* **推演和简化**：采用随母星方向定向的双层三维网格。迎风侧为球冠，过晨昏圈后逐渐收束，轴线偏折；位置、经度、间歇条纹和掠视角决定气体密度示意色。远端拉长同时改变尾部位置与投影，球冠不动。没有解恒星风流体方程，不用渲染像素反推质量损失率。
* **虚构**：游戏中的这颗热木星、半径、逸散长度、颜色、气体纹理与运动轨迹均属场景设计。显示的是两种模型长度，不是模拟时间序列中的一次真实爆发。
* **接线范围**：所有提交的源码只属于本物件。共享控制表、巡飞路线及定格回调由协调员采用。候选分支从原认领提交 2e547cb0 分出。独立复验者以最新验证过的游戏基线 29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb 创建临时工作树；从候选源码提交仅覆盖本目标的 src、tools 和 docs 三个专属子目录，再运行以下命令；三个共享文件的前置内容哈希必须符合基线，否则停止并重新审查。共享建议接线未替换旧仪器或公共行星材质。

```sh
npm ci
node --test tools/celestial-tests/bet-hotjup/native.test.mjs
node tools/celestial-tests/bet-hotjup/wire-local.mjs .
node build.mjs && node build-html.mjs && node tools/build-explore.mjs
# ATLAS_BROWSER_DEPS 指到已安装 playwright-core 与 @sparticuz/chromium 的项目；建议独立浏览器和字体缓存。
node tools/celestial-tests/bet-hotjup/probe.mjs . /tmp/bet-hotjup-trial
python tools/celestial-tests/bet-hotjup/measure.py /tmp/bet-hotjup-trial/bet-hotjup
```

见 [原生游戏证据](evidence/native/README.md)。
