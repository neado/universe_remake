# Lyra I：开发版原生观测仪复验

源码冻结 `e8743bf3792831f774fcdc4dfb47d89fc4b5d8112b0cf9a893f680befa91547f`，构建 `2ab67a1fec154c20ef459abff2264d895211dc0a1bd18b6cbb46588588fc3190`。本项只验证原生仪器，不宣称飞行主景升级。虚构月体的相对热度色阶，不是温标实测；木卫一熔岩湖仅作类比。[一手参考](https://www.jpl.nasa.gov/images/pia26371-juno-captures-lava-lake-chors-patera-on-io/)

- [原生全视口汇总](sheet.png) · [逐图 SHA、双冻结件与路线清单](native-proof.json) · [实测报告](replay.json)
- 原生操作：同机位热像。同机位和光照（被测光照本身除外），比较同一屏幕区域 `[395, 240, 900, 610]`，排除标题与读值。148296/186850 像素的任一通道差 >8/255。撤销后 0，重开后 0。仪器采样读值：visible → heat。
- 星图导航搜 vegab-i → Lyra I → 轨道 → 专属观察按钮。Esc 和组件退出键均回到近轨；两种退出均恢复到原发起按钮；G 打开原跃迁菜单，关闭后重开仪器恢复默认：visible；Vega-M1 近轨只显示邻居入口，原目标按钮及原 dialog 均不可见。
- 9 张不同原生全视口原图。另附的仅复位对照不计数。官方 proof 通过；待协调员独立复跑。未实测物理手机和全量回归。

## 独立复跑

在隔离工作区使用上方固定源码，运行 `node build-html.mjs` 和 `node tools/build-explore.mjs`，或把冻结产物复制到相应的 `dist` 位置。准备 Playwright、Chromium 138 和 Noto CJK，设置 `CHROMIUM`、`ATLAS_BASE`、`OUTPUT`（独立输出根）、`TARGET_ID=vegab-i`，运行 `node tools/celestial-tests/vegab-i/native-recheck.mjs`。证据生成器 `seal-native-recheck.py vegab-i <本目标证据目录>` 需要 Pillow/NumPy。最后对 `native-proof.json` 运行仓库原版校验。历史复验证据分支没有新认领，不改开发线共享代码、原候选、队列或旧验收记录。
