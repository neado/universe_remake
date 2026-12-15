# 水星近轨 · 卡洛里斯的明暗

太阳系 → 水星 → 进入近轨。第一视角左侧是相对亮、较平坦的熔岩填充区。盆地内的两处地标颜色相反：年轻的坎宁安（Cunningham）坑向外铺开浅色射纹，南面的 Atget 撞击坑露出暗色物质。其余为按视距衰减的多尺度侵蚀坑原。地形与反射率由程序重建，局部起伏、对比度和朝向为辨识度调整，不是地貌实测图、测高反演、精确星历或探测器照片。

- [NASA MESSENGER：盆地外缘约 1,550 km](https://science.nasa.gov/photojournal/the-great-caloris-basin-on-mercury/) 与 [MDIS 拼图中心 31.5°N、162.7°E](https://science.nasa.gov/photojournal/all-about-that-basin/)。按游戏水星半径将外径转为球面弦长。拼图中心和两处撞击坑的拍摄中心均为近似锚点。
- [Cunningham 的射纹和 38 km 尺度](https://science.nasa.gov/photojournal/come-closer-cunningham/) 与 [Atget 的暗坑底、低反照率抛射物和 100 km 尺度](https://science.nasa.gov/photojournal/another-look-at-atget/)。
- [MESSENGER 矿物配色合成](https://science.nasa.gov/photojournal/mercury-shows-its-true-colors/) 使用红外和可见光波段。虽然标题写着 True Colors，说明中明确是伪彩；[橙色盆地](https://science.nasa.gov/photojournal/caloris-basin-in-color/)也不是裸眼外观。本版保留明暗关系和低饱和灰褐色，不复制光谱增强色。

仅改变主图谱太阳系水星的正式近轨球面。星图远景、降落动画、地面、观测信标和其他天体保持原路径。原有光照、转速、尺寸、相机不改，不新增大气层、下载或逐帧 CPU 更新。仅在原生目录对象或当前有效地表记录返回时启用。

验证：`node tools/check-mercury-natural-stage.mjs` 覆盖近轨入口与机位、地表返航、同名目标隔离、预热与运行时缓存切换。离屏同机位对照只绘制游戏主星原生材质与几何，不包含背景、HUD 或星舰，不等同完整浏览器航程。
