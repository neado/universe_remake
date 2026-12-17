# 琥珀毒雾外行星 · 返工候选

**独立试接线原生复跑通过；待协调员独立验收和合入。** [12 张游戏原图、同机位差值及双产品](evidence/native-v1/README.md)。 目标 `car-toxic`，唯一登记路线 `deep-approach:car-toxic`。保留原认领和[旧证据](evidence/README.md)，不将旧组件图和旧游戏基线计入新验收。此次为 **原生观测仪** 接口，不是飞行主景升级，也不是已合入开发线的功能。

## 旧图的效果在哪里？

原候选 `205e107d` 的 [clouds.js](../../../src/celestial-observers/car-toxic/clouds.js) 程序生成球面纹理，[model.js](../../../src/celestial-observers/car-toxic/model.js) 描述纬向风，[render.js](../../../src/celestial-observers/car-toxic/render.js) 按经纬度和时间反向采样云场，[index.js](../../../src/celestial-observers/car-toxic/index.js) 把按钮、时间滑块和云盘点选连接到重绘与测速。旧的独立入口能操作，但开发版 `80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088` 未调用它。程序不加载任何证据截图。天体和风场为游戏设定与理想化推演，参见[模型与科学边界](README.md#科学边界)。

## 待协调员接入

[bridge.js](../../../src/celestial-observers/car-toxic/bridge.js) 仅接受 `carina-pillars` 的 `car-toxic`。G 导览在原条目下加独立「琥珀毒雾 · 云迹测风」；点原标题仍走旧滑翔，滑翔中另显示该操作。暂停游戏帧和飞控，Esc 或退出回到原入口。共享文件未改入本分支；[建议补丁](../../../tools/celestial-tests/car-toxic/explore-integration.patch) 仅供集成方在干净的上述开发基线试接。合入须经协调员。

## 原生复跑

在独立开发基线副本中取此候选三个目标目录，核对共享建议补丁后由集成方在试验副本应用，记录真实试验源码提交。需项目依赖、Playwright + 独立无头 Chromium、Python 3 + Pillow、Fontconfig 和 Noto Sans CJK SC。请按机器容量申请浏览器空位；不复用前台窗口。

```sh
node tools/celestial-tests/car-toxic/check.mjs
node tools/celestial-tests/car-toxic/bridge-check.mjs
node tools/celestial-tests/car-toxic/verify.mjs
node build-html.mjs
node tools/build-explore.mjs
export OUTPUT="$(mktemp -d)"
node tools/celestial-tests/car-toxic/native-game.mjs dist
node tools/celestial-native-proof.mjs "$OUTPUT/native-proof.json"
```

复跑单独记录同机位无标记云盘起点与 12 小时后的像素、经度、位移和风速，复核退出、焦点、重开复位、相邻冰巨星。另按旧组件的八组操作在游戏内重走，相同位置的像素对照只作追溯诊断。脚本不能代替协调员重放和远端重建复核。
