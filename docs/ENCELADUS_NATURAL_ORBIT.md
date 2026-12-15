# 土卫二近轨 · 南极冰羽

此处只改真太阳系土卫二的直接近轨和真土星近轨里已经存在的同一陪景。地面、着陆、太阳系总览、土星 E 环、土卫六和环影不变。

四条南极裂谷与冰喷口共用一套曲线，颜色来自重新渲染的水冰地表，裂谷和山脊使用同一太阳方向，不做独立霓虹发光层。较老撞击区与南极年轻断裂地形有区别。八个示意冰羽只有一个透明绘制批次（224 三角面、不写深度、受月体遮挡），逆光细粒明显，顺光很淡；它们在月体的几何本影里不自发光。低动态设置仅停新冰羽细纹，不影响摄像机、星球转动或其它月亮。

这是根据影像形态做的游戏渲染，不是观测日期、喷口真实经纬度、特定潮汐状态、整套冰粒轨迹或当前实时喷发；也不推断生命。盘面和喷口区域的尺度维持当前游戏相机规则，裂谷与冰羽内部比例是表现用。

- [NASA · Arabian Sulci（可见光下的南极裂谷）](https://science.nasa.gov/photojournal/arabian-sulci/)
- [NASA · 2014 卡西尼彩色拼图（表面与裸露冰的色差）](https://science.nasa.gov/photojournal/color-maps-of-enceladus-2014/)
- [NASA/JPL · PIA08385（冰喷口与南极断层来源）](https://www.jpl.nasa.gov/images/pia08385-enceladus-jet-sources/)
- [NASA · High-Phase Plumes（159° 逆光冰粒）](https://science.nasa.gov/photojournal/high-phase-plumes/)
- [NASA/JPL · 刀锋方向可使片状喷流看起来更像集中细束](https://www.jpl.nasa.gov/news/saturn-moons-activity-could-be-curtain-eruptions/)


## 冰面第二版

从南极喷口向外：硬冰谷底和带错阶的崖壁、局部粗冰块群，外围才逐渐被细霜回落层覆盖；中低纬的年轻冰原比老撞击区平顺，全球基调仍是近自然色的白色水冰。在高入射角，粗冰有局部低强度反光，反光不会出现在背光面。太阳照出潮汐长期拉扯下的横切褶皱、阶地和破裂冰块，不是机器绘制蓝线，也不是地球冰川、明水或实时潮汐求解。近飞用亚公里级纹理聚簇表达该结构，尺寸是可见性用的表现，不映射某处卡西尼图格或代替真实几十米级冰块分布。伴星远视不算近处冰块，仍只用已有的不透明盘面和一个冰羽批次。

- [NASA · Cairo Sulcus 的斜坡、刻纹和崩落冰块](https://science.nasa.gov/photojournal/perspective-view-of-cairo-sulcus-enceladus/)
- [NASA · Great Southern Land：断层谷底、崖面与喷口附近粗冰及可能的回落物](https://science.nasa.gov/photojournal/great-southern-land/)
- [NASA · Fresh Features：增强色下暴露冰与霜差异，非肉眼蓝线](https://science.nasa.gov/photojournal/fresh-features-on-enceladus-false-color/)
- [NASA · Enceladus In False Color：北部老撞击地貌与较年轻南部交界](https://science.nasa.gov/photojournal/enceladus-in-false-color/)
- [NASA/JPL · 潮汐应力与南极裂缝变形](https://www.jpl.nasa.gov/news/cassini-sees-saturn-stressing-out-enceladus/)

## 掠光与近距离稳定性

细霜以较宽的漫反射呈现，压实冰比粉霜暗、斜光下有克制的柔光；只有有日照的窄断壁加入一点冷调短程散射，不把整颗星球当透明冰球。反射与边缘散射是受卡西尼观察启发的美术近似，不代表测得的粗糙度、光谱或冰的真实透射率。南极断层壁和北部撞击坑使用不同的形态及条件，北部坑沿并不套一圈蓝边。

粗冰簇和细颗粒分别按落在一个屏幕像素里的纹理跨度衰减；轮廓低于分辨率时逐渐并入旧的霜/硬冰底色，不增加发光标记、表面动画、几何或大气壳，也不动原来的冰羽角度/阴影。此改动不等于已在所有移动设备验过帧率。

- [NASA · Cassini 的低相位全盘白冰照片](https://science.nasa.gov/photojournal/enceladus-at-low-phase/)
- [Li 等，Icarus：卡西尼不同相位角的土卫二可见光图像与测光研究](https://ps.phys.uh.edu/Publications/Li_Icarus_2023.pdf)

## 南极地貌与实际遮挡

近轨本体把南极约 55°S 的不规则陡坎、少数向外收拢的 Y 形断裂、主槽两侧不同的肩坡、崩落楔和较平的年轻冰原放入一张自适应实体网格，不是额外覆盖层。近处有真实几何深度；跨过旧球面轮廓的视线仍可被较高的陡坎挡住。四向局部地平坡度和邻面法线在开发烘焙时离线算好，用当前的太阳方向软合成地形阴影；不是全局自阴影，也没有光追、阴影图或每帧重新生成地形；浏览器不再现场求几何法线或采样地平线。远距土星伴星继续用上一轮轻球网格，北半球原有撞击地貌不置换。着陆、碰撞、物理尺度和冰羽效果不改。

本轮未导入 USGS 地形，几何是有观测依据的缩小范围演绎，不是真实坐标或某条沟的精确高度；暗部不代表液水，坡面光学仍只是游戏材质。局部坡肩量级按离屏可见性调节，不是实测公里数。可用 [USGS Cassini 全球 DEM 条目](https://astrogeology.usgs.gov/search/map/enceladus-cassini-global-dem-200m-schenk) 研究下一次实测裁切，并单独核对覆盖/尺寸、数据说明与资源预算。

重建量化表：`node tools/bake-enceladus-polar.mjs`；独立验证可加 `--check`。内嵌量化表约 62.4 KB（base64 前），进入相应近轨才解码，其他天体无需加载大图。

- [NASA · 南极边界上收拢的 Y 形裂区](https://science.nasa.gov/resource/enceladus-global-patterns-of-fracture-southern-polar-projection/)
- [NASA · Great Southern Land 的蜿蜒陡坎与阶地](https://science.nasa.gov/resource/great-southern-land/)
- [NASA · Cairo Sulcus 的 V 形主槽与高肩](https://science.nasa.gov/resource/perspective-view-of-cairo-sulcus-enceladus/)
- [NASA · 主沟的双脊和约一公里起伏的南极边缘](https://science.nasa.gov/photojournal/tiger-stripes-on-enceladus-fracture-zones-and-plumes-sources/)
