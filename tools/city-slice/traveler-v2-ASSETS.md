# 折潮门旅客第二版：角色资产来源

此版只替换城市出发试片的角色与步幅表现。相机、操作、脚底碰撞、闸门、环轨车与前厅归原系统。不包含候车 NPC、角色编辑器、联机或正式登舰设施。

## 造型依据

- [ELYSANTHEM 的弧面、留白与光](../../docs/art-direction/ELYSANTHEM_FORM_STUDY.md)：把珠白宽面、冷灰内侧与收尖的浅金细节转译为布料宽面、通风侧片和渐隐门襟；不用飞船外壳、甲板徽章或背负装备扮作衣服。
- [环内中央公共／能量建筑简报](../../docs/art-direction/model-sheets/world-cylinder-6000km/central-civic-energy-architecture-brief.md)：暖珠白与冷灰共享明暗层级，控制局部焦点。领、袖、鞋不设任何发光或外部纹理。

## 几何与许可

头、眼球、单侧手，以及从同一头皮提取的发片，源自 MakeHuman hm08 的 [base.obj 固定提交](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj)，原 blob `d26635e9326e3cca30778fd7b9c00062b03cce09`。该文件头和同提交的 [官方许可说明](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md)明确把基础网格发布为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。里头没有 MakeHuman 程序代码、第三方角色、纹理或整个身体网格。

游戏只加载头颈、眼球、手、发片的轻量拓扑。由已定位的脸／腕切口裁取，换算到米，Blender 局部简化（脸保留 53%、手保留 37%），在脸保留鼻、眼睑、耳和下颌结构；发片沿新发线从头皮几何偏置，量化到 1/8192 米。本地创建肤色分布、眼眉、服装和步行动作。所有几何同包，无网络资产请求。
