# kep-belt v4 · 私有复跑包

生产候选：`1594de1612a42815db60e816490c6df976ce72136f51b047f8925b64523e964a`；本包父提交是冻结接线源码 `e5346a4f50cdfc26ee6e0ec2e899160f4ea46ffb4d124b6bc15c85fb0ff84859`。冻结对 `356544477cc4485804f89a14cb27445f0880c4192ae9b66e847df75592966155`。首轮证据，未独立验收、未合入。

## 还原原样构建

在此目录运行（需要 zstd，或从冻结源码重建并核对两份哈希）：

```sh
cat evidence.tar.gz.part-* > evidence.tar.gz
printf '%s  %s\n' e918b385002d3a02724779b9dc19bd04ade5a6716a2a7274e6841c49e173e210 evidence.tar.gz | sha256sum -c -
mkdir -p replay/explore
tar -xzf evidence.tar.gz -C replay
cat v3-base/atlas-drift.html.gz.part* | gzip -dc > replay/atlas-drift.html
cat v3-base/atlas-explore.html.gz.part* | gzip -dc > replay/base-explore.html
printf '%s  %s\n' 03767181319fc78e12d176219a6349d0f2b90ce55169ee4377c8a55d5e82a674 replay/base-explore.html | sha256sum -c -
zstd -d --patch-from=replay/base-explore.html explore-v3-to-v4.html.zst -o replay/explore/atlas-explore.html
cd replay
printf '%s  %s\n' 19a4583e0c28695c36a349dfa0a8b21c0158510a61c2947c5c98869b82be7d82 atlas-drift.html c8d9692984547366b3b5c852f9ccbb718f8061f9f951d2e96d70ec5dd46af7ce explore/atlas-explore.html | sha256sum -c -
sha256sum -c evidence-files.sha256
node tools/celestial-native-proof.mjs native-proof.json
```

12 张原始全视口 PNG 在 `frames/`，另有 8 张操作检查帧，不能算作 12 张之外的验收原图。转存仅替换报告的本地路径前缀；数值、截图与产物保持原样。见 `transfer-identity.json`。

## 原生独立复跑

1280×720、DPR 1，正式 Atlas → 深空探索 → 星图跃迁 Kepler-22 → 天体导览的 `kep-belt`，不按 G 从自然进入一直飞至自然退出。观察同一母岩轮廓、错开的横向岩层和中段侧面遮挡；保留无操作回合。重开后以 G 开界面、在巡飞机位锁 34%／73%，拍同机位 30→190→30（连同无输入帧及母岩负对照），并实测焦点、退出、重开复位、邻体 `kep-desert`、W 实际移动、Atlas 返回位置。真实入力，不使用独立预览或注入。重测具体坐标、图名和结果见 `recheck.json`。同进度跨版本图不可冒充同机位；帧计时与抓图分开，并注明渲染后端。软件光栅样本并不代表 Windows 性能。请分别给出原生功能、画质和流畅度结论，合入前还需在最新开发线组合构建上回归。
