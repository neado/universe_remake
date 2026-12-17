# 裂壳回凝：原生飞行主景实测

**隔离接线的候选构建；开发线待接线，协调员同构建独立复跑待验收。** 实拍来自完整 Explore 产物，玩法入口是 Vela 星系 G 菜单 → 脉冲炙烤熔岩星 → G，非独立预览。仪器效果和 Atlas 游戏内路线均未作为本目标范围。

[带图注的对照总览](contact-sheet.jpg) · [逐图哈希清单](native-proof.json) · [实测原记录](trial.json) · [固定 ROI](roi.json)

源码提交：`6a37cb800b2e8528cbf2ff3d9e94f6c5f35b5911c807f73a8be570436dcf3d85`；冻结构建：`32f5e5570fd0a2ea9a3c3706f28f58ad68234f55ea3690908a1bed4322a7ca02`。共享文件的隔离接线重建方法见[源码说明](../../README.md)。

| 冻结产物 | SHA-256 |
|---|---|
| [atlas-drift.html](products/atlas-drift.html) | `5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1` |
| [explore/atlas-explore.html](products/explore/atlas-explore.html) | `bd68e9967e892d38becc2e070405eeee7a5428eebb9e899d21d27598a20640c8` |

## 同机位操作前后

左图为新鲜熔流，右图为同机位同一区域点按对照后的冷却盖层。框坐标是原始全视口 1200×760 的 (x,y,w,h)，不含 HUD 或飞船；汇总图加框，原图未加框、未裁切。Y′ 按 Rec.709 权重作用在截图编码上，RGB MAE 为每通道 0–255 编码差，不是辐射通量。

| 巡飞进度 / 全视口原图 | 地表框 (x,y,w,h) | Y′ 鲜→冷 | RGB MAE | 差≥8 像素 | 恢复 MAE |
|---|---|---:|---:|---:|---:|
| 9% [鲜](frames/9-a.png) / [冷](frames/9-b.png) | (630, 245, 190, 95) | 107.862 → 84.152 | 21.865 | 10067/18050 | 0.000 |
| 30% [鲜](frames/30-a.png) / [冷](frames/30-b.png) | (845, 365, 240, 260) | 112.614 → 80.878 | 28.830 | 37740/62400 | 0.000 |
| 56% [鲜](frames/56-a.png) / [冷](frames/56-b.png) | (870, 300, 270, 240) | 99.294 → 47.917 | 45.254 | 47909/64800 | 0.000 |
| 84% [鲜](frames/84-a.png) / [冷](frames/84-b.png) | (860, 315, 245, 250) | 111.586 → 54.634 | 50.241 | 50968/61250 | 0.000 |

每一组 A→B→A 的实际相机位置、四元数和视场一致；读回的材质模式和 Mesh.onAfterRender 已跟随切换。第三张恢复照只作技检负对照，不计入 8 张正式原图。

进入后焦点在对照按钮；4 轮 G 关闭和 G 重开，状态回到 1 h。解除定格后巡飞移动了 9.8278 世界单位；Esc 返回后焦点恢复到 explore-canvas，W 接管测试位移 5.7739。G 选择同星系 vela-toxic 后原路线和材质读值已消失。捕捉未发现页面脚本／已记录的控制台渲染错误；未测移动真机和独立 GPU。

核验命令（仓库根目录，E 指本目录）：`python tools/celestial-tests/vela-lava/check-pixels.py "$E"`、`node tools/celestial-native-proof.mjs "$E/native-proof.json"`。结构／哈希门禁不等于协调员重放。
