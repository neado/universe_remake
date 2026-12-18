# 赤岩陨坑卫星：塌阶盆地和跨地貌射纹（复评候选）

在阿拉基斯星系打开目录，选择**赤岩陨坑卫星**。候选的默认飞行主景已是新鲜抛射地貌：先辨一座带暗底和偏心双峰的大盆地，沿倾塌一侧看不同宽度的台阶，再找越过老地形的长碎屑带。G 打开实景对照，定格巡飞机位并按「切换实景对照」看亮射纹消退；没有换整张球图，坑底几何、凹凸法线、摄影曝光和照明保持原样。G 关面板恢复默认而不撤掉地形，Esc 退出并可接管飞船。独立开发线接线由协调员决定，本分支不修改共享入口。

**实物与模型。** [NASA/LRO 的月球第谷坑影像和说明](https://science.nasa.gov/resource/tycho-crater-on-the-moon-labeled/)展示明亮抛射纹，并解释其经过长期暴露可暗化。这里不是月球或遥感测量数据：赤岩卫星、坑位、颜色和两种光学端元都属虚构；地层坍塌、侧向运移、中央隆起是地貌类比，不是该卫星已观测的形成史。亮度只是显示像素码值，绝不是物理反射率、年代或成分反演。

**改动范围。** 先前 103 个大小坑改为 15 处大小分级的撞击地貌，其中只有一个占主导；在球面上建偏心高地、三级断续塌阶、非对称坑缘与浅/暗两种物质。不可变径向位移与岩相离线量化一次；坡度由位移网格的真实法线决定。近处的粗糙度来自带 mipmap 的局部坡面扰动。两种端元共享网格和材质，仅写一个射纹系数；固定机位内不必每次垂直同步都重画相同内容，变化时仍通过游戏原生 WebGL 重画。正常飞行不跳绘。详见[对照图、录像、复现资料和实测局限](evidence/terraces-r2/README.md)。

**复现。** 从开发线 `dcb5dcc1a09c877e7a99dbc87c5e9c363a5ecdc26911e2c6ac5568464b6643c0` 建独立只用于重放的工作树，使用锁定依赖；未改时应能重建 Atlas `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625` / Explore `279046b5abddb0489e300e8238d56c9758e4293b5743b6db01aec3d48471fba5`。只从证据清单标记的源码提交覆盖本目标三个目录；不要用旧分支的共享树覆盖开发线。在独立旧开发版本副本中执行 `node tools/celestial-tests/arr-moon/review-wiring.mjs`，它为原有已接线项添加 `defaultOnEntry`，并仅对本目标接入后半段跟随盆地的飞行机位。前 32% 原路线逐机位保留，作为旧/新同镜头比较。制作分支未提交此共享改动。运行 `node build-html.mjs && node tools/build-explore.mjs`。把两件产物按新版清单给出的相对文件名放回本地清单旁，再跑 `node tools/celestial-native-proof.mjs docs/celestial/arr-moon/evidence/terraces-r2/native-proof.json`。协调员独立复放前不是正式验收。

---

## 历史：第一版记录（不是本次返工结果）

# 赤岩陨坑卫星：同一座坑，射纹为何消退？
**飞行主景候选。** 在阿拉基斯星系以 G 目录选择赤岩陨坑卫星，再按 G 打开实景。拖动巡飞机位，观察坑缘的立体遮挡；切换对照只改变表面抛射物的反照对比，不移动坑、不改相机、太阳或曝光。G 关闭再打开恢复新鲜端元；Esc 接管飞船。这里的“新鲜/成熟”是同一地貌的两个模拟端元，不是玩家真的让天体加速老化。

观测依据：月球的[第谷坑射纹](https://science.nasa.gov/resource/tycho-crater-on-the-moon-labeled/)由亮物质形成，并在长期暴露中变暗；[NASA 对撞击坑的说明](https://science.nasa.gov/moon/lunar-craters/)将射纹与落回月表的抛射物联系起来。游戏中赤岩卫星是虚构世界，不是月球测绘数据。模型在球面上以弦长计算 103 个非轴对称坑的盆底、破碎凸缘、部分中央峰和沿方位伸展的羽状浅色纹；噪声调制表岩屑，固定光向取自实际游戏恒星。坑的大小、射纹密度、颜色与两个反照对比系数皆为造型参数；不是物质丰度、年龄反演或真实天体观察。

共享接线交协调方采用，不直接修改公用分支。重放：主要候选分支包含新版的集成底版；另备以原认领为唯一父提交的 target-only 移植提交。不要选用早期中间提交。两者的原生重放都先在临时目录检出开发线 29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb，再从候选源码提交覆盖仅本目标的 src、tools、docs 专属子目录；安装锁定依赖，执行 `node tools/celestial-tests/arr-moon/wire-local.mjs`（校验开发基线 29821064 上两份文件的字节 SHA 后才建议局部接线）；`node build-html.mjs && node tools/build-explore.mjs`。将 Atlas 和 Explore 生成品按 native-proof.json 的 products 路径复制到 evidence/native/products 下，运行原版清单脚本。对象回归：`node --test tools/celestial-tests/arr-moon/native.test.mjs`。原生路线重放：用 Playwright Core 与 Sparticuz Chromium 131、中文字体，设 ATLAS_BROWSER_DEPS 为独立依赖目录父级，然后 `node tools/celestial-tests/arr-moon/probe.mjs . /tmp/arr-moon-raw`。只测试了桌面 SwiftShader；非真机 GPU 或触控。协调员需要先独立核对同一冻结构建和接线，方能验收。
