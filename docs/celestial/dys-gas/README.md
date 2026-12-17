# 赫利俄斯：一簇细尘，两种明暗

「戴森阵列」星系（dyson-horizon）→ 探索飞行 → G → 赫利俄斯带环巨星。选择天体本身，不是独立的「星环破晓」挑战。

1. 观察全环，再选「辐条特写」。镜头对准赤道半径 1.76 倍处。顺光时，细尘像一道横穿环纹的暗斑。
2. 「移除细尘」只消去粒子的消光与散射，窄缝、环纹和视点不变。「放回细尘」，再切换到「逆光」。同一位置变成亮斑。依次对照三种照明或只保留基础环面。
3. 「净画面」收起面板；用右下角按钮复原。「继续巡礼」恢复飞行。按 Esc 或「接管」退回追尾视角。再次进入默认保留细尘、顺光照明。

## 真实依据与虚构范围

- NASA / Cassini [PIA11144](https://science.nasa.gov/resource/tis-the-season-for-spokes/)：土星 B 环在低相位角下的暗辐条。
- NASA / Cassini [PIA10567](https://science.nasa.gov/resource/bright-spokes/)：151° 相位角下的亮辐条。细粒子偏向前方散射，在这种几何关系下有更多光散射到镜头。
- NASA / Hubble [Spokes Spotted in Saturn’s Rings](https://science.nasa.gov/asset/hubble/spokes-spotted-in-saturns-rings/)：斑块并不总是规则的径向直线。

- NASA [木星的带状云层与涡旋](https://science.nasa.gov/jupiter/jupiter-facts/)：用作云顶流线的外观类比。

赫利俄斯、云层、环带结构和尘斑皆为虚构。模型把观察者放在环面上方 18°，把光源定在 7° 高度，调整方位角让**尘斑中心**的相位角取 20°、90°、151°。相位角是从目标看向光源与观察者两条射线间的夹角，不能直接拿方位角之差代替。渲染按各点的真实观察方向计算明暗，并非用相位角给整张图调色。三次照明没有复刻同一组卡西尼帧；尘斑瞬时固定，曲线夸张以便比较，不反推真实光度、粒径、成分或起尘机制。

## 验证

- node --test tools/test-dys-gas.mjs
- npm run build:explore
- 通过以上玩家路径观察；只测试 deep-approach:dys-gas，另验同星系 dys-gas-moon 不显示辐条控件。
- 近距离对照时自动粒子层不覆盖环面，手动「星环破晓」保留。退出观测后恢复按当前主星方向计算的照明。
