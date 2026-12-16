# 近轨地貌对照：亮环是不是坑缘？

在主星图按 `2` 进入太阳系，再按 `G` 选天卫二。先在日照下找到 Wunda 的亮环。切换**左照**与**右照**，沿两侧明暗翻转的陡坡找出撞击坑外缘。切到**反照率**：那条亮环位于坑缘之内。亮度差异和地势高低不是一回事。亮环的成分、起源在这里不作判定。

## 哪些是观察，哪些是推演

- **日照**保留原有光源、颜色和地形。**左照、右照**把地表当作同一种灰色材料，仅用原有凹凸法线生成两幅地形晕渲图。光从屏幕左、右方向投影到局部切平面，与切平面约成 17°。这是人为选择的低角度诊断光，不是两次真实日照，也不计算山体投影。
- **反照率**去除光照项，以着色器中的材质反射颜色示意明暗差异。后处理、色调映射和轮廓柔化仍在；亮度不能用来反推实际反照率。这三种分析图可显示夜侧，不代表表面发光，没用红外或紫外数据冒充实拍。
- 从[卡西尼正看土卫四](https://www.jpl.nasa.gov/images/pia17166-dione-face-on/)和[低太阳高度下的山脊](https://www.jpl.nasa.gov/images/pia08856-shadows-on-ice/)可以看出，真实的光照几何会影响辨识地形与亮度。此处用拆分变量的模拟来说明这一现象，并非在还原两张照片的相位角。
- 同一颗卫星可反复切换，按 `U` 隐藏或恢复界面，按 `V` 变更飞行视角。离开近轨或更换目标时回到日照，不向存档写入观测结果，不改动母星光照。主星图中直接选中的专属球体才有对照工具，程序天体同名不触发。

## 观察路线

| 目标 | 用两种视图核对 | 形态依据 |
|---|---|---|
| 土卫四 | 亮冰是否只出现在成组断谷的一侧？ | [卡西尼峡谷](https://www.jpl.nasa.gov/images/pia18327-chasms-on-dione/) |
| 土卫五 | 辨认 Inktomi 坑缘、中央峰与覆盖旧坑的放射状溅射物。 | [亮射纹](https://science.nasa.gov/photojournal/bright-rays/)与[低角度光下的崎岖地貌](https://science.nasa.gov/photojournal/rheas-roughness/) |
| 天卫一 | 断谷交叉处是连通的平底，还是又出现一道横墙？ | [旅行者 2 号交叉断谷](https://science.nasa.gov/photojournal/ariels-transecting-valleys/) |
| 天卫二 | 比较 Wunda 环形亮斑和坑壁所在位置。 | [旅行者 2 号最近观测](https://science.nasa.gov/photojournal/umbriel-at-closest-approach/) |
| 天卫三 | 沿旧坑寻找被后期断谷切断的坑沿。 | [断裂与旧坑](https://www.jpl.nasa.gov/images/pia00039-titania-highest-resolution-voyager-picture/) |
| 天卫四 | 反转照明，区分中央峰朝向和坑底暗斑。 | [中央峰与暗色坑底](https://www.jpl.nasa.gov/images/pia00034-oberon-at-voyager-closest-approach/) |
| 天卫五 | 沿折纹转向观察沟脊，下看断崖。 | [折纹与条带](https://www.jpl.nasa.gov/images/pia00038-miranda-chevron-grooves/) |
| 火卫一、火卫二、海卫二 | 使用相同工具。火星两颗卫星的坑形与海卫二推演的冰斑、坑位不能当作实测地形。 | [火卫一与二](MARTIAN_MOONS.md)、[海卫二](NEREID_NATURAL_ORBIT.md) |

## 复核范围

1. `node tools/check-ice-observation.mjs`：用真实近轨构造器和最小模拟 DOM 验证十颗卫星的初始状态、切换、误匹配、跨目标恢复、界面移除与陈旧输入隔离。分别运行原有 `check-{dione,rhea,miranda,ariel-umbriel,titania-oberon}-natural-stage.mjs` 复查地标、预热与释放。
2. 定机位对照：以 `a5ac304` 为基线，在单独的 Chromium/SwiftShader 环境用正式 `createOrbitStage` 生成球体，仅渲染主网格；第一视角 FOV 74°、俯仰 −0.39 rad、800×500 和 390×844、DPR 1、ACES、曝光 1。土卫四、土卫五和五颗天王星大卫星共十四对日照帧，RGB 逐像素相同。左、右照和反照率均产生可见差异，切回日照恢复一致；每次仍为一次主网格绘制、10,384 个三角形，切换不增加着色程序。此结论不涵盖其他三颗卫星、整幅场景耗时或硬件帧率。
3. 独立的主图谱离线构建，按上述入口进入天卫二，切换四种观察方式和 `U`，再切至竖屏触控、跳转土卫四、按 `X` 退出。不以模拟触控代替手机实机验收。
