# Aurelia-D · 白冠撞击盆地

**飞行主景；首轮原生实测与离线证据核验完成。待协调员在同一构建独立复跑。** 没有终验、合并、发布或释放槽位的声明。原队列/旧验收记录未变。

- 源码：`c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b`
- 构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`
- Atlas SHA-256：`d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a`
- Explore SHA-256：`c6e30fb5ddee50c96c25ab7737447d098b29c52d5e9190d9a7c37a30358bb295`
- 冻结基线：`atlas/development` / `ATLAS-DOT-READY v2` / `OPEN`。只登记 `atlas-orbit:dgarden-i`。Explore 是同一冻结构建的必需产物，不另声称这条 Atlas 路线在 Explore 已测。
- 首轮环境：Linux Chromium / ANGLE SwiftShader WebGL 软件渲染。不是 Windows 硬件 GPU 的证明。

## 复跑路线

1. 首页 → 主图谱 → 航行搜索 dyson-garden → 4 近轨 → G 点选 dgarden-i → 原生飞行画面内控制面板。W 接管：速度 0→1，油门 0→6%。
2. 白冠峰对准后，自然色切至斜照，比较虚线圈上方的同一地貌。 在原始 1536×864 视口复测同区 RGB。目标区 `[x, y, w, h] = [811, 295, 204, 100]` 不含 HUD 或控制区。目标对照 MAE 61.01/255，反向复位对照 MAE 0.00/255。核对 `report.json` 两张主图、A 复位图以及附加比较的哈希和差值。
3. 飞行接管证据：可信 W 按下/释放约 1242.0 ms，速度 0 → 1，油门 0% → 6%。这证明接管，不是位移距离测量。
4. dyson-garden 近轨仅存在自身观测入口，打开仪器「两个波段，能证明有植物吗？」，目标飞行面板不存在。
5. G → dyson-garden → 打开并关闭相邻仪器 → G → dgarden-i；面板恢复为 {"site":null,"mode":"natural","status":"0/4 · 下一项：白冠峰 / 自然色","reticle":false}
6. 同区前后实际焦点：自然色 / 斜照；相邻仪器返回 dyson-garden，重开后 X 返回 BODY#.。 G 离开后旧面板消失；G 重入后 X 返回系统图，选中 dgarden-i，抵近第一视角 · Aurelia-D

src/celestial-observers/dgarden-i/observer.mjs、bridge.mjs：同一月面网格的斜照、喷出物假色，及原生画布四次拾取。主对照：白冠峰自然色 → 斜照。 虚构生态花园星的卫星；撞击峰、扇状喷出毯、斜照和伪色均为模型，不是真实高程或物质成分测量。

## 证据文件与检查

- `frames/`：九张未裁切原图；`sheet.png`：有图注的汇总板；`checks/`：接管、路线、邻居、返回、A 复位等附加原图，不计入九张验收原图。
- `report.json`：保留可信输入、游戏状态样本和测量；仅去掉与复验无关的主机元数据和相邻链接。清单中绑定的是这里的脱敏报告。两件游戏产物与所有原图按原字节复制。
- 在证据目录运行 `node tools/celestial-native-proof.mjs native-proof.json`。同一源码提交的原版检查器只检查文件与结构。额外离线运行了打包校核，重新得到字节一致的汇总板、清单和测量；它也不是协调员实机复跑。
- 在源码根目录运行 `node --test <证据目录>/test/outer.test.mjs`（须已安装源码依赖）。其中三项 CPU 检查通过，仍不代替游戏实测。
- `test/capture.cjs` 和本目标计划保留首轮重放逻辑；`scope.cjs` 与 CPU 测试按单目标裁剪。可直接人工用以上路线复跑，也可在独立工作副本用首轮脚本。重放环境及变量见 `test/REPLAY.md`。勿修改或覆盖此证据目录。

**下一步：** 协调员复跑同一对文件，单独保存实机报告，再在开发线确认。若环境、路由、焦点或画面测量不符，保留「待验收」和实际差异。
