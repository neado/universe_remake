# 帝国巡礼长尾彗星 · Explore 原生巡礼

**身份与路径。** `imp-comet` 是帝国核心（`imperial-core`）原版 Explore 目录已有的虚构天然彗星。原生路径是「全星系天体导览 → 帝国巡礼长尾彗星 → 电影巡礼」，不是 Atlas 近轨入口。接管按钮或 Esc 调用原版电影巡礼退出，再回追尾驾驶。只在这个精确目标上显示尾迹观测；不替换其他彗星，也不改星舰。

**观测与模型。** [NASA/ESA SOHO 对 NEOWISE 的观测](https://science.nasa.gov/svs/nasa-missions-spot-comet-neowise/) 和 [地面双尾影像](https://science.nasa.gov/image-article/apod-2020-july-22-the-structured-tails-of-comet-neowise/) 记录较宽的尘尾和更细的离子尾。[ESA Rosetta NAVCAM](https://www.esa.int/ESA_Multimedia/Images/2016/07/Comet_on_6_August_2016_NavCam) 与 [ESA Rosetta OSIRIS/NAVCAM 活动图](https://www.esa.int/ESA_Multimedia/Images/2016/09/Guide_to_comet_activity) 记录另一个真实对象 67P 的不规则彗核和活动；并未用任何上述图像作纹理。可供观察的是：尘尾随保留公转运动的粒子自然展宽、弯曲；离子尾主轴更贴近背星轴；两者近彗核后融入彗发。具体弧线、纤丝、彗核尺度、近源喷流位置、明度、颜色和活动时序为程序示意，不是磁场/粒径/物性反演，也不是 67P 和 NEOWISE 的合成照片。近摄时降低就近尾迹的模拟曝光，以免炽亮的层叠尾迹盖过彗核。尾长度与彗核的比例为可读性压缩。

**同一场景。** 镜头按钮在同一可移动天体的巡礼轨迹上暂停，尾迹按钮只改变同一 3D 对象的可见层，彗核/喷流仍保留。继续播放恢复实际飞行。尘尾不是绕初始方向平移的第二个圆锥，离子尾主轴随目录公转实时背星。生产 Explore 的常用 G2V 核心与其他天体共用底层场景，未把实测资料写入游戏位置或单位。

验证：`node --test tools/celestial-tests/imp-comet/*.mjs`；`npm run build:explore`。
