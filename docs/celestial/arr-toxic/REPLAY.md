# 给协调员：在冻结游戏中重放

**范围。** 登记路线只有 `deep-approach:arr-toxic`。主景是原 Explore 的 WebGL 画布与飞行相机，不是覆盖游戏的 Canvas、组件夹具或望远镜。验证构建来自下列候选源码与制作方隔离目录内的两行共享注册，不代表该补丁已经合入开发线。原有原生暖色风暴眼、卫星、HUD、巡飞与飞船都不是此候选新增；测量对象只取云顶球壳的波段对照。

1. 在[证据目录](evidence/native-v1/README.md)取完整 `products` 目录；先运行 `node tools/celestial-native-proof.mjs docs/celestial/arr-toxic/evidence/native-v1/native-proof.json`。此步只检素材、声明与哈希，不是独立游戏复跑。
2. 浏览器本地打开其中 `products/explore/atlas-explore.html?system=arrakis-dune`。这是原游戏读取的星系选择参数，不预选天体、观测模式或强行调整相机。点「天体导览」中「翡翠毒雾外巨星」的名称（不要点「跃迁」），按 G，焦点应落在「切换实景对照」。此时主景云层已出现。550 nm 为暖黄可见云顶，切换后单位柱透射从 83.5% 至 17.9%，365 nm 为假彩；该读数为模型，不是直接观测。
3. 聚焦「巡飞机位」滑杆，用 Home 及方向右键停在 12 / 37 / 62 / 87%；或用鼠标拖动。每个机位保持不动，点击波段切换，同屏右侧中心云层颜色、对比及纹理随显示通道变化。核实渲染图本身，不以按钮文案或遥测代替。暗侧的365 nm 对比度刻意受压，不应报告为亮侧特征。除此之外的参考照片或模拟仪器读数均不计入实测。
4. 在 365 nm 退出观测（G），再按 G 重开，应回 550 nm，主比较键重新获焦。点「返回飞行并接管」，焦点应归原画布；按 1 回追尾视角，按住 W 后应有飞船位移。再由天体导览选择同系「阿拉基斯大峡谷星」(`arr-desert`)。不应出现前一天体专用对照，HUD 的目标标识与渲染读出均应清空。
5. 自动重放（独立浏览器与缓存）：将 Playwright 1.62.1、sharp 0.35.6 安装到独立测试目录，配置其 `NODE_PATH`，并提供可运行的 Chromium 和中英字体。为 `CHROMIUM_BIN` 设置已解包 Chromium 的绝对路径；使用独立 `TMPDIR`、`HOME`、`XDG_CACHE_HOME`、Fontconfig（本次用的[配置](../../../tools/celestial-tests/arr-toxic/fonts.conf)，通过 `FONTCONFIG_FILE` 设为其绝对路径，需 Noto Sans CJK SC 与 DejaVu 实际已安装），只在已分配的完整游戏浏览器槽运行。使用新的空输出目录：

   ```sh
   evidence=docs/celestial/arr-toxic/evidence/native-v1
   src=c5db1d4b1051a96c595b2caac06e110b6ded35ae19bc6bf57d3046950b314476
   node tools/celestial-tests/arr-toxic/replay.cjs "$evidence/products" /YOUR/EMPTY/OUT "$src"
   node tools/celestial-tests/arr-toxic/remeasure.cjs /YOUR/EMPTY/OUT
   node tools/celestial-native-proof.mjs /YOUR/EMPTY/OUT/native-proof.json
   ```

   也可对已交原图独立测量：`node tools/celestial-tests/arr-toxic/remeasure.cjs "$evidence"`。逐对核对相机记录、渲染模式与完整原图中相同像素区域的亮度差/平均通道差等。截图未加框或文字；图注与导航不写入原图。

## 从源码重建并核对

在单独空目录展开固定源码，绝不在开发线直接改共享文件：

```sh
src=c5db1d4b1051a96c595b2caac06e110b6ded35ae19bc6bf57d3046950b314476
git archive "$src" | tar -x -C /YOUR/EMPTY/BUILD
cd /YOUR/EMPTY/BUILD
git apply docs/celestial/arr-toxic/integration.patch
npm ci
node build-html.mjs
node tools/build-explore.mjs
sha256sum dist/atlas-drift.html dist/explore/atlas-explore.html
node --test tools/celestial-tests/arr-toxic/native.test.mjs
```

比对 [native-proof.json](evidence/native-v1/native-proof.json) 中的双 SHA-256。若工具版本、冻结源码、两行注册之一不同，不要将另一构建的原图拼入本证据。已提交同版 HTML 供直接验证；制作方的采集或离线检查不能代替协调员同版独立重放。
