# ELYSANTHEM 造物与资产参考

## 风格与结构

- **造型约束**　优先连续双弧、流线曲面和可辨承力层；进出港、视野、支撑和能源模块先满足功能。重复构件服从尺度与功能节奏。三叶星核徽章控制尺寸与光量。可开启的门、停泊和通行空间同时核对碰撞、镜头与动画。
- **材质目标**　以项目 [elysanthem-palette](../../../../src/scene/elysanthem-palette.js) 和 [elysanthem-design](../../../../src/explore/elysanthem-design.js) 为各自运行入口，验证珠白层次、深色结构、暖金细边、青蓝导能和克制的舷窗。比较逆光、深色背景和靠近主星的曝光，核对透明排序、近裁剪、粗糙度和发光。色板只是起点，实际截图决定高光是否遮住曲面或标识。
- **制作顺序**　先做轮廓和功能分区，再测过门和对接间隙。围绕长宽厚、前后或内外环之间的间距调整视觉节奏，最后补接缝、内壁、灯光和动态装置。

## 尺度、LOD 和资源

- 目标环与资产识别以调用链为准。[ring-biosphere-layout](../../../../src/explore/ring-biosphere-layout.js) 的 `RING_BIOSPHERE_SPEC` 是母港生态的对应实现，宽 2,800 km、内径由内半径 1,390 场景单位给出，注释指定 10 km/单位。当前 [explore-scene](../../../../src/explore/explore-scene.js) 的母港说明为名义外径 28,000 km、宽 2,800 km。源文件还有较早 700 km 宽度注释或实现路径，按对象和调用点复核，比例勿套给双弧中转港或概念城。
- 远景保留轮廓与主光带，中景读出各区功能和环面关系，近景给通行、曲面材质和生态细节。LOD 切换需观察细节闪变、透明排序、帧峰和重复入港。用共享几何/材质、分区或实例化收敛重复构件；活跃更新重用临时向量和缓冲。明确缓存所有者、离场释放和重访复用策略。
- 生态内壁复验接缝、陆地高度和水域占用；同样保留航道净空。Blender 脚本入口包括 [星舰](../../../../tools/blender/build_starship_explorer.py) 和 [巨构](../../../../tools/blender/build_megastructures.py)，运行时核对资产 ID、节点、材质、实际加载位置与相应构建。

更早的三叶整舰、构件试验与环城样本见[探索舰](../../../../docs/art-direction/EXPLORER_STARSHIP.md)及[造型复盘](../../../../docs/art-direction/STARSHIP_AND_RING_RETROSPECTIVE.md)。
