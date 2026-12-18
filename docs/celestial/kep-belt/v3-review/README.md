# 开普勒小行星带：v3 原生复跑交接

本目录仅用于独立复跑，不属于开发线或部署。制作方首轮功能验证通过；评审人仍须独立复测画质、原生操作与性能，不能用文件校验代替实机。

- 目标 `kep-belt`，登记路线 `deep-approach:kep-belt`；制作方工作提交 `3c77c0a6a1a80520d6fba260f895f3beb867064fc2ef99f426929047b6d5c7ab`。
- 此快照源码已隔离接线：`d18cc7ad544c827229dce2eedda3b8fa8e1a363da96ebdd838904c1ebb177551`；冻结配对构建 `7f8e657d460c2a0aba684a7ba37b2e8a68cc0c90f51a52f4ce96d48ce0605326`。
- Atlas SHA-256 `19a4583e0c28695c36a349dfa0a8b21c0158510a61c2947c5c98869b82be7d82`；Explore SHA-256 `03767181319fc78e12d176219a6349d0f2b90ce55169ee4377c8a55d5e82a674`。
- 制作方原生采样：10 张独立全视口 PNG，78 次可信输入，无 JS/WebGL 警告或错误。34% 和 73% 固定机位粗块 ↔ 细屑 RGB 平均差 29.47611/255、17.60644/255；两处复位与母岩阴性区实测为 0，W 接管位移 4.34246 游戏单位。只代表这一构建、指定采样区及云端 Chromium/SwiftShader，不代表 Windows 帧率。
- v2 和 v3 设计巡飞机位有意改变，不能把跨版同进度图说成同机位旧/新。真正在 v3 里切换后的原图和差值已列入证据包。

## 恢复冻结产物

以 Bash 和 Node.js 22+ 操作。在本目录运行下列命令（不会覆盖已有目录）：

```sh
set -eu
src=$(pwd -P)
out=$(mktemp -d)
cat "$src"/packages/kep-belt-v3-evidence-only.tar.gz.part-[0-9][0-9] > "$out/evidence.tar.gz"
cat "$src"/packages/atlas-drift.html.gz.part-[0-9][0-9] > "$out/atlas-drift.html.gz"
cat "$src"/packages/atlas-explore.html.gz.part-[0-9][0-9] > "$out/atlas-explore.html.gz"
cd "$out"
sha256sum -c "$src/transport.sha256"
mkdir review
tar -xzf evidence.tar.gz -C review
gzip -dc atlas-drift.html.gz > review/atlas-drift.html
mkdir -p review/explore
gzip -dc atlas-explore.html.gz > review/explore/atlas-explore.html
cd review
sha256sum -c evidence-files.sha256
node tools/celestial-native-proof.mjs native-proof.json
```

按解压得到的 README 从正式 Atlas 导航进入 Explore，再从异星系跃迁 Kepler，目录抵近目标。首次不要按 G，先确认新版母岩与碎屑簇默认出现；连续巡飞至少看清入口、中段与近掠的同一块母岩。随后在固定 34%/73% 做 A/B/A，单独核主景、母岩阴性区和自然漂移；验证 Esc/G、W 操作、重开默认值、相邻目标隔离和返回主图谱。记录实际构建、当前环境和一组新的原生证据。在合入新开发线之前要检查当时基线并重建双产物，不把这一版本的截图混作新构建验收。

本目录不变更任何认领、队列、标准、生产分支或主分支。独立复跑和正式验收待处理。
