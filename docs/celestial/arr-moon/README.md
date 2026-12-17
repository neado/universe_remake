# 赤岩陨坑卫星：同一座坑，射纹为何消退？
**飞行主景候选。** 在阿拉基斯星系以 G 目录选择赤岩陨坑卫星，再按 G 打开实景。拖动巡飞机位，观察坑缘的立体遮挡；切换对照只改变表面抛射物的反照对比，不移动坑、不改相机、太阳或曝光。G 关闭再打开恢复新鲜端元；Esc 接管飞船。这里的“新鲜/成熟”是同一地貌的两个模拟端元，不是玩家真的让天体加速老化。

观测依据：月球的[第谷坑射纹](https://science.nasa.gov/resource/tycho-crater-on-the-moon-labeled/)由亮物质形成，并在长期暴露中变暗；[NASA 对撞击坑的说明](https://science.nasa.gov/moon/lunar-craters/)将射纹与落回月表的抛射物联系起来。游戏中赤岩卫星是虚构世界，不是月球测绘数据。模型在球面上以弦长计算 103 个非轴对称坑的盆底、破碎凸缘、部分中央峰和沿方位伸展的羽状浅色纹；噪声调制表岩屑，固定光向取自实际游戏恒星。坑的大小、射纹密度、颜色与两个反照对比系数皆为造型参数；不是物质丰度、年龄反演或真实天体观察。

共享接线交协调方采用，不直接修改公用分支。重放：候选树以原认领 2e547cb0 为底，以免混入其他天体。重放时先在临时目录检出开发线 29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb，再从候选源码提交覆盖仅本目标的 src、tools、docs 专属子目录；安装锁定依赖，执行 `node tools/celestial-tests/arr-moon/wire-local.mjs`（校验开发基线 29821064 上两份文件的字节 SHA 后才建议局部接线）；`node build-html.mjs && node tools/build-explore.mjs`。将 Atlas 和 Explore 生成品按 native-proof.json 的 products 路径复制到 evidence/native/products 下，运行原版清单脚本。对象回归：`node --test tools/celestial-tests/arr-moon/native.test.mjs`。原生路线重放：用 Playwright Core 与 Sparticuz Chromium 131、中文字体，设 ATLAS_BROWSER_DEPS 为独立依赖目录父级，然后 `node tools/celestial-tests/arr-moon/probe.mjs . /tmp/arr-moon-raw`。只测试了桌面 SwiftShader；非真机 GPU 或触控。协调员需要先独立核对同一冻结构建和接线，方能验收。
