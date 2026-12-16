# 五重星系定位与半人马座 A 红外对照

探索离线入口 → 舰桥设置「深空观测」→ 斯蒂芬五重星系 / 半人马座 A。新控件只在这两个望远镜目标内出现，离开或切换目标即恢复初始模式。未改动天球位置、望远镜焦距及其他目标的材质。

## 斯蒂芬五重星系：五个投影成员，不是五个碰撞成员

用「辨认成员和冲击脊」在原画面直接定位：

- 左侧 NGC 7320 是约 4,000 万光年外的前景星系；另四个约 2.9 亿光年外。画面不把前景星系连到冲击区。
- 下方近圆亮核为 NGC 7317；中央靠得很近的两个亮核分别是右下 NGC 7318A 与左上 NGC 7318B。后者进到星系群内的气体，产生大尺度冲击。
- 上方 NGC 7319 含活跃星系核。它与中央星系对之间是延展冲击脊，韦布观测到受激发的分子氢。暖色标记不代表冲击范围。

相对辨认依据 [NASA Webb NIRCam/MIRI 合成图](https://science.nasa.gov/asset/webb/stephans-quintet-nircam-and-miri-composite-image/)、[ESA Webb MIRI 图及画面方位](https://esawebb.org/images/potm2207a/)、[JWST ERO 论文第 3.2 节](https://doi.org/10.3847/2041-8213/ac8a4e)与 [Hα 光谱论文的图 1](https://academic.oup.com/mnras/article/442/1/495/1240521)。标记与自身程序画面的发光中心共用坐标，不是精密天球定位、测绘或测光。

## 半人马座 A：可见光暗尘带与中红外亮尘盘

点击「MIRI 中红外对照」，从暗尘带切到同一视角的红外假色图。在暗带原位辨认扭曲尘盘的两条亮折线、斜端和核心附近淡淡的 S 形尘丝。再次点击恢复原有可见光。两个模式共用程序盘面和扭曲坐标，不把可见光简单反色，也不把红外尘丝误标为 X 射线或射电喷流。

依据 [ESA/ESO 可见光与 Webb 并列图](https://www.esa.int/media/centaurus-a-ground-based-context)和 [NASA Webb MIRI 图](https://science.nasa.gov/asset/webb/centaurus-a-miri-image/)（F560W、F770W、F1000W）。程序假色并不对应各滤镜的独立响应；像素颜色、强度、角尺度与尘团细节不能当作实测量。

## 工程检查

- `node tools/check-cena-telescope.mjs` 校验目录、内部着色器分流和缺省模式。
- `node tools/check-quintet-cena-observation.mjs` 校验六个标记位置与着色器中心共用、切换后的说明、键盘守卫、目标切换、退出及失效控件无法再次修改材质。
- 两目标各用自己的望远镜网格和 uniform。切换无需外部贴图、着色器重新编译或新增 WebGL 上下文。
- 用独立 Chromium/SwiftShader 望远镜验证：斯蒂芬五重星系在横、竖两种视口，半人马座 A 在横、竖视口的 15° 及横屏 24°、40°，缺省模式均与原图逐像素一致。选中后，标记产生的直接像素差只落在对应中心附近；红外层中暗带转为该区域的亮纹。仍是一次主体绘制，模式切换不增加着色程序。各八幅实际渲染截图不等同于游戏整场景帧率，也不代表手机真机验证。
