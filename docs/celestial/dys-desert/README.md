# 焦土峡谷内行星 · 两股碎屑舌与旧台地

**仅限** `deep-approach:dys-desert`，虚构岩石行星。在 Explore 的戴森星系按 **G**，选择「焦土峡谷内行星」标题进入巡礼；不要选同一行的「驾驶穿行 · 沙海潮汐」。

1. 从全貌进入「俯视峡谷」，沿两股浅色舌体表面沟纹寻找堆积前缘。两股之间是一片旧的高地。
2. 在同一镜头依次选择「两股堆积」「撤去右股」「只看基底」。先看右侧底面露出，再看左股消失。两次操作都不应抹去中间台地或北壁的滑坡缺口。选择「相对厚度」，以全网格最厚处为 100%，对照剖面上的峰值。图上实线来自沿模型赤道穿过谷底的实际顶点高度，虚线是去掉两股堆积后的基底。
3. 切换「碎屑前缘」和「旧台地」低掠检查遮挡、沟纹和地形。再次选「两股堆积」恢复完整地形；可切换净画面，或继续巡礼。
4. Esc 或接管返回追尾，恢复实时日照。按 G 再次进入应回到动态巡礼、完整双舌和可见面板。手动「沙海潮汐」仍可用。

## 表现边界与数据来源

- [NASA · Viking 1 / Ophir Chasma](https://science.nasa.gov/photojournal/ophir-chasma/)：谷壁滑坡的纵沟，堆积可从谷内隆起之间通过。
- [NASA · Mars Odyssey / Capri Chasma](https://science.nasa.gov/photojournal/capri-chasma-landslides/)：放射状沟纹和舌状边缘。
- [NASA · Mars Odyssey / Eos Chasma](https://science.nasa.gov/photojournal/eos-chasma-landslides/)：谷壁释放区留下碗状缺口。

这里只借用上述火星影像记录的形貌，不使用照片作覆盖层。单一滑坡绕台地分流的双舌、台地和比例均属程序化模型，垂直起伏刻意夸大；切换是拆层对照，并非滑坡发生顺序、成因推定或水冰探测。固定斜光仅限巡礼，对比的高度、法线、遮挡及沉积色均来自三套三维半径场。退出时重新使用随公转更新的恒星方向，不沿用斜光阴影。在巡礼内暂时关闭自动沙幕；没有改动手动驾驶路线或其他行星。

## 开发验证

- `node --test tools/test-dys-desert.mjs`：唯一匹配、同系邻体、连续轨迹和安全余高、三态网格与光照释放。
- `npm run build:explore` 后打开 `dist/explore/atlas-explore.html?system=dyson-horizon`。另做延迟进入检查：先在星系全景按 T 两次到 50×，公转一段距离后再按一次暂停，再从 G 进入。对比中光照与机位不漂移，接管后应恢复当前星位日照。
