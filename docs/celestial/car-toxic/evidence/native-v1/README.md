# 琥珀毒雾外行星 · 原生观测仪复验

**独立试接线构建实测通过，待协调员重放、合入、远端重建。** 仅为原生观测仪，不是飞行主景升级。未修改原认领、队列和旧验收记录。本次 12 张图是同一冻结 Explore 实际游戏原图；历史组件和原版主景证据不计入。

[图注总览](contact.png) · [原生证据清单](native-proof.json) · [读值、状态与图像差值报告](replay.json) · [接线和旧效果代码审查](../../NATIVE-REWORK.md)

## 同机位操作前后

在 Explore 的 G 导览选「琥珀毒雾外行星」，收起导览并在正式滑翔中点「琥珀毒雾 · 云迹测风」。全景、琥珀光、同一跟踪点和固定机位，关掉轨迹标记。只点「起点」和「12 小时后」。

- [0 h](04-start.png)：东移 0 km，未报告风速。
- [12 h](05-end.png)：终点由 29.0°W 到 3.3°E，东移 3,362 km，读到 77.8 m/s。
- 实拍同一区域左上角 (774, 337)、256×256 RGB 区域，65,516 / 65,536 像素变化，8 位通道平均绝对差 47.42。两帧原图、区域哈希和操作读数可从清单和报告复核。数值是虚构大气模型的游戏读数，并非实测天体。
- 游戏内操作复现了旧组件 8 组场景；上下对齐 30 像素后，相同的 256×256 中央区域逐字节一致。这里比较是为了追溯旧截图效果，不把旧截图计入新验收。
- 测了 Esc 回原滑翔与原发起按钮焦点、再 Esc 结束滑翔、2 回星系；G 正式目录内也能直接进入，退出按钮回原导览。G 关闭再打开并重新进仪器恢复默认全景、琥珀光、6 h、琥珀眼及轨迹。G、Shift+J、2 在仪器内不会传给背景。相邻冰巨星 `car-icegiant` 实测进入自己的滑翔、无此仪器入口，退出回星系。

## 冻结与可复跑

- 基准开发提交：`80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088`。
- 目标代码/复跑脚本来源：`16f10f0c943be8b56b98c1a81cf90230ed80a14222e9cafa9a4da1d5db361a1a`。
- 独立试接线源码提交：`18e4c8b6f023eab02dcb5313b6f80dd28ffeb4283df464aa920ee3d0af3a0619`，树 `c6186d5c57e2d11f33014699d61bf14975e2835c98cb80be7b94843cce54731e`。该源码提交不推远端，按下方说明复建。`src/explore/explore-app.js` 由协调员接线。
- 构建 ID：`d4f322f53db2c335327c7c35ce94c6de85b74260cefb2d2df49b516974c9d6d2`。
- Chromium 133.0.6943.0、ANGLE / SwiftShader 独立无头；视口 1440×920，DPR 1。Fontconfig 确认 Noto Sans CJK SC 与 DejaVu Sans Mono，目视核对中英文字与单位。Node 24.24.0，three 0.160.1，esbuild 0.24.2，Playwright 1.62.1，Pillow 13.0.0。
- 原版 `tools/celestial-native-proof.mjs` 验证清单、12 张 PNG、双产品和摘要成功，仍须独立玩家操作复验。未验真机/触控、其他系统回归或飞行移动/接管，也没有将主景报告为升级。

- [atlas-drift.html](atlas-drift.html) SHA-256 `d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a`
- [explore/atlas-explore.html](explore/atlas-explore.html) SHA-256 `55f5478b2aa36ec910a86a6ee2a443f7bba040b88494ce956a4292a4795e753d`

先以基线建干净隔离副本，再重建本次提交（以下命令会写入该独立副本，不能在开发线或 main 执行）：

```sh
base=80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088
candidate=16f10f0c943be8b56b98c1a81cf90230ed80a14222e9cafa9a4da1d5db361a1a
git switch --detach "$base"
git checkout "$candidate" -- src/celestial-observers/car-toxic tools/celestial-tests/car-toxic docs/celestial/car-toxic
git apply tools/celestial-tests/car-toxic/explore-integration.patch
git add src/explore/explore-app.js
GIT_AUTHOR_NAME='Atlas local trial' GIT_AUTHOR_EMAIL='car-toxic@localhost' \
GIT_COMMITTER_NAME='Atlas local trial' GIT_COMMITTER_EMAIL='car-toxic@localhost' \
GIT_AUTHOR_DATE=1797487083\ -0800 GIT_COMMITTER_DATE=1797487083\ -0800 \
git -c commit.gpgSign=false commit -m 'Local trial only: wire car-toxic 16f10f0 on 80f86a6'
git rev-parse HEAD
node build-html.mjs
node tools/build-explore.mjs
export OUTPUT="$(mktemp -d)"
node tools/celestial-tests/car-toxic/native-game.mjs dist
node tools/celestial-native-proof.mjs "$OUTPUT/native-proof.json"
```

## 独立全视口原图（按采集顺序）

- [G 导览 · 目标行与独立观测按钮](01-guide.png) · `1748acfa678a8870b9c101e57f8e534846ca2f2724eb1f265e33b22589734095`
- [原滑翔 · 琥珀毒雾专属入口](02-approach.png) · `a830835f229fad4ae755f7b67f1cc7f707317f5973b850d476423f346c748336`
- [琥珀眼 · 6 h 默认观测](03-amber.png) · `06cfd4ad3419c3b01730526869bd5e7e271324897162694767cd9bc766290b90`
- [同机位 · 隐藏标记，起点 0 h](04-start.png) · `23d948facf7712ec06e754344133f4e378f73b543cf350e8f6e10b3d922a84bc`
- [同机位 · 隐藏标记，12 h 后](05-end.png) · `18b4705db0174cbde81859610202b8530bf03486c94a62f2c986001f5dc44566`
- [风眼近观 · 起点不报告速度](06-core.png) · `65305c65f4e2feb99c410d78c65123df8deed157bd2411b6c7da8cf401681f5d`
- [模拟紫外 · 北极冠 12 h](07-north.png) · `1c1c702853b0f82ae6566b519dac3b600b7bdccdcaef02ca5775232b5c7a7fa4`
- [暮弧 · 云层与晨昏交界](08-limb.png) · `4850768c9eb2b832b080fa3790ee9b397b67f31fb439ec29477a229bd7fa76b0`
- [展开 · 自由取点与时差图](09-delta.png) · `a9f10d119b036eac2166469bf0941573f6b1894263e37dd2436fd935a0613ce1`
- [南风带 · 双时相对照](10-pair.png) · `2df18a5036d2b52d53b86948660ecfdb036837a820eb77a535369ab771947d23`
- [近观时差 · 方向键调至 3.5 h](11-shear.png) · `b8aafa17fc836460a97f6406e741b58c9aeba45bda6e1f6f7b39e7f212af7fb7`
- [模拟紫外 · 南极 12 h](12-south.png) · `9735f811cdf5a2ee7eccd51e43d1b8c70cf66c4c33db321014fffd8b5d1092c1`
