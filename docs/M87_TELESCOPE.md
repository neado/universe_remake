# 望远镜：室女座巨椭圆星系 M87 与类星体 3C 273

基线 `30d85ab1` 上，`obs-m87` 和 `obs-3c273` 共用 `scope-3`。除了尺寸和背景，两者都有相同的十字星芒和蓝色锥形喷流。M87 的宿主星系没有显示出来。

仅将 M87 分到 `scope-13`：近圆的暖黄色星光包围致密的星系核，散布点状球状星团，一侧有带亮结的窄蓝色喷流。星团根据像素覆盖范围平滑退隐，无外部贴图和逐帧随机数。3C 273 保留原来的类星体核心、星芒和喷流；不改两者的编号、朝向、视尺寸、相机或操作。

## 图像依据

- [NASA / ESA 哈勃 ACS 影像](https://science.nasa.gov/asset/hubble/hubble-acs-image-of-elliptical-galaxy-m87/)显示 M87 平滑的黄色老年恒星群、球状星团及蓝色喷流。[哈勃喷流观测](https://science.nasa.gov/asset/hubble/galaxy-m87-jet-annotated/)给出的约 5,000 光年指可见光部分。
- [3C 273 的哈勃对照](https://science.nasa.gov/image-detail/amf-63ebbcaa-6762-47b7-90e2-65142c00d28b/)显示类星体眩光对宿主的遮蔽。这里对比的是两种天体的**光学形态**，不是[事件视界望远镜拍摄的黑洞阴影](https://science.nasa.gov/universe/black-holes/black-hole-image-makes-history-nasa-telescopes-coordinated-observations/)。亮度、色彩、方位、星团与喷流亮结位置均为示意，不作实际测光、天球位置或尺寸换算。

## 复核

1. `node tools/check-m87-telescope.mjs` 检查目录分离和材质接口，不启动 WebGL。
2. `node tools/build-explore.mjs` 后打开 `dist/explore/atlas-explore.html?system=arrakis-dune`。舰桥设置 → 深空观测 → 依次选 3C 273、M87。用 U 隐藏和恢复界面，Esc 退出，重入 M87。

在隔离无头 Edge 159（D3D11，1200 × 820）中完成上述实测。前后使用相同的镜头时间步；过渡帧约 40°，稳定帧约 15°。重入后仍能选中 M87，退出后目标清空，页面和着色器均未报错。

另将原生 `#setupDeepUniverse` 天球层置于相同的 ACES、曝光 1、半分辨率 Bloom 和 OutputPass 下对照。按各自投影半径归一化，在 88 × 88 采样网格的圆内比较屏幕亮度：

- M87 与 3C 273 的亮度相关系数在 40°、15° 分别从 0.99890、0.99966 降至 0.66625、0.66625。15° 下，M87 半径 25% 至 60% 环带的亮度中位数从 0.07 升至 61.60（满值 255），高于 220 的亮像素从 2,170 减至 481。这里只度量辨识度和明暗分布，不是天文测量。
- 两个视场的变化均在 M87 投影圆内。其他 13 个目标的 15° 全帧 RGBA 以及 3C 273 的 40° 帧逐像素相同。此结论只针对天球层，含动态背景的实际页面不逐像素相同。未验收移动端或帧率。
